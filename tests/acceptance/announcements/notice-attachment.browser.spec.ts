import { readFile } from "node:fs/promises";
import { expect,test } from "@playwright/test";
import { sessionState } from "../admissions-promotion/session-state";
import { fileHash,syntheticPDF } from "../admissions-promotion/demo-documents";
import { announcements,campusDraft,maxNoticeBytes,mutation,origin } from "./fixtures";

test("notice workspace uploads and downloads an exact 12 MiB synthetic PDF and publishes the reviewed version",async({browser})=>{
  test.setTimeout(90_000);
  const context=await browser.newContext({baseURL:origin,storageState:sessionState("approver"),acceptDownloads:true,viewport:{width:360,height:800}});
  try{
    const response=await context.request.post(announcements,mutation(campusDraft("Synthetic 12 MiB workspace")));
    expect(response.ok()).toBe(true);
    const {data:{id}}=await response.json();
    const page=await context.newPage();
    await page.goto(`/en/announcements/${id}`);
    const attachment=page.getByRole("region",{name:"Notice attachment"});
    const file=syntheticPDF(maxNoticeBytes);
    expect(file.length).toBe(maxNoticeBytes);
    await attachment.getByLabel("Choose a document").setInputFiles({name:"demo-notice.pdf",mimeType:"application/pdf",buffer:file});
    await attachment.getByRole("button",{name:"Upload document"}).click();
    await expect(attachment.getByRole("status")).toHaveText("Document uploaded.",{timeout:40_000});
    const link=attachment.getByRole("link",{name:"Download demo-notice.pdf",exact:true});
    await expect(link).toBeVisible();
    const [download]=await Promise.all([page.waitForEvent("download"),link.click()]);
    const bytes=await readFile(await download.path());
    expect(bytes.length).toBe(maxNoticeBytes);
    expect(fileHash(bytes)).toBe(fileHash(file));
    console.log("Notice UI exact 12 MiB download checksum matched");
    await page.reload();
    await expect(link).toBeVisible();
    await page.getByRole("button",{name:"Publish now"}).click();
    await expect(page.getByRole("button",{name:"Withdraw notice"})).toBeVisible();
    await expect(attachment.getByRole("button",{name:"Upload document"})).toHaveCount(0);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(360);
  }finally{await context.close();}
});
