import { readLocale, type LocaleProps } from "@/lib/i18n/locale-params";
import { signInConfigured } from "@/lib/server/supabase-auth";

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
        <form action="/api/v1/auth/login" method="post" className="admissions-controls">
          <input type="hidden" name="locale" value={locale} />
          <label>Email <input name="email" type="email" maxLength={254} autoComplete="username" required /></label>
          <label>Password <input name="password" type="password" maxLength={1024} autoComplete="current-password" required /></label>
          <button className="admissions-button" type="submit">Sign in</button>
        </form>
      )}
    </main>
  );
}
