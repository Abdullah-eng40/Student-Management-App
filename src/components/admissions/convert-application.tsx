"use client";

import { useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { z } from "zod";
import type { Locale } from "@/lib/i18n/routing";
import { postAdmission } from "./request";

const outcomeSchema = z.object({ studentId: z.uuid() });

export function ConvertApplication({ applicationId, locale }: { applicationId: string; locale: Locale }) {
  const router = useRouter();
  const operation = useRef<{ admissionNo: string; key: string } | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const admissionNo = String(new FormData(event.currentTarget).get("admissionNo") ?? "").trim();
    if (operation.current?.admissionNo !== admissionNo) operation.current = { admissionNo, key: crypto.randomUUID() };
    setPending(true);
    setError("");
    try {
      const result = outcomeSchema.parse(await postAdmission("/api/v1/admissions",
        { action: "convert", applicationId, admissionNo }, operation.current.key));
      router.push(`/${locale}/students/${result.studentId}`);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "The application could not be converted.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={submit} className="admissions-controls">
      <label>Admission number <input name="admissionNo" required maxLength={64} /></label>
      <button className="admissions-button" type="submit" disabled={pending}>{pending ? "Converting…" : "Convert application"}</button>
      {error && <p role="alert">{error}</p>}
    </form>
  );
}
