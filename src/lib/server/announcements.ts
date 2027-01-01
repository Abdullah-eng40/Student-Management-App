import "server-only";
import type { PoolClient } from "pg";
import type { z } from "zod";
import { noticeCommand, validateNoticeDraft, type NoticeAudience, type NoticeStatus } from "@/lib/announcements-policy";
import { conflict, missingRecord } from "./admissions-api";
import { audit, withReceipt } from "./admissions-data";
import { database, HttpError, inScope, type Actor } from "./database";
import { requireApproval, requireCapability } from "./session";

type NoticeCommand = z.infer<typeof noticeCommand>;
export type Notice = {
  id: string; campusId: string; title: string; description: string; audience: NoticeAudience["type"];
  classId: string | null; status: NoticeStatus; expiresAt: string; publishAt: string | null; version: number;
};

const columns = `id,campus_id as "campusId",title,description,audience,class_id as "classId",status,
  to_char(expires_at at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') as "expiresAt",
  to_char(publish_at at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') as "publishAt",version`;
const activeNotice = "status='published' and published_at <= now() and expires_at > now()";
const pageSize = 25;

function invalid(message: string): never {
  throw new HttpError(400, "INVALID_REQUEST", message);
}

async function verifyAudience(connection: PoolClient, actor: Actor, audience: NoticeAudience) {
  if (audience.type === "school") {
    if (actor.role !== "owner") throw new HttpError(403, "FORBIDDEN", "School-wide notices require the school owner.");
    return null;
  }
  if (audience.campusId !== actor.campus_id) missingRecord();
  // Section targets remain closed until the academic catalog can verify their class relationship.
  if (audience.type === "section") missingRecord();
  if (audience.type === "campus") return null;
  const result = await connection.query("select id from school_admin.classes where id=$1", [audience.classId]);
  if (!result.rowCount) missingRecord();
  return audience.classId;
}

async function findNotice(connection: PoolClient, id: string, writeCampus?: string) {
  const { rows: [notice] } = await connection.query<Notice>(
    `select ${columns} from school_admin.announcements where id=$1${writeCampus ? " and campus_id=$2 for update" : ""}`,
    writeCampus ? [id, writeCampus] : [id],
  );
  return notice ?? missingRecord();
}

export async function checkNoticeFileAccess(connection: PoolClient, actor: Actor, id: string, write: boolean) {
  requireCapability(actor, "announcements");
  const notice = await findNotice(connection, id, write ? actor.campus_id : undefined);
  if (write && notice.audience === "school" && actor.role !== "owner") {
    throw new HttpError(403, "FORBIDDEN", "School-wide notices require the school owner.");
  }
  if (write && notice.status !== "draft") conflict("Attachments can only be changed on a draft.");
  return notice;
}

export function readNotice(actor: Actor, id: string) {
  return inScope(actor, connection => findNotice(connection, id));
}

export function listNotices(actor: Actor, filter: { active?: boolean; calendar?: boolean; search?: string; status?: NoticeStatus; after?: string }) {
  return inScope(actor, async connection => {
    if (filter.after) await findNotice(connection, filter.after);
    const { rows } = await connection.query<Notice>(
      `select ${columns} from school_admin.announcements
       where ($1::boolean=false or (${activeNotice}))
         and ($2::text is null or position(lower($2) in lower(title || ' ' || description)) > 0)
         and ($3::text is null or status=$3)
         ${filter.calendar ? `and status in ('published','scheduled') and ($4::uuid is null or (publish_at,id) < (
             select publish_at,id from school_admin.announcements where id=$4)) order by publish_at desc,id desc`
          : "and ($4::uuid is null or id<$4) order by id desc"} limit $5`,
      [filter.active ?? false, filter.search || null, filter.status ?? null, filter.after ?? null, pageSize + 1],
    );
    const items = rows.slice(0, pageSize);
    return { items, nextCursor: rows.length > pageSize ? items.at(-1)?.id : undefined };
  });
}

export function noticeClasses(actor: Actor) {
  return inScope(actor, async connection => {
    const { rows } = await connection.query<{ id: string; name: string }>(
      "select id,name from school_admin.classes order by name,id limit 100",
    );
    return rows;
  });
}

export function noticeClassName(actor: Actor, id: string) {
  return inScope(actor, async connection => {
    const { rows: [record] } = await connection.query<{name:string}>("select name from school_admin.classes where id=$1",[id]);
    return record?.name ?? missingRecord();
  });
}

export function writeNotice(actor: Actor, command: NoticeCommand, operationId: string, requestId: string) {
  return inScope(actor, connection => writeNoticeInScope(connection,actor,command,operationId,requestId));
}

// Offline replay uses the same domain checks within its receipt transaction.
export async function writeNoticeInScope(connection:PoolClient,actor:Actor,command:NoticeCommand,operationId:string,requestId:string) {
    requireCapability(actor,"announcements");
    const current = command.action === "create" ? null : await findNotice(connection, command.noticeId, actor.campus_id);
    if (command.action === "publish" || command.action === "withdraw") requireApproval(actor);
    if (current?.audience === "school" && actor.role !== "owner") {
      throw new HttpError(403, "FORBIDDEN", "School-wide notices require the school owner.");
    }
    return withReceipt(connection, actor, `notices.${command.action}`, operationId, command, async () => {
      const { rows: [{ now }] } = await connection.query<{ now: Date }>("select now()");
      let updated: Notice;
      if (command.action === "create" || command.action === "edit") {
        const { title, description, audience, expiresAt } = command;
        if (!validateNoticeDraft({ title, description, audience, expiresAt }, now).success) invalid("Expiry must be in the future.");
        const classId = await verifyAudience(connection, actor, audience);
        const values = [title, description, audience.type, classId, expiresAt];
        if (command.action === "create") {
          const { rows: [notice] } = await connection.query<Notice>(
            `insert into school_admin.announcements (title,description,audience,class_id,expires_at,school_id,campus_id,created_by)
             values ($1,$2,$3,$4,$5,$6,$7,$8) returning ${columns}`,
            [...values, actor.school_id, actor.campus_id, actor.member_id],
          );
          updated = notice;
        } else {
          if (current?.status !== "draft" || current.version !== command.version) conflict("The draft has changed. Refresh and try again.");
          const { rows: [notice] } = await connection.query<Notice>(
            `update school_admin.announcements set title=$1,description=$2,audience=$3,class_id=$4,expires_at=$5,version=version+1
             where id=$6 returning ${columns}`, [...values, command.noticeId],
          );
          updated = notice;
        }
      } else {
        const notice = current ?? missingRecord();
        if (command.action === "publish") {
          if (notice.status !== "draft") conflict("Only a draft can be published.");
          if (notice.version !== command.version) conflict("The reviewed notice has changed. Refresh and review it before publication.");
          const uploading = await connection.query(`select id from school_admin.admission_files
            where notice_id=$1 and state='staging' and expires_at>now() limit 1`, [notice.id]);
          if (uploading.rowCount) conflict("Finish uploading the notice attachment before publishing.");
          const publishAt = command.publishAt ? new Date(command.publishAt) : now;
          if ((command.publishAt && publishAt < now) || publishAt.getTime() >= Date.parse(notice.expiresAt)) {
            invalid("Publication must be before expiry and cannot be scheduled in the past.");
          }
          const scheduled = publishAt > now;
          const { rows: [result] } = await connection.query<Notice>(
            `update school_admin.announcements set status=$2,publish_at=$3,published_at=$4,version=version+1
             where id=$1 returning ${columns}`,
            [notice.id, scheduled ? "scheduled" : "published", publishAt, scheduled ? null : now],
          );
          updated = result;
        } else {
          if (notice.status !== "scheduled" && notice.status !== "published") conflict("This notice cannot be withdrawn.");
          const { rows: [result] } = await connection.query<Notice>(
            `update school_admin.announcements set status='withdrawn',version=version+1 where id=$1 returning ${columns}`, [notice.id],
          );
          updated = result;
        }
      }
      await audit(connection, actor, `notices.${command.action}`, updated.id, requestId, { status: updated.status });
      return updated;
    });
}

export function noticeRetentionDays() {
  const raw = process.env.NOTICE_LOG_RETENTION_DAYS?.trim() ?? "";
  const days = /^\d+$/.test(raw) ? Number(raw) : 0;
  return Number.isSafeInteger(days) && days > 0 && days <= 36_500 ? days : null;
}

export function readNoticeLog(actor: Actor, noticeId: string, view: "events" | "export", requestId: string, after?: string) {
  return inScope(actor, async connection => {
    const notice = await findNotice(connection, noticeId);
    if (notice.campusId !== actor.campus_id) missingRecord();
    requireApproval(actor);
    const days = noticeRetentionDays();
    if (!days) throw new HttpError(503, "UNAVAILABLE", "Notice log retention is not configured.");
    if (view === "events") {
      const { rows } = await connection.query(
        `select recipient_id as "recipientId",recipient_kind as "recipientKind",occurred_at as "occurredAt"
         from school_admin.notice_publication_events where notice_id=$1 and ($2::uuid is null or recipient_id>$2)
           and occurred_at >= now() - make_interval(days => $3)
         order by recipient_id,recipient_kind limit 100`, [noticeId, after ?? null, days],
      );
      return rows;
    }
    const { rows } = await connection.query(
      `select notice_id as "noticeId",action,occurred_at as "occurredAt"
       from school_admin.notice_lifecycle_log where notice_id=$1 and occurred_at >= now() - make_interval(days => $2)
       order by id desc`, [noticeId, days],
    );
    await audit(connection, actor, "notices.export", noticeId, requestId, { entries: rows.length });
    return rows;
  });
}

export async function processDueNotices() {
  const db = await database();
  const { rows: [counts] } = await db.query<{ published: number; expired: number }>(
    "select * from school_admin.process_due_announcements($1)", [noticeRetentionDays()],
  );
  return counts;
}
