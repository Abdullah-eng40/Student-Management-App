import { readLocale, type LocaleProps } from "@/lib/i18n/locale-params";
import { workspace, type WorkspaceId } from "@/lib/i18n/workspace";

export function workspacePage(id: WorkspaceId) {
  return async function WorkspacePage({ params }: LocaleProps) {
    const locale = await readLocale(params);
    const copy = workspace[locale];

    return (
      <>
        <h1>{copy.tabs[id].title}</h1>
        <p>{copy.status}</p>
      </>
    );
  };
}
