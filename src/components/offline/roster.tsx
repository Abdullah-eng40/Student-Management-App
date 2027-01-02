"use client";

import { useState } from "react";
import { offlineRosterCopy } from "@/lib/i18n/offline";
import type { Locale } from "@/lib/i18n/routing";
import type { CachedRoster } from "@/lib/offline/contracts";

export function OfflineRoster({ roster, locale }: { roster: CachedRoster; locale: Locale }) {
  const copy = offlineRosterCopy[locale];
  const [search,setSearch] = useState("");
  const needle = search.trim().toLocaleLowerCase(locale);
  const students = roster.students.filter(student => student.name.toLocaleLowerCase(locale).includes(needle)
    || student.admissionNo.toLocaleLowerCase(locale).includes(needle));
  return <section className="admissions-flow" aria-label={copy.title}>
    <h2>{copy.title}</h2>
    <p><bdi>{roster.label}</bdi></p>
    <p>{copy.stale} {copy.savedAt} <time dateTime={new Date(roster.savedAt).toISOString()}>{new Date(roster.savedAt).toLocaleString(locale)}</time></p>
    <label>{copy.search} <input type="search" dir="auto" maxLength={150} value={search} onChange={event => setSearch(event.target.value)} /></label>
    {students.length === 0 ? <p role="status">{copy.empty}</p> : <ul className="admissions-list">
      {students.map(student => <li key={student.id}><bdi>{student.name}</bdi> <bdi dir="ltr">{student.admissionNo}</bdi></li>)}
    </ul>}
  </section>;
}
