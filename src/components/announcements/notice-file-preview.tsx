"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import type { PDFDocumentLoadingTask, PDFDocumentProxy, RenderTask } from "pdfjs-dist";
import type { Locale } from "@/lib/i18n/routing";

export type PreviewFile = { id: string; filename: string; mime: string; bytes: number };

const labels = {
  en: { preview: "Preview", close: "Close preview", loading: "Loading preview.", error: "The preview could not be opened.",
    previous: "Previous page", next: "Next page", page: (page:number,total:number) => `Page ${page} of ${total}` },
  ur: { preview: "پیش منظر", close: "پیش منظر بند کریں", loading: "پیش منظر کھل رہا ہے۔", error: "پیش منظر نہیں کھل سکا۔",
    previous: "پچھلا صفحہ", next: "اگلا صفحہ", page: (page:number,total:number) => `صفحہ ${page} از ${total}` },
};

const imageTypes = ["image/jpeg", "image/png", "image/webp", "image/gif"];

async function readNoticeFile(file: PreviewFile, signal: AbortSignal) {
  const response = await fetch(`/api/v1/files/${file.id}`, { cache:"no-store", credentials:"same-origin", signal });
  if (!response.ok || response.headers.get("content-type") !== file.mime ||
      Number(response.headers.get("X-Document-Bytes")) !== file.bytes) {
    await response.body?.cancel();
    throw new Error("Preview access or metadata changed.");
  }
  const blob = await response.blob();
  if (blob.size !== file.bytes || blob.type !== file.mime) throw new Error("Preview file changed.");
  return blob;
}

function ImagePreview({file,locale}:{file:PreviewFile;locale:Locale}) {
  const [url,setUrl]=useState<string|null>(null);
  const [failed,setFailed]=useState(false);
  useEffect(()=>{
    const controller=new AbortController();
    let temporaryUrl:string|undefined;
    void readNoticeFile(file,controller.signal).then(blob=>{
      if(controller.signal.aborted) return;
      temporaryUrl=URL.createObjectURL(blob);
      setUrl(temporaryUrl);
    }).catch(()=>{if(!controller.signal.aborted) setFailed(true);});
    return ()=>{
      controller.abort();
      if(temporaryUrl) URL.revokeObjectURL(temporaryUrl);
    };
  },[file]);
  if(failed) return <p role="alert">{labels[locale].error}</p>;
  return url?<Image src={url} alt={file.filename} unoptimized width={320} height={240}
    style={{maxWidth:"100%",width:"auto",height:"auto",maxHeight:"60vh",objectFit:"contain"}}
    onError={()=>setFailed(true)}/>:<p role="status">{labels[locale].loading}</p>;
}

function PdfPreview({file,locale}:{file:PreviewFile;locale:Locale}) {
  const [document,setDocument]=useState<PDFDocumentProxy|null>(null);
  const [page,setPage]=useState(1);
  const [failed,setFailed]=useState(false);
  const [rendered,setRendered]=useState<number|null>(null);
  const canvas=useRef<HTMLCanvasElement>(null);
  const copy=labels[locale];
  useEffect(()=>{
    const controller=new AbortController();
    let task:PDFDocumentLoadingTask|undefined;
    async function open() {
      const blob=await readNoticeFile(file,controller.signal);
      const pdfjs=await import("pdfjs-dist");
      const bytes=await blob.arrayBuffer();
      if(controller.signal.aborted) return;
      pdfjs.GlobalWorkerOptions.workerSrc="/pdfjs/pdf.worker.min.mjs";
      // Render page pixels only, without executing annotations, scripts or XFA.
      task=pdfjs.getDocument({data:bytes,enableXfa:false,stopAtErrors:true,maxImageSize:16_000_000,
        cMapUrl:"/pdfjs/cmaps/",cMapPacked:true,standardFontDataUrl:"/pdfjs/standard_fonts/",
        iccUrl:"/pdfjs/iccs/",wasmUrl:"/pdfjs/wasm/",useWasm:false});
      const loaded=await task.promise;
      if(!controller.signal.aborted) setDocument(loaded);
    }
    void open().catch(()=>{if(!controller.signal.aborted) setFailed(true);});
    return ()=>{controller.abort(); if(task) void task.destroy().catch(()=>undefined);};
  },[file]);
  useEffect(()=>{
    let cancelled=false;
    let rendering:RenderTask|undefined;
    async function draw() {
      if(!document || !canvas.current) return;
      const pdfPage=await document.getPage(page);
      if(cancelled || !canvas.current) return;
      const original=pdfPage.getViewport({scale:1});
      const viewport=pdfPage.getViewport({scale:Math.min(1.5,1200/Math.max(original.width,original.height))});
      const element=canvas.current;
      element.width=Math.ceil(viewport.width); element.height=Math.ceil(viewport.height);
      const { AnnotationMode }=await import("pdfjs-dist");
      if(cancelled) return;
      rendering=pdfPage.render({canvas:element,viewport,annotationMode:AnnotationMode.DISABLE});
      await rendering.promise;
      if(!cancelled) setRendered(page);
    }
    void draw().catch(()=>{if(!cancelled) setFailed(true);});
    return ()=>{cancelled=true; rendering?.cancel();};
  },[document,page]);
  if(failed) return <p role="alert">{copy.error}</p>;
  return <>
    {rendered!==page&&<p role="status">{copy.loading}</p>}
    <canvas ref={canvas} role="img" aria-label={file.filename}
      style={{maxWidth:"100%",height:"auto",visibility:rendered===page?"visible":"hidden"}}/>
    {document&&rendered===page&&<div className="admissions-controls">
      <button type="button" disabled={page===1} onClick={()=>setPage(value=>value-1)}>{copy.previous}</button>
      <p role="status">{copy.page(page,document.numPages)}</p>
      <button type="button" disabled={page===document.numPages} onClick={()=>setPage(value=>value+1)}>{copy.next}</button>
    </div>}
  </>;
}

export function NoticeFilePreview({file,locale}:{file:PreviewFile;locale:Locale}) {
  const [open,setOpen]=useState(false);
  const copy=labels[locale];
  const image=imageTypes.includes(file.mime);
  if(!image&&file.mime!=="application/pdf") return null;
  return <>
    {!open?<button type="button" aria-label={`${copy.preview} ${file.filename}`} onClick={()=>setOpen(true)}>{copy.preview}</button>
      :<div className="admissions-flow">
        <button type="button" onClick={()=>setOpen(false)}>{copy.close}</button>
        {image?<ImagePreview file={file} locale={locale}/>:<PdfPreview file={file} locale={locale}/>}
      </div>}
  </>;
}
