import { expect,test } from "@playwright/test";
import { sessionState } from "../admissions-promotion/session-state";

test("offline draft is encrypted and preserved through pause, lost ACK and retry",async({browser})=>{
  const context=await browser.newContext({storageState:sessionState("approver")});
  try{
    const page=await context.newPage();
    const passphrase="synthetic-queue-passphrase";
    async function unlock(button:string){
      await page.getByLabel("Offline passphrase").fill(passphrase);
      await page.getByRole("button",{name:button}).click();
      await expect(page.getByText("Trusted device",{exact:true})).toBeVisible();
    }
    await page.goto("/en/settings/sync");
    await unlock("Enroll this device");
    await page.getByRole("button",{name:"Pause notice sync"}).click();
    await expect(page.getByRole("button",{name:"Resume notice sync"})).toBeVisible();
    await page.goto("/en/announcements");
    await unlock("Unlock device");
    await context.setOffline(true);
    await page.getByText("Create offline draft",{exact:true}).click();
    const form=page.getByRole("region",{name:"Active notices"});
    const title="Synthetic encrypted queued draft";
    await form.getByLabel("Title",{exact:true}).fill(title);
    await form.getByLabel("Description",{exact:true}).fill("Synthetic offline payload");
    const future=new Date(Date.now()+3_600_000);
    const local=new Date(future.getTime()-future.getTimezoneOffset()*60_000).toISOString().slice(0,16);
    await form.getByLabel("Expiry (device time)").fill(local);
    await page.evaluate(()=>{
      const original=IDBObjectStore.prototype.put;
      IDBObjectStore.prototype.put=function(value,key){
        if(this.name==="vaults")throw new DOMException("Synthetic quota","QuotaExceededError");
        return original.call(this,value,key);
      };
      window.addEventListener("restore-test-quota",()=>{IDBObjectStore.prototype.put=original;},{once:true});
    });
    await form.getByRole("button",{name:"Save local draft"}).click();
    await expect(form.getByLabel("Title",{exact:true})).toHaveValue(title);
    await expect(form.getByRole("button",{name:"Save local draft"}).locator("..").getByRole("alert")).toBeVisible();
    await expect(form.getByText("Draft queued, not published.")).toHaveCount(0);
    await page.evaluate(()=>window.dispatchEvent(new Event("restore-test-quota")));
    await form.getByRole("button",{name:"Save local draft"}).click();
    await expect(form.getByText("Draft queued, not published.")).toBeVisible();
    const stored=await page.evaluate(async()=>{
      const db=await new Promise<IDBDatabase>((resolve,reject)=>{
        const req=indexedDB.open("school-admin-offline-v1");
        req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);
      });
      const value=await new Promise<unknown>((resolve,reject)=>{
        const req=db.transaction("vaults","readonly").objectStore("vaults").getAll();
        req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);
      });
      db.close();return JSON.stringify(value);
    });
    expect(stored).not.toContain(title);
    expect(stored).not.toContain("Synthetic offline payload");
    expect(stored).not.toContain(passphrase);
    await context.setOffline(false);
    const query="/api/v1/announcements?q="+encodeURIComponent(title);
    expect((await (await context.request.get(query)).json()).data).toHaveLength(0);
    await page.goto("/en/settings/sync");
    await unlock("Unlock device");
    await expect(page.getByText(title,{exact:true})).toBeVisible();
    let lost=false;
    await page.route("**/api/v1/sync/push",async route=>{
      if(!lost){lost=true;const response=await route.fetch();expect(response.ok()).toBe(true);await route.abort();return;}
      await route.continue();
    });
    await page.getByRole("button",{name:"Resume notice sync"}).click();
    await expect(page.getByText("retry",{exact:true})).toBeVisible();
    expect((await (await context.request.get(query)).json()).data).toHaveLength(1);
    await page.getByRole("button",{name:"Retry pending changes"}).click();
    await expect(page.getByText("acknowledged",{exact:true})).toBeVisible();
    expect((await (await context.request.get(query)).json()).data).toHaveLength(1);
  }finally{await context.close();}
});
