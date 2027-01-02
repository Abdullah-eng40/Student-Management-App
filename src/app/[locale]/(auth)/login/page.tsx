import Link from "next/link";
import { readLocale, type LocaleProps } from "@/lib/i18n/locale-params";
import { authEmailFlowsEnabled, signInConfigured } from "@/lib/supabase/server";
import { LoginForm } from "@/components/offline/login-form";

export default async function LoginPage({ params, searchParams }: LocaleProps & {
  searchParams: Promise<{ failed?: string; unavailable?: string; reset?: string }>;
}) {
  const locale = await readLocale(params);
  const status = await searchParams;
  return (
    <main className="workspace-content admissions-flow" lang="en">
      <h1>Sign in</h1>
      {status.reset && <p role="status">{locale === "ur" ? "پاس ورڈ اپ ڈیٹ ہو گیا۔ دوبارہ سائن ان کریں۔" : "Password updated. Sign in again."}</p>}
      {status.failed && <p role="alert">Check your credentials and school access.</p>}
      {(!signInConfigured() || status.unavailable) && <p role="status">Sign-in is currently unavailable.</p>}
      {authEmailFlowsEnabled() && <Link className="admissions-link" href={`/${locale}/account`}>{locale === "ur" ? "پاس ورڈ ترتیب دیں" : "Reset or set password"}</Link>}
      {signInConfigured() && (
        <LoginForm locale={locale}/>
      )}
    </main>
  );
}
