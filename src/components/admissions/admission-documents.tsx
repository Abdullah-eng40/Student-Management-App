"use client";

import { useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { admissionChunkBytes, admissionDocumentAccept, admissionDocumentMaxBytes } from "@/lib/admission-file-policy";
import { noticeDocumentMaxBytes, noticeDocumentTypes } from "@/lib/notice-file-policy";
import { NoticeFilePreview } from "@/components/announcements/notice-file-preview";
import type { Locale } from "@/lib/i18n/routing";

type DocumentInfo = { id: string; filename: string; mime: string; bytes: number };
const copy = {
  en: { heading:"Admission documents", empty:"No documents uploaded.", choose:"Choose a document",
    rules:"PDF, JPEG, PNG or WebP. Maximum 5 MiB per document.", upload:"Upload document",
    uploading:"Uploading document", unavailable:"Private document storage is not configured.",
    invalid:"Choose a supported nonempty document within 5 MiB.", error:"The document could not be saved. Retry with the same file.",
    done:"Document uploaded.", download:"Download" },
  ur: { heading:"داخلے کی دستاویزات", empty:"کوئی دستاویز اپ لوڈ نہیں ہوئی۔", choose:"دستاویز منتخب کریں",
    rules:"PDF، JPEG، PNG یا WebP۔ فی دستاویز زیادہ سے زیادہ 5 MiB۔", upload:"دستاویز اپ لوڈ کریں",
    uploading:"دستاویز اپ لوڈ ہو رہی ہے", unavailable:"نجی دستاویزات کا ذخیرہ ترتیب نہیں دیا گیا۔",
    invalid:"درست فارمیٹ اور 5 MiB تک کی دستاویز منتخب کریں۔", error:"دستاویز محفوظ نہیں ہوئی۔ اسی فائل کے ساتھ دوبارہ کوشش کریں۔",
    done:"دستاویز اپ لوڈ ہو گئی۔", download:"ڈاؤن لوڈ" },
} as const;

const noticeCopy = {
  en: { ...copy.en, heading: "Notice attachment", empty: "No attachment uploaded.", rules: "PDF, JPEG, PNG, GIF or WebP. Maximum 12 MiB.",
    invalid: "Choose a supported nonempty attachment within 12 MiB." },
  ur: { ...copy.ur, heading: "اطلاع کی منسلک فائل", empty: "کوئی فائل اپ لوڈ نہیں ہوئی۔", rules: "PDF، JPEG، PNG، GIF یا WebP۔ زیادہ سے زیادہ 12 MiB۔",
    invalid: "درست فارمیٹ اور 12 MiB تک کی فائل منتخب کریں۔" },
};

async function checksum(content: ArrayBuffer) {
  const digest = await crypto.subtle.digest("SHA-256", content);
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2,"0")).join("");
}
async function assertResponse(response: Response) {
  if(!response.ok) throw new Error("Upload failed");
}

type DocumentProps = { locale: Locale; documents: DocumentInfo[]; editable: boolean; configured: boolean };

export function AdmissionDocuments({ applicationId, ...props }: DocumentProps & { applicationId: string }) {
  return <PrivateDocuments {...props} target={{ applicationId }} />;
}

export function NoticeAttachment({ noticeId, ...props }: DocumentProps & { noticeId: string }) {
  return <PrivateDocuments {...props} target={{ noticeId }} />;
}

function PrivateDocuments({ locale, target, documents, editable, configured }: DocumentProps & {
  target: { applicationId: string } | { noticeId: string };
}) {
  const notice = "noticeId" in target;
  const labels = notice ? noticeCopy[locale] : copy[locale];
  const accept = notice ? noticeDocumentTypes.join(",") : admissionDocumentAccept;
  const maxBytes = notice ? noticeDocumentMaxBytes : admissionDocumentMaxBytes;
  const labelId = notice ? "notice-attachment-title" : "admission-documents-title";
  const rulesId = notice ? "notice-attachment-rules" : "admission-document-rules";
  const router=useRouter();
  const input=useRef<HTMLInputElement>(null);
  const retry=useRef<{file:File;key:string}|null>(null);
  const [file,setFile]=useState<File|null>(null);
  const [busy,setBusy]=useState(false);
  const [progress,setProgress]=useState(0);
  const [error,setError]=useState("");
  const [message,setMessage]=useState("");
  async function submit(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if(!file || !accept.split(",").includes(file.type) || !file.size || file.size>maxBytes) {
      setError(labels.invalid); return;
    }
    if(retry.current?.file!==file) retry.current={file,key:crypto.randomUUID()};
    setError(""); setMessage(""); setBusy(true); setProgress(0);
    try {
      const content=await file.arrayBuffer();
      const start=await fetch("/api/v1/files/upload-sessions",{
        method:"POST",headers:{"Content-Type":"application/json","Idempotency-Key":retry.current.key},
        body:JSON.stringify({...target,filename:file.name,mime:file.type,bytes:file.size,sha256:await checksum(content)}),
        cache:"no-store",
      });
      await assertResponse(start);
      const response:unknown=await start.json();
      if(typeof response!=="object" || response===null || !("data" in response) || typeof response.data!=="object"
        || response.data===null || !("id" in response.data) || typeof response.data.id!=="string"
        || !/^[a-f0-9-]{36}$/i.test(response.data.id)) throw new Error("Invalid upload session");
      const path="/api/v1/files/"+response.data.id;
      for(let offset=0,index=0;offset<content.byteLength;offset+=admissionChunkBytes,index++){
        const chunk=content.slice(offset,offset+admissionChunkBytes);
        await assertResponse(await fetch(path+"/chunks?index="+index,{
          method:"POST",headers:{"Content-Type":"application/octet-stream","X-Content-SHA256":await checksum(chunk)},body:chunk,
          cache:"no-store",
        }));
        setProgress(Math.min(99,Math.floor(100*(offset+chunk.byteLength)/content.byteLength)));
      }
      await assertResponse(await fetch(path+"/complete",{method:"POST",cache:"no-store"}));
      setProgress(100); setMessage(labels.done); setFile(null); retry.current=null;
      if(input.current) input.current.value="";
      router.refresh();
    }catch { setError(labels.error); }
    finally { setBusy(false); }
  }
  return <section aria-labelledby={labelId} className="admissions-flow">
    <h2 id={labelId}>{labels.heading}</h2>
    {!documents.length?<p>{labels.empty}</p>:<ul className="admissions-list">
      {documents.map(doc=><li key={doc.id}>
        <span><bdi>{doc.filename}</bdi> ({Math.ceil(doc.bytes/1024)} KiB)</span>
        <a className="admissions-link" href={`/api/v1/files/${doc.id}`} download aria-label={`${labels.download} ${doc.filename}`}>{labels.download}</a>
        {notice && <NoticeFilePreview file={doc} locale={locale}/>}
      </li>)}
    </ul>}
    {editable && (configured ? <form className="admissions-flow" onSubmit={submit}>
      <p id={rulesId}>{labels.rules}</p>
      <label>{labels.choose}
        <input ref={input} type="file" accept={accept} aria-describedby={rulesId}
          disabled={busy} onChange={event=>{setFile(event.target.files?.[0]??null); retry.current=null; setError(""); setMessage("");}}/>
      </label>
      <button className="admissions-button" type="submit" disabled={!file||busy}>{labels.upload}</button>
      {busy&&<progress aria-label={labels.uploading} value={progress} max={100}/>}
      {error&&<p role="alert">{error}</p>}
      {message&&<p role="status">{message}</p>}
    </form>:<p>{labels.unavailable}</p>)}
  </section>;
}
