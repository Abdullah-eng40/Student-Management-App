import { describe, expect, it } from "vitest";
import { createVault, unlockVault, encryptValue, decryptValue, leaseValid } from "@/lib/offline/crypto";

const scope = { schoolId: "school-a", campusId: "campus-a", actorId: "actor-a", deviceId: "device-a", role: "registrar" };
describe("trusted offline vault", () => {
  it("encrypts records and verifies the wrapping passphrase and scope", async () => {
    const { envelope, key } = await createVault("synthetic-long-passphrase", scope);
    const sealed = await encryptValue(key, { title: "private synthetic notice" }, scope, "notice");
    expect(JSON.stringify(sealed)).not.toContain("private synthetic notice");
    const reopened = await unlockVault("synthetic-long-passphrase", envelope, scope);
    expect(await decryptValue(reopened, sealed, scope, "notice")).toEqual({ title: "private synthetic notice" });
    await expect(unlockVault("wrong-passphrase", envelope, scope)).rejects.toThrow();
    await expect(unlockVault("synthetic-long-passphrase", envelope, { ...scope, actorId: "actor-b" })).rejects.toThrow();
    await expect(decryptValue(key, sealed, scope, "outbox")).rejects.toThrow();
  });
  it("rejects expired leases and backwards clocks", () => {
    const lease = { issuedAt: 100_000, expiresAt: 200_000 };
    expect(leaseValid(lease, 150_000, 140_000)).toBe(true);
    expect(leaseValid(lease, 200_000, 140_000)).toBe(false);
    expect(leaseValid(lease, 120_000, 140_000)).toBe(false);
    expect(leaseValid(lease, 99_999, 100_000)).toBe(false);
  });
});
