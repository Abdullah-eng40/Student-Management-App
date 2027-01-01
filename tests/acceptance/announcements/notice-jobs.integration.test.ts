import { expect, test } from "vitest";
import { api, data, expectDenied, record } from "../admissions-promotion/api-fixtures";
import { announcements, campusDraft, mutation, noticeJobs } from "./fixtures";

test("FR-COM-001 publishes and expires scheduled notices without an open browser", async () => {
  const approver = await api("approver");
  const otherCampus = await api("other-campus");
  const scheduler = await api();
  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret) throw new Error("The isolated runner must supply the synthetic scheduler credential.");
  expect((await scheduler.post(noticeJobs)).status()).toBe(403);

  const baseTime = Date.now();
  const publishAt = new Date(baseTime + 6_000).toISOString();
  const expiresAt = new Date(baseTime + 16_000).toISOString();
  const draft = record(await data(await approver.post(announcements, mutation(campusDraft("Synthetic scheduled notice", expiresAt)))));
  const id = String(draft.id);
  expect(await data(await approver.post(announcements, mutation({ action: "publish", noticeId: id, version: draft.version, publishAt }))))
    .toMatchObject({ id, status: "scheduled" });

  const detail = async () => data(await approver.get(announcements, { params: { id } }));
  const feed = async () => data(await approver.get(announcements, { params: { view: "active" } }));
  const runDueJobs = async () => {
    const response = await scheduler.post(noticeJobs, { headers: { Authorization: `Bearer ${cronSecret}` } });
    expect(response.ok()).toBe(true);
  };
  await runDueJobs();
  expect(await detail()).toMatchObject({ status: "scheduled" });
  expect(await feed()).not.toEqual(expect.arrayContaining([expect.objectContaining({ id })]));
  await expectDenied(await otherCampus.get(announcements, { params: { id } }), 404);

  await expect.poll(async () => {
    await runDueJobs();
    return detail();
  }, { timeout: 10_000 }).toMatchObject({ status: "published" });
  expect(await feed()).toEqual(expect.arrayContaining([expect.objectContaining({ id })]));
  await expect.poll(feed, { timeout: 16_000 }).not.toEqual(expect.arrayContaining([expect.objectContaining({ id })]));
  await runDueJobs();
  expect(await detail()).toMatchObject({ status: "expired" });
  await runDueJobs();
  expect(await detail()).toMatchObject({ status: "expired" });
}, 40_000);
