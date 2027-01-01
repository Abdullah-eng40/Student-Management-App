import { test,expect } from "@playwright/test";
import { readFileSync } from "node:fs";
import { sessionState } from "../admissions-promotion/session-state";
test("a different school cannot unlock a prior local device partition",async({browser})=>{
 const context=await browser.newContext({storageState:sessionState("approver")});
 try{
  const page=await context.newPage();
  await page.goto("/en/settings/sync");
  await page.getByLabel("Offline passphrase").fill("synthetic-scope-passphrase");
  await page.getByRole("button",{name:"Enroll this device"}).click();
  await expect(page.getByText("Trusted device",{exact:true})).toBeVisible();
  const foreign=JSON.parse(readFileSync(sessionState("other-school"),"utf8"));
  await context.addCookies(foreign.cookies);
  await page.reload();
  await expect(page.getByText("This device is not enrolled.",{exact:true})).toBeVisible();
  await expect(page.getByRole("button",{name:"Unlock device"})).toHaveCount(0);
 }finally{await context.close();}
});
test("offline storage denial never claims enrollment succeeded",async({browser})=>{
 const context=await browser.newContext({storageState:sessionState("approver")});
 try{
  const page=await context.newPage();
  await page.addInitScript(()=>{Object.defineProperty(IDBFactory.prototype,"open",{value(){throw new DOMException("Denied","SecurityError");}});});
  await page.goto("/en/settings/sync");
  await expect(page.getByRole("region",{name:"Offline sync"}).getByRole("alert")).toBeVisible();
  await page.getByLabel("Offline passphrase").fill("synthetic-denied-passphrase");
  await page.getByRole("button",{name:"Enroll this device"}).click();
  await expect(page.getByText("Trusted device",{exact:true})).toHaveCount(0);
 }finally{await context.close();}
});
test("expired offline lease cannot be unlocked after a clock rollback",async({browser})=>{
 const context=await browser.newContext({storageState:sessionState("approver")});
 try{
  const page=await context.newPage();await page.clock.install();
  await page.goto("/en/settings/sync");
  await page.getByLabel("Offline passphrase").fill("synthetic-clock-passphrase");
  await page.getByRole("button",{name:"Enroll this device"}).click();
  await expect(page.getByText("Trusted device",{exact:true})).toBeVisible();
  await page.getByRole("button",{name:"Lock device"}).click();
  await context.setOffline(true);
  await page.clock.setSystemTime(new Date(Date.now()-3_600_000));
  await page.getByLabel("Offline passphrase").fill("synthetic-clock-passphrase");
  await page.getByRole("button",{name:"Unlock device"}).click();
  await expect(page.getByRole("alert")).toBeVisible();
  await expect(page.getByText("Trusted device",{exact:true})).toHaveCount(0);
  await page.clock.setSystemTime(new Date(Date.now()+25*3_600_000));
  await page.getByLabel("Offline passphrase").fill("synthetic-clock-passphrase");
  await page.getByRole("button",{name:"Unlock device"}).click();
  await expect(page.getByRole("alert")).toBeVisible();
  await expect(page.getByText("Trusted device",{exact:true})).toHaveCount(0);
 }finally{await context.close();}
});
