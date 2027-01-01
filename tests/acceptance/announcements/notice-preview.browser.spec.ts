import { expect,test } from "@playwright/test";
import { sessionState } from "../admissions-promotion/session-state";
import { announcements,campusDraft,mutation,origin } from "./fixtures";

const png=Buffer.from("iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAIAAACQkWg2AAAACXBIWXMAAAPoAAAD6AG1e1JrAAAAGUlEQVQokWNIWPqLJMQwqmHpaCglDNekAQAO4v8QYCv6/wAAAABJRU5ErkJggg==","base64");

test("notice image preview uses private authorized retrieval and closes without retaining the image",async({browser})=>{
 const context=await browser.newContext({baseURL:origin,storageState:sessionState("approver"),viewport:{width:360,height:800}});
 try {
  const response=await context.request.post(announcements,mutation(campusDraft("Synthetic private image preview")));
  expect(response.ok()).toBe(true);
  const {data:{id}}=await response.json();
  const page=await context.newPage();
  await page.goto(`/en/announcements/${id}`);
  const attachment=page.getByRole("region",{name:"Notice attachment"});
  await attachment.getByLabel("Choose a document").setInputFiles({name:"notice.png",mimeType:"image/png",buffer:png});
  await attachment.getByRole("button",{name:"Upload document"}).click();
  await expect(attachment.getByRole("status")).toHaveText("Document uploaded.");
  const preview=attachment.getByRole("button",{name:"Preview notice.png",exact:true});
  await expect(preview).toBeVisible();
  const fileResponse=page.waitForResponse(r=>/\/api\/v1\/files\/[a-f0-9-]+$/.test(r.url())&&r.request().method()==="GET");
  await preview.click();
  const r=await fileResponse;
  expect(r.headers()["cache-control"]).toBe("private, no-store");
  const image=attachment.getByRole("img",{name:"notice.png",exact:true});
  await expect(image).toBeVisible();
  await expect.poll(()=>image.evaluate(el=>(el as HTMLImageElement).naturalWidth)).toBe(16);
  const url=await image.getAttribute("src");
  expect(url).toMatch(/^blob:/);
  await attachment.getByRole("button",{name:"Close preview",exact:true}).click();
  await expect(image).toHaveCount(0);
  expect(await page.evaluate(async url=>fetch(url!).then(()=>true,()=>false),url)).toBe(false);
  await page.route("**/api/v1/files/*",route=>route.fulfill({status:403,body:"Denied"}));
  await preview.click();
  await expect(attachment.getByRole("alert")).toHaveText("The preview could not be opened.");
  await expect(image).toHaveCount(0);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(360);
 }finally{await context.close();}
});
