"use client";

import Link from "next/link";
import { useEffect, useState, useSyncExternalStore } from "react";
import { noticeCopy } from "@/lib/i18n/announcements";
import type { Locale } from "@/lib/i18n/routing";
import type { Notice } from "@/lib/server/announcements";

function subscribe(listener: () => void) {
  window.addEventListener("online", listener);
  window.addEventListener("offline", listener);
  return () => {
    window.removeEventListener("online", listener);
    window.removeEventListener("offline", listener);
  };
}

export function ActiveNotices({ locale, initial }: { locale: Locale; initial: Notice[] }) {
  const copy = noticeCopy[locale];
  const online = useSyncExternalStore(subscribe, () => navigator.onLine, () => true);
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1_000);
    return () => window.clearInterval(timer);
  }, []);
  const active = now === null ? initial : initial.filter(notice => Date.parse(notice.expiresAt) > now);

  return <section aria-labelledby="active-notices" className="notice-group">
    <h2 id="active-notices">{copy.active}</h2>
    {!online ? <p role="status">{copy.offline}</p> : active.length === 0 ? <p>{copy.emptyActive}</p> :
      <ul className="admissions-list">{active.map(notice => <li key={notice.id}>
        <h3><Link className="admissions-link" href={`/${locale}/announcements/${notice.id}`}><bdi>{notice.title}</bdi></Link></h3>
        <p dir="auto">{notice.description}</p>
      </li>)}</ul>}
  </section>;
}
