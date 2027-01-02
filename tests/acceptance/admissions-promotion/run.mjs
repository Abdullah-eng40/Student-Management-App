import { spawn } from "node:child_process";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { mkdir, mkdtemp, readdir, readFile, rm } from "node:fs/promises";
import { createServer } from "node:net";
import { createServer as createHttpServer } from "node:http";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { setTimeout as delay } from "node:timers/promises";
import EmbeddedPostgres from "embedded-postgres";
import { Client } from "pg";
import { origin, syntheticLogin } from "./fixtures.ts";
import { seedAdmissions } from "./seed.mjs";
import { seedCatalog } from "../classes-calendar-staff/seed.mjs";
import { verifyProvisioning, verifyRuntimeGrants } from "./tenancy-db.mjs";
import { storageFixture } from "./storage-fixture.mjs";
import { authEmailFixture } from "./auth-email-fixture.mjs";

const root = fileURLToPath(new URL("../../../", import.meta.url));
const options = process.argv.slice(2);
const suite = options[0] === "--classes" ? "classes-calendar-staff" : options[0] === "--announcements" ? "announcements" : "admissions-promotion";
if (suite !== "admissions-promotion") options.shift();
const mode = options[0] ?? "all";
if (options.length > 1 || !["all", "api", "browser"].includes(mode)) throw new Error("Choose all, api or browser.");
const configuration = `tests/acceptance/${suite}`;

function start(script, args, env) {
  const child = spawn(process.execPath, [join(root, script), ...args], { cwd: root, env, stdio: "inherit", windowsHide: true });
  const completed = new Promise((resolveExit, reject) => {
    child.once("error", reject);
    child.once("exit", (code) => resolveExit(code ?? 1));
  });
  return { child, completed };
}

async function port(requested = 0) {
  const probe = createServer();
  await new Promise((ready, reject) => {
    probe.once("error", reject);
    probe.listen(requested, "127.0.0.1", ready);
  });
  const result = probe.address().port;
  await new Promise((closed, reject) => probe.close((error) => error ? reject(error) : closed()));
  return result;
}

async function waitForApp(child) {
  for (let attempt = 0; attempt < 100; attempt++) {
    if (child.exitCode !== null) throw new Error("The acceptance web server exited before readiness.");
    try {
      if ((await fetch(`${origin}/api/v1/health`, { signal: AbortSignal.timeout(500) })).ok) return;
    } catch {
      // Next may still be opening its local listen socket.
    }
    await delay(200);
  }
  throw new Error("The acceptance web server did not become ready.");
}

await port(Number(new URL(origin).port));
const tempRoot = resolve(tmpdir());
const prefix = join(tempRoot, "school-admissions-");
const temporary = await mkdtemp(prefix);
const states = join(temporary, "sessions");
const password = randomBytes(32).toString("hex");
const runtimePassword = randomBytes(32).toString("hex");
const adminPort = await port();
const cluster = new EmbeddedPostgres({
  databaseDir: join(temporary, "cluster"),
  user: "postgres", password, port: adminPort, authMethod: "scram-sha-256",
  postgresFlags: ["-h", "127.0.0.1", "-c", "unix_socket_directories="], initdbFlags: ["--no-locale", "--encoding=UTF8"],
  autoRehydrateSymlinks: true,
  onLog: () => undefined,
});
const db = new Client({ host: "127.0.0.1", port: adminPort, database: "postgres", user: "postgres", password });
const syntheticAuthKey = randomBytes(32).toString("hex");
const syntheticStorageKey = randomBytes(32).toString("hex");
const storage = storageFixture(syntheticStorageKey);
const emailAuth = authEmailFixture(syntheticAuthKey, syntheticStorageKey);
const syntheticCronSecret = randomBytes(32).toString("hex");
const auth = createHttpServer(async (request, response) => {
  if (await storage.handle(request, response)) return;
  if (await emailAuth.handle(request, response)) return;
  if (request.method === "GET" && request.url?.startsWith("/auth/v1/admin/users/")) {
    if (request.headers.apikey !== syntheticStorageKey || request.headers.authorization !== `Bearer ${syntheticStorageKey}`) {
      response.writeHead(403).end(); return;
    }
    const id = request.url.split("/").at(-1);
    if (id === "80000000-0000-4000-8000-000000000004") {
      response.writeHead(503).end(); return;
    }
    if (id === "80000000-0000-4000-8000-000000000001" || id === "80000000-0000-4000-8000-000000000003") {
      response.writeHead(200, { "Content-Type": "application/json" }).end(JSON.stringify({
        id: "80000000-0000-4000-8000-000000000001", is_anonymous: false,
        email_confirmed_at: "2026-12-01T00:00:00Z",
      })); return;
    }
    response.writeHead(404).end(); return;
  }
  if (request.method !== "POST" || request.url !== "/auth/v1/token?grant_type=password" || request.headers.apikey !== syntheticAuthKey) {
    response.writeHead(403).end();
    return;
  }
  try {
    const chunks = [];
    let bytes = 0;
    for await (const chunk of request) {
      bytes += chunk.length;
      if (bytes > 8_192) {
        response.writeHead(413).end();
        return;
      }
      chunks.push(chunk);
    }
    const credentials = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    const fixtureIdentity = emailAuth.login(credentials?.email, credentials?.password);
    if (!fixtureIdentity && (credentials?.email !== syntheticLogin.email || credentials?.password !== syntheticLogin.password)) {
      response.writeHead(401).end();
      return;
    }
    response.writeHead(200, { "Content-Type": "application/json" });
    response.end(JSON.stringify({ user: { id: fixtureIdentity ?? syntheticLogin.id, is_anonymous: false } }));
  } catch {
    response.writeHead(400).end();
  }
});
let clusterStarted = false;
let connected = false;
try {
  await mkdir(states, { mode: 0o700 });
  await cluster.initialise();
  await cluster.start();
  clusterStarted = true;
  await db.connect();
  connected = true;
  const migrations = join(root, "supabase/migrations");
  for (const file of (await readdir(migrations)).filter((name) => name.endsWith(".sql")).sort()) {
    await db.query(await readFile(join(migrations, file), "utf8"));
  }
  // The interpolated password is a fixed-length locally generated hexadecimal string.
  await db.query(`create role admissions_test login nosuperuser nobypassrls password '${runtimePassword}'; grant school_admin_runtime to admissions_test`);
  await verifyProvisioning(db);
  await new Promise((ready, reject) => {
    auth.once("error", reject);
    auth.listen(0, "127.0.0.1", ready);
  });

  const testEnv = { ...process.env, APP_ORIGIN: origin, ADMISSIONS_TEST_STATE_DIR: states,
    DATABASE_URL_RUNTIME: `postgresql://admissions_test:${runtimePassword}@127.0.0.1:${adminPort}/postgres`,
    SUPABASE_URL: `http://127.0.0.1:${auth.address().port}`, SUPABASE_AUTH_KEY: syntheticAuthKey, SUPABASE_SERVICE_ROLE_KEY: syntheticStorageKey,
    CRON_SECRET: syntheticCronSecret,
    AUTH_EMAIL_FLOWS_ENABLED: "true",
    ANNOUNCEMENTS_ENABLED: suite === "announcements" || suite === "classes-calendar-staff" ? "true" : "false",
    OFFLINE_SYNC_ENABLED: suite === "announcements" || suite === "classes-calendar-staff" ? "true" : "false",
    CLASSES_CALENDAR_STAFF_ENABLED: suite === "classes-calendar-staff" ? "true" : "false",
    OFFLINE_LEASE_HOURS: "24",
    NOTICE_LOG_RETENTION_DAYS: "30",
    APP_SESSION_HOURS: "12",
    NEXT_PUBLIC_SUPABASE_URL: "", NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "" };
  const build = await start("node_modules/next/dist/bin/next", ["build", "--turbopack"], testEnv).completed;
  if (build) throw new Error("Production build failed.");
  const assets = join(root, ".next/static");
  for (const asset of (await readdir(assets, { recursive: true })).filter((name) => name.endsWith(".js"))) {
    const source = await readFile(join(assets, asset), "utf8");
    assert.ok(!source.includes(syntheticAuthKey) && !source.includes(syntheticStorageKey) && !source.includes(syntheticCronSecret) && !source.includes("/auth/v1/token") && !source.includes("/auth/v1/admin/users/") && !source.includes("/storage/v1/object/authenticated/"), "Provider credentials and calls must stay server-side.");
  }
  console.log("Tenancy build: synthetic Auth key and provider password endpoint are absent from browser scripts.");

  const exitCodes = [];
  if (mode !== "browser") {
    storage.reset();
    emailAuth.reset();
    await seedAdmissions(db, states);
    if (suite === "classes-calendar-staff") await seedCatalog(db, states);
    await verifyRuntimeGrants(testEnv.DATABASE_URL_RUNTIME);
    const web = start("node_modules/next/dist/bin/next", ["start", "--hostname", "127.0.0.1", "--port", "3100"], testEnv);
    try {
      await waitForApp(web.child);
      exitCodes.push(await start("node_modules/vitest/vitest.mjs", [
        "run", "--config", `${configuration}/vitest.config.ts`,
      ], { ...testEnv, ADMISSIONS_TEST_MAINTENANCE_URL: `postgresql://postgres:${password}@127.0.0.1:${adminPort}/postgres` }).completed);
    } finally {
      web.child.kill();
      await web.completed;
    }
  }
  if (mode !== "api") {
    storage.reset();
    emailAuth.reset();
    await seedAdmissions(db, states);
    if (suite === "classes-calendar-staff") await seedCatalog(db, states);
    exitCodes.push(await start("node_modules/@playwright/test/cli.js", [
      "test", "--config", `${configuration}/playwright.config.ts`,
    ], testEnv).completed);
  }
  process.exitCode = exitCodes.some(Boolean) ? 1 : 0;
} finally {
  try {
    if (auth.listening) await new Promise((resolveClose) => auth.close(resolveClose));
    if (connected) await db.end();
    if (clusterStarted) await cluster.stop();
  } finally {
    const target = resolve(temporary);
    if (target.startsWith(prefix) && target.length > prefix.length) await rm(target, { recursive: true, force: true });
  }
}
