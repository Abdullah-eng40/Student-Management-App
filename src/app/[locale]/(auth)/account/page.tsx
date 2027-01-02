import Link from "next/link";
import { notFound } from "next/navigation";
import { readLocale, type LocaleProps } from "@/lib/i18n/locale-params";
import { authEmailFlowsEnabled } from "@/lib/supabase/server";

export default async function AccountPage({ params, searchParams }: LocaleProps & {
  searchParams: Promise<{ failed?: string; sent?: string; unavailable?: string }>;
}) {
  const locale = await readLocale(params);
  const status = await searchParams;
  // Read request state before evaluating the runtime release gate; never prerender
  // an account route according to a different build-time provider configuration.
  if (!authEmailFlowsEnabled()) notFound();
  const t = locale === "ur" ? {
    title: "پاس ورڈ ترتیب دیں", back: "سائن ان", request: "ریکوری کوڈ حاصل کریں", email: "ای میل",
    send: "ریکوری کوڈ بھیجیں", sent: "اگر اکاؤنٹ موجود ہے تو ریکوری کوڈ کے لیے ای میل دیکھیں۔",
    failed: "کوڈ، ای میل اور پاس ورڈ چیک کریں۔", unavailable: "اکاؤنٹ کی خدمت دستیاب نہیں۔ اسکول منتظم سے رابطہ کریں۔",
    set: "پاس ورڈ ترتیب دیں", purpose: "کوڈ کی قسم", recover: "ریکوری", invite: "دعوت",
    code: "کوڈ", password: "نیا پاس ورڈ", confirm: "پاس ورڈ کی تصدیق",
    note: "دعوت کے بعد رسائی کے لیے اسکول منتظم کی منظوری ضروری ہے۔",
  } : {
    title: "Reset or set password", back: "Sign in", request: "Request recovery code", email: "Email",
    send: "Send recovery code", sent: "If the account exists, check your email for a recovery code.",
    failed: "Check your email, code and password.", unavailable: "Account service is unavailable. Contact your school administrator.",
    set: "Set password", purpose: "Code type", recover: "Recovery", invite: "Invitation",
    code: "Code", password: "New password", confirm: "Confirm password",
    note: "Invitation access still requires school administrator approval.",
  };
  return (
    <main className="workspace-content admissions-flow" lang={locale}>
      <Link className="admissions-link" href={`/${locale}/login`}>{t.back}</Link>
      <h1>{t.title}</h1>
      {status.sent && <p role="status">{t.sent}</p>}
      {status.failed && <p role="alert">{t.failed}</p>}
      {status.unavailable && <p role="alert">{t.unavailable}</p>}
      <section className="admissions-flow" aria-labelledby="recovery">
        <h2 id="recovery">{t.request}</h2>
        <form method="post" action="/api/v1/auth/recovery" className="admissions-controls">
          <input type="hidden" name="locale" value={locale}/>
          <label>{t.email}<input type="email" name="email" autoComplete="email" maxLength={254} required/></label>
          <button type="submit" className="admissions-button">{t.send}</button>
        </form>
      </section>
      <section className="admissions-flow" aria-labelledby="set-password">
        <h2 id="set-password">{t.set}</h2>
        <p>{t.note}</p>
        <form method="post" action="/api/v1/auth/password" className="admissions-controls">
          <input type="hidden" name="locale" value={locale}/>
          <label>{t.email}<input type="email" name="email" autoComplete="email" maxLength={254} required/></label>
          <label>{t.purpose}<select name="purpose"><option value="recovery">{t.recover}</option><option value="invite">{t.invite}</option></select></label>
          <label>{t.code}<input name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6,10}" required/></label>
          <label>{t.password}<input name="password" type="password" autoComplete="new-password" minLength={8} maxLength={1024} required/></label>
          <label>{t.confirm}<input name="confirmation" type="password" autoComplete="new-password" minLength={8} maxLength={1024} required/></label>
          <button type="submit" className="admissions-button">{t.set}</button>
        </form>
      </section>
    </main>
  );
}
