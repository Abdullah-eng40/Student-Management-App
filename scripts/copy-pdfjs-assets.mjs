import { copyFile, cp, mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { join } from "node:path";

const root=fileURLToPath(new URL("../",import.meta.url));
const source=join(root,"node_modules","pdfjs-dist");
const target=join(root,"public","pdfjs");

// Copy only version-matched public rendering assets from the installed package.
// Document bytes and worker requests never contain storage credentials.
await mkdir(target,{recursive:true});
await copyFile(join(source,"build","pdf.worker.min.mjs"),join(target,"pdf.worker.min.mjs"));
await copyFile(join(source,"LICENSE"),join(target,"LICENSE"));
for(const directory of ["cmaps","standard_fonts","iccs","wasm"]){
  await cp(join(source,directory),join(target,directory),{recursive:true,force:true});
}
