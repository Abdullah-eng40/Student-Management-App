import { createHash } from "node:crypto";

// Generated solid-color 16x16 synthetic pixels, no student data.
// Exact-size padding uses format-defined metadata/comment chunks.
const samples = {
 jpeg: Buffer.from("/9j/2wBDAAYEBQYFBAYGBQYHBwYIChAKCgkJChQODwwQFxQYGBcUFhYaHSUfGhsjHBYWICwgIyYnKSopGR8tMC0oMCUoKSj/2wBDAQcHBwoIChMKChMoGhYaKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCj/wAARCAAQABADASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAb/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFAEBAAAAAAAAAAAAAAAAAAAABv/EABQRAQAAAAAAAAAAAAAAAAAAAAD/2gAMAwEAAhEDEQA/AKMA+EH/2Q==","base64"),
 png: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAIAAACQkWg2AAAACXBIWXMAAAPoAAAD6AG1e1JrAAAAGUlEQVQokWNIWPqLJMQwqmHpaCglDNekAQAO4v8QYCv6/wAAAABJRU5ErkJggg==","base64"),
 webp: Buffer.from("UklGRjoAAABXRUJQVlA4IC4AAADQAQCdASoQABAAAUAmJaACdLoB+AADsAD+62Rf/SbPE2eJs+EV/5glfkG65AAA","base64"),
};
export const maxBytes=5_242_880;
export const fileHash=(buffer:Buffer)=>createHash("sha256").update(buffer).digest("hex");
function pngChunk(type:string,data:Buffer) {
  const name=Buffer.from(type);
  const table=Array.from({length:256},(_,value)=>{
    let c=value;
    for(let bit=0;bit<8;bit++) c=(c&1)?(0xedb88320^(c>>>1)):(c>>>1);
    return c>>>0;
  });
  let crc=0xffffffff;
  for(const byte of name) crc=table[(crc^byte)&255]^(crc>>>8);
  for(const byte of data) crc=table[(crc^byte)&255]^(crc>>>8);
  const start=Buffer.alloc(4);start.writeUInt32BE(data.length);
  const end=Buffer.alloc(4);end.writeUInt32BE((crc^0xffffffff)>>>0);
  return Buffer.concat([start,name,data,end]);
}
function paddedPNG(size:number){
  const base=samples.png;
  const data=Buffer.alloc(size-base.length-12,65);
  Buffer.from("Comment\0").copy(data);
  return Buffer.concat([base.subarray(0,-12),pngChunk("tEXt",data),base.subarray(-12)]);
}
function paddedJPEG(size:number){
  const base=samples.jpeg;
  let remain=size-base.length;
  const segments:Buffer[]=[];
  while(remain>0){
    let length=Math.min(remain,65_537);
    if(remain-length>0&&remain-length<4) length-=4-(remain-length);
    if(length<4) throw new Error("Invalid JPEG padding length");
    const segment=Buffer.alloc(length,65);
    segment[0]=255;segment[1]=254;segment.writeUInt16BE(length-2,2);
    segments.push(segment);remain-=length;
  }
  return Buffer.concat([base.subarray(0,2),...segments,base.subarray(2)]);
}
function paddedWebP(size:number){
  const base=samples.webp;
  const padding=Buffer.alloc(size-base.length);
  Buffer.from("JUNK").copy(padding);padding.writeUInt32LE(padding.length-8,4);
  const result=Buffer.concat([base,padding]);result.writeUInt32LE(result.length-8,4);
  return result;
}
export function syntheticPDF(size:number){
  const stream="BT /F1 18 Tf 54 680 Td (Synthetic admission test document) Tj ET\n";
  const objects=[
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    `<< /Length ${Buffer.byteLength(stream)} >>\nstream\n${stream}endstream`,
  ];
  let prefix="%PDF-1.4\n";
  const offsets:number[]=[0];
  for(const [index,body] of objects.entries()){
    offsets.push(Buffer.byteLength(prefix));
    prefix+=`${index+1} 0 obj\n${body}\nendobj\n`;
  }
  const suffix=(xrefOffset:number)=>`xref\n0 ${offsets.length}\n0000000000 65535 f \n`+
    offsets.slice(1).map(offset=>`${String(offset).padStart(10,"0")} 00000 n \n`).join("")+
    `trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
  const xrefOffset=size-Buffer.byteLength(suffix(size));
  const padding=Buffer.alloc(xrefOffset-Buffer.byteLength(prefix),65);
  padding[0]=37;
  for(let pos=78;pos<padding.length-1;pos+=79){padding[pos]=10;padding[pos+1]=37;}
  padding[padding.length-1]=10;
  return Buffer.concat([Buffer.from(prefix),padding,Buffer.from(suffix(xrefOffset))]);
}
export function demoDocuments(){
  return [
    {name:"demo.pdf",mimeType:"application/pdf",buffer:syntheticPDF(maxBytes)},
    {name:"demo.jpeg",mimeType:"image/jpeg",buffer:paddedJPEG(maxBytes)},
    {name:"demo.png",mimeType:"image/png",buffer:paddedPNG(maxBytes)},
    {name:"demo.webp",mimeType:"image/webp",buffer:paddedWebP(maxBytes)},
  ];
}
