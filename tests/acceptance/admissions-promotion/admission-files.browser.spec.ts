import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { classes, origin } from "./fixtures";
import { sessionState } from "./session-state";
import { demoDocuments, fileHash, maxBytes } from "./demo-documents";

test("FR-STU-005 uploads and downloads all four approved 5 MiB demo documents through the Admissions UI", async ({ browser }) => {
  test.setTimeout(120_000);
  const context=await browser.newContext({baseURL:origin,storageState:sessionState("registrar"),acceptDownloads:true});
  try {
    const page=await context.newPage();
    await page.goto("/en/admissions");
    await page.getByLabel("Applicant name").fill("Synthetic 5 MiB Admission Demo");
    await page.getByLabel("Intake class").selectOption(classes.promoted.id);
    await page.getByRole("button",{name:"Record enquiry"}).click();
    await expect(page.getByRole("heading",{name:"Synthetic 5 MiB Admission Demo"})).toBeVisible();
    const docs=page.getByRole("region",{name:"Admission documents"});
    const upload=docs.getByRole("button",{name:"Upload document"});
    for(const fixture of demoDocuments()){
      expect(fixture.buffer.length).toBe(maxBytes);
      await docs.getByLabel("Choose a document").setInputFiles(fixture);
      if(fixture.mimeType==="application/pdf"){
        await context.setOffline(true);
        await upload.click();
        await expect(docs.getByRole("alert")).toBeVisible();
        await context.setOffline(false);
      }
      await upload.click();
      await expect(docs.getByRole("status")).toHaveText("Document uploaded.",{timeout:30_000});
      const link=docs.getByRole("link",{name:"Download "+fixture.name,exact:true});
      await expect(link).toBeVisible();
      expect(await link.getAttribute("href")).toMatch(/^\/api\/v1\/files\/[\da-f-]{36}$/i);
      const [download]=await Promise.all([page.waitForEvent("download"),link.click()]);
      expect(download.suggestedFilename()).toBe(fixture.name);
      const downloaded=await readFile(await download.path());
      expect(downloaded.length).toBe(maxBytes);
      expect(fileHash(downloaded)).toBe(fileHash(fixture.buffer));
      console.log(`Verified upload and exact downloaded checksum: ${fixture.name} (${downloaded.length} bytes)`);
    }
    await expect(docs.getByRole("link",{name:/Download demo\./})).toHaveCount(4);
    await page.reload();
    await expect(docs.getByRole("link",{name:/Download demo\./})).toHaveCount(4);
    await page.goto(page.url().replace("/en/","/ur/"));
    await expect(page.locator("html")).toHaveAttribute("dir","rtl");
    await expect(page.getByRole("region",{name:"داخلے کی دستاویزات"}).getByRole("link")).toHaveCount(4);
  }finally { await context.close(); }
});
