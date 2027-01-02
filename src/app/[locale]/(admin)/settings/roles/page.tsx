import { authEmailFlowsEnabled } from "@/lib/supabase/server";
import Link from "next/link";
import { SettingsForm } from "@/components/tenancy/settings-form";
import { readLocale, type LocaleProps } from "@/lib/i18n/locale-params";
import { requirePageActor } from "@/lib/server/session";
import { listMemberships } from "@/lib/server/tenancy";
import { managedRoles, memberStatuses } from "@/lib/tenancy-permissions";

const label = (value: string) => value.replaceAll("_", " ");

export default async function RolesPage({ params }: LocaleProps) {
  const locale = await readLocale(params);
  const actor = await requirePageActor(locale, "tenant:manage");
  const members = await listMemberships(actor);
  return (
    <section className="admissions-flow" lang="en">
      <Link className="admissions-link" href={`/${locale}/settings`}>Settings</Link>
      <h1>Campus roles</h1>
      <ul className="admissions-list">
        {members.map((member) => (
          <li key={member.id}>
            <h2>{member.label}</h2>
            <p className="capitalize">{label(member.role)} · {member.status}</p>
            {member.role !== "owner" && member.status !== "revoked" && (
              <SettingsForm endpoint="/api/v1/memberships" action="update" label={`Save role for ${member.label}`}>
                <input type="hidden" name="membershipId" value={member.id} />
                <label>Role <select name="role" defaultValue={member.role}>
                  {managedRoles.map((role) => <option key={role} value={role}>{label(role)}</option>)}
                </select></label>
                <label>Status <select name="status" defaultValue={member.status}>
                  {memberStatuses.map((status) => <option key={status} value={status}>{status}</option>)}
                </select></label>
              </SettingsForm>
            )}
          </li>
        ))}
      </ul>
      {authEmailFlowsEnabled() && (
        <section className="admissions-flow" aria-labelledby="invite-member" lang={locale}>
          <h2 id="invite-member">{locale === "ur" ? "عملے کو دعوت دیں" : "Invite staff"}</h2>
          <p>{locale === "ur" ? "تصدیق کے بعد منتظم رسائی فعال کرے گا۔" : "Membership stays pending until the invited identity is verified and an owner activates it."}</p>
          <SettingsForm endpoint="/api/v1/memberships" action="invite" label={locale === "ur" ? "دعوت بھیجیں" : "Send invitation"}>
            <label>{locale === "ur" ? "ای میل" : "Email"} <input name="email" type="email" maxLength={254} required /></label>
            <label>{locale === "ur" ? "عملے کا نام" : "Staff name"} <input name="label" maxLength={120} required /></label>
            <label>{locale === "ur" ? "کردار" : "Role"} <select name="role" defaultValue="" required>
              <option value="">{locale === "ur" ? "کردار منتخب کریں" : "Choose a role"}</option>
              {managedRoles.map((role) => <option key={role} value={role}>{label(role)}</option>)}
            </select></label>
          </SettingsForm>
        </section>
      )}
      <section className="admissions-flow" aria-labelledby="provision-member">
        <h2 id="provision-member">Provision an existing Auth user</h2>
        <SettingsForm endpoint="/api/v1/memberships" action="provision" label="Create pending membership">
          <label>Auth user ID <input name="authUserId" maxLength={36} required /></label>
          <label>Staff name <input name="label" maxLength={120} required /></label>
          <label>Role <select name="role" defaultValue="" required>
            <option value="">Choose a role</option>
            {managedRoles.map((role) => <option key={role} value={role}>{label(role)}</option>)}
          </select></label>
        </SettingsForm>
      </section>
    </section>
  );
}
