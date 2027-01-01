import { readLocale, type LocaleProps } from "@/lib/i18n/locale-params";
import { signInConfigured } from "@/lib/supabase/server";
import { LoginForm } from "@/components/offline/login-form";

export default async function LoginPage({ params, searchParams }: LocaleProps & {
  searchParams: Promise<{ failed?: string; unavailable?: string }>;
}) {
  const locale = await readLocale(params);
  const status = await searchParams;
  return (
    <main className="workspace-content admissions-flow" lang="en">
      <h1>Sign in</h1>
      {status.failed && <p role="alert">Check your credentials and school access.</p>}
      {(!signInConfigured() || status.unavailable) && <p role="status">Sign-in is currently unavailable.</p>}
      {signInConfigured() && (
        <LoginForm locale={locale}/>
      )}
    </main>
  );
}
