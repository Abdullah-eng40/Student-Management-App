import { expect, test } from "vitest";
import { api, data, expectDenied, record } from "../admissions-promotion/api-fixtures";
import { fileHash, syntheticPDF } from "../admissions-promotion/demo-documents";
import { announcements, campusDraft, campuses, classes, chunkBytes, maxNoticeBytes, mutation } from "./fixtures";

test("FR-COM-001 validates draft scope, resource relationships and future expiry", async () => {
  const registrar = await api("registrar");
  const anonymous = await api();
  const draft = campusDraft("Synthetic audience validation");
  await expectDenied(await anonymous.post(announcements, mutation(draft)), 401);
  await expectDenied(await registrar.post(announcements, mutation({
    ...draft, audience: { type: "school", campusId: campuses.a1.campusId },
  })), 400);
  await expectDenied(await registrar.post(announcements, mutation({
    ...draft, audience: { type: "section", campusId: campuses.a1.campusId, classId: classes.source.id },
  })), 400);
  await expectDenied(await registrar.post(announcements, mutation({
    ...draft, audience: { type: "class", campusId: campuses.a2.campusId, classId: classes.source.id },
  })), 404);
  await expectDenied(await registrar.post(announcements, mutation({
    ...draft, audience: { type: "campus", campusId: campuses.b1.campusId },
  })), 404);
  await expectDenied(await registrar.post(announcements, mutation({
    ...draft, expiresAt: new Date(Date.now() - 60_000).toISOString(),
  })), 400);
  const create = mutation(draft);
  const result = await data(await registrar.post(announcements, create));
  expect(result).toMatchObject({ id: expect.any(String), status: "draft" });
  expect(await data(await registrar.post(announcements, create))).toEqual(result);
});

test("FR-COM-001 protects school-wide scope and rechecks revoked and expired sessions", async () => {
  const owner = await api("owner-admin");
  const registrar = await api("registrar");
  const otherCampus = await api("other-campus");
  const otherSchool = await api("other-school");
  const cashier = await api("cashier");
  const expired = await api("expired");
  const draft = { ...campusDraft("Synthetic school notice"), audience: { type: "school" } };
  await expectDenied(await registrar.post(announcements, mutation(draft)), 403);
  await expectDenied(await cashier.get(announcements), 403);
  await expectDenied(await expired.get(announcements), 401);

  const created = record(await data(await owner.post(announcements, mutation(draft))));
  const detail = { params: { id: String(created.id) } };
  await expectDenied(await otherCampus.get(announcements, detail), 404);
  await data(await owner.post(announcements, mutation({ action: "publish", noticeId: created.id, version: created.version })));
  expect(await data(await otherCampus.get(announcements, detail))).toMatchObject({ status: "published" });
  await expectDenied(await otherSchool.get(announcements, detail), 404);
  await expectDenied(await otherCampus.post(announcements, mutation({ action: "withdraw", noticeId: created.id })), 404);
  await data(await owner.post(announcements, mutation({ action: "withdraw", noticeId: created.id })));
  await expectDenied(await otherCampus.get(announcements, detail), 404);

  const revoked = await api("gated");
  await data(await revoked.get(announcements));
  expect((await revoked.post("/api/v1/auth/logout")).status()).toBe(204);
  const replayedSession = await api("gated");
  await expectDenied(await replayedSession.get(announcements), 401);
});

test("FR-COM-001 accepts an exact 12 MiB notice attachment and rejects oversize or spoofed files", async () => {
  const registrar = await api("registrar");
  const approver = await api("approver");
  const otherCampus = await api("other-campus");
  const draft = record(await data(await registrar.post(announcements, mutation(campusDraft("Synthetic attachment boundary")))));
  const uploadSessions = "/api/v1/files/upload-sessions";
  const pdf = syntheticPDF(maxNoticeBytes);
  const metadata = {
    noticeId: draft.id,
    filename: "synthetic-notice.pdf",
    mime: "application/pdf",
    bytes: pdf.length,
    sha256: fileHash(pdf),
  };
  expect(pdf.byteLength).toBe(maxNoticeBytes);
  await expectDenied(await registrar.post(uploadSessions, mutation({ ...metadata, bytes: maxNoticeBytes + 1 })), 400);
  await expectDenied(await registrar.post(uploadSessions, mutation({ ...metadata, mime: "text/html" })), 400);
  await expectDenied(await otherCampus.post(uploadSessions, mutation(metadata)), 404);

  async function upload(body: Buffer, filename: string) {
    const session = record(await data(await registrar.post(uploadSessions, mutation({
      ...metadata, filename, bytes: body.length, sha256: fileHash(body),
    }))));
    expect(session.id).toEqual(expect.any(String));
    expect(session).not.toHaveProperty("path");
    const file = `/api/v1/files/${session.id}`;
    for (let offset = 0; offset < body.length; offset += chunkBytes) {
      const chunk = body.subarray(offset, offset + chunkBytes);
      await data(await registrar.post(`${file}/chunks?index=${offset / chunkBytes}`, {
        data: chunk,
        headers: { "Content-Type": "application/octet-stream", "X-Content-SHA256": fileHash(chunk) },
      }));
    }
    return file;
  }

  const file = await upload(pdf, metadata.filename);
  const publish = mutation({ action: "publish", noticeId: draft.id, version: draft.version });
  await expectDenied(await approver.post(announcements, publish), 409);
  const complete = await data(await registrar.post(`${file}/complete`));
  expect(await data(await registrar.post(`${file}/complete`))).toEqual(complete);
  const downloaded = await registrar.get(file);
  expect(downloaded.status()).toBe(200);
  expect(downloaded.headers()["cache-control"]).toBe("private, no-store");
  expect(downloaded.headers()["content-type"]).toBe("application/pdf");
  const bytes = await downloaded.body();
  expect(bytes.byteLength).toBe(maxNoticeBytes);
  expect(fileHash(bytes)).toBe(metadata.sha256);
  await expectDenied(await otherCampus.get(file), 404);

  const spoof = await upload(Buffer.from("Synthetic bytes that are not a PDF"), "synthetic-spoof.pdf");
  await expectDenied(await registrar.post(`${spoof}/complete`), 400);
  await expectDenied(await registrar.get(spoof), 404);
  const reviewed = record(await data(await approver.get(announcements, { params: { id: String(draft.id) } })));
  await expectDenied(await approver.post(announcements, publish), 409);
  expect(await data(await approver.post(announcements, mutation({ action: "publish", noticeId: draft.id, version: reviewed.version })))).toMatchObject({ status: "published" });
  expect(await data(await approver.get(uploadSessions, { params: { noticeId: String(draft.id) } })))
    .toMatchObject([{ filename: metadata.filename, bytes: maxNoticeBytes }]);
}, 60_000);
