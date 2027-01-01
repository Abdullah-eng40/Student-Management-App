import { test,expect } from "@playwright/test";
import { sessionState } from "../admissions-promotion/session-state";
import { announcements,campusDraft,mutation } from "./fixtures";
test("a cold offline reload uses the public shell and unlocks only the trusted local projection",async({browser})=>{
 const context=await browser.newContext({storageState:sessionState("approver")});
 try{
  const page=await context.newPage();
  const title="Synthetic cold reopen notice";
  const draft=await context.request.post(announcements,mutation(campusDraft(title)));
  const {data:{id,version}}=await draft.json();
  expect((await context.request.post(announcements,mutation({action:"publish",noticeId:id,version}))).ok()).toBe(true);
  await page.goto("/en/settings/sync");
  await page.getByLabel("Offline passphrase").fill("synthetic-reopen-passphrase");
  await page.getByRole("button",{name:"Enroll this device"}).click();
  await expect(page.getByText("Offline copy synced",{exact:true})).toBeVisible();
  await expect.poll(()=>page.evaluate(()=>Boolean(navigator.serviceWorker.controller))).toBe(true);
  await page.goto("/en/announcements");
  await context.setOffline(true);
  await page.reload();
  await expect(page).toHaveURL(/\/en\/offline$/);
  await expect(page.getByText(title,{exact:true})).toHaveCount(0);
  await page.getByLabel("Offline passphrase").fill("synthetic-reopen-passphrase");
  await page.getByRole("button",{name:"Unlock device"}).click();
  await expect(page.getByText(title,{exact:true})).toBeVisible();
  const cached=await page.evaluate(async()=>{
   const keys=await caches.keys();
   const urls=(await Promise.all(keys.map(async key=>(await (await caches.open(key)).keys()).map(request=>new URL(request.url).pathname)))).flat();
   return urls;
  });
  expect(cached).not.toContain("/en/announcements");
  expect(cached.some(path=>path.startsWith("/api/"))).toBe(false);
 }finally{await context.close();}
});
