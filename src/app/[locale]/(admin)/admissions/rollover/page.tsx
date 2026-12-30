import { readLocale, type LocaleProps } from "@/lib/i18n/locale-params";
import { requirePageActor } from "@/lib/server/session";
import { promotionOptions } from "@/lib/server/promotions";
import { RolloverForm } from "@/components/admissions/rollover-form";

export default async function RolloverPage({ params }: LocaleProps) {
  const locale = await readLocale(params);
  const actor = await requirePageActor(locale);
  const options = await promotionOptions(actor);
  return (
    <section className="admissions-flow" lang="en">
      <h1>Year rollover</h1>
      <RolloverForm {...options} canApprove={actor.can_approve} />
    </section>
  );
}
