import { expect, test } from "@playwright/test";
import { sessionState } from "../admissions-promotion/session-state";
import { announcements, campusDraft, campuses, classes, mutation, origin } from "./fixtures";

test("notice review names the targeted class and keeps the owning tab active at mobile widths",async({browser})=>{
  const manager=await browser.newContext({baseURL:origin,storageState:sessionState("approver"),viewport:{width:320,height:740}});
  try{
    const draft=await manager.request.post(announcements,mutation({
      ...campusDraft("Synthetic review class"),audience:{type:"class",campusId:campuses.a1.campusId,classId:classes.source.id},
    }));
    expect(draft.ok()).toBe(true);
    const {data:{id}}=await draft.json();
    const page=await manager.newPage();
    await page.goto(`/en/announcements/${id}`);
    await expect(page.getByRole("region",{name:"Notice preview"})).toContainText(classes.source.label);
    await expect(page.getByRole("link",{name:"Notice",exact:true})).toHaveAttribute("aria-current","location");
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(320);
    await page.goto(`/ur/announcements/${id}`);
    await expect(page.locator("html")).toHaveAttribute("dir","rtl");
    await expect(page.locator('nav.bottom-nav a[aria-current="location"]')).toHaveAttribute("href","/ur/announcements");
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(320);
  }finally{await manager.close();}
});

test("active online feed reconciles a newly published or withdrawn notice on focus without a page reload",async({browser})=>{
  const context=await browser.newContext({baseURL:origin,storageState:sessionState("approver")});
  try{
    const page=await context.newPage();
    await page.goto("/en/announcements");
    const active=page.getByRole("region",{name:"Active notices"});
    const title="Synthetic online reconciliation";
    const draft=await context.request.post(announcements,mutation(campusDraft(title)));
    expect(draft.ok()).toBe(true);
    const {data:{id,version}}=await draft.json();
    const published=await context.request.post(announcements,mutation({action:"publish",noticeId:id,version}));
    expect(published.ok()).toBe(true);
    await page.evaluate(()=>window.dispatchEvent(new Event("focus")));
    await expect(active.getByText(title,{exact:true})).toBeVisible({timeout:10_000});
    await context.setOffline(true);
    await expect(active.getByText(title,{exact:true})).toHaveCount(0);
    await context.setOffline(false);
    await page.evaluate(()=>window.dispatchEvent(new Event("focus")));
    await expect(active.getByText(title,{exact:true})).toBeVisible({timeout:10_000});
    const withdrawn=await context.request.post(announcements,mutation({action:"withdraw",noticeId:id}));
    expect(withdrawn.ok()).toBe(true);
    await page.evaluate(()=>window.dispatchEvent(new Event("focus")));
    await expect(active.getByText(title,{exact:true})).toHaveCount(0,{timeout:10_000});
  }finally{await context.close();}
});
