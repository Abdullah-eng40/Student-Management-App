import { randomBytes } from "node:crypto";

// A local-only model of the provider's verified invitation and recovery OTP contracts.
export function authEmailFixture(authKey, serviceKey) {
  const inviteId = "80000000-0000-4000-8000-000000000005";
  const recoveryId = "80000000-0000-4000-8000-000000000010";
  let invited, recovered, recoveryCode, tokens;
  function reset() {
    invited = null;
    recovered = "synthetic-old-password";
    recoveryCode = false;
    tokens = new Map();
  }
  reset();
  const reply = (response, status, value) => response.writeHead(status, { "Content-Type": "application/json" }).end(JSON.stringify(value));
  const identity = (id, email, confirmed) => ({ id, email, is_anonymous: false, email_confirmed_at: confirmed ? "2026-12-01T00:00:00Z" : null });
  async function read(request) {
    let size = 0; const chunks = [];
    for await (const chunk of request) {
      size += chunk.length;
      if (size > 8192) throw Error("oversized synthetic provider request");
      chunks.push(chunk);
    }
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  }
  return { reset, async handle(request, response) {
    const path = new URL(request.url, "http://127.0.0.1").pathname;
    if (path === "/auth/v1/admin/users/" + inviteId) {
      if (request.headers.apikey !== serviceKey || request.headers.authorization !== "Bearer " + serviceKey) { reply(response,403,{}); return true; }
      if (invited) reply(response,200,identity(inviteId,"invited@example.test",Boolean(invited.password)));
      else reply(response,404,{});
      return true;
    }
    if (path === "/auth/v1/invite" && request.method === "POST") {
      if (request.headers.apikey !== serviceKey || request.headers.authorization !== "Bearer " + serviceKey) { reply(response,403,{}); return true; }
      const body = await read(request);
      if (body.email !== "invited@example.test" || invited) reply(response,422,{});
      else { invited = { password: null, code: true }; reply(response,200,identity(inviteId,body.email,false)); }
      return true;
    }
    if (path === "/auth/v1/recover" && request.method === "POST") {
      if (request.headers.apikey !== authKey) { reply(response,403,{}); return true; }
      const body = await read(request);
      if (body.email === "recovery@example.test") recoveryCode = true;
      reply(response,200,{}); return true;
    }
    if (path === "/auth/v1/verify" && request.method === "POST") {
      if (request.headers.apikey !== authKey) { reply(response,403,{}); return true; }
      const body = await read(request);
      let user;
      if (body.type === "invite" && body.email === "invited@example.test" && body.token === "123456" && invited?.code) {
        invited.code = false; user = identity(inviteId,body.email,true);
      } else if (body.type === "recovery" && body.email === "recovery@example.test" && body.token === "987654" && recoveryCode) {
        recoveryCode = false; user = identity(recoveryId,body.email,true);
      }
      if (!user) { reply(response,400,{}); return true; }
      const token = randomBytes(32).toString("hex");
      tokens.set(token,user);
      reply(response,200,{ access_token:token,user }); return true;
    }
    if (path === "/auth/v1/user" && request.method === "PUT") {
      const token = request.headers.authorization?.replace(/^Bearer /,"");
      const user = tokens.get(token);
      if (request.headers.apikey !== authKey || !user) { reply(response,403,{}); return true; }
      tokens.delete(token);
      const body = await read(request);
      if (user.id === inviteId) invited.password = body.password;
      else recovered = body.password;
      reply(response,200,user); return true;
    }
    return false;
  }, login(email,password) {
    if (email === "invited@example.test" && invited?.password === password) return inviteId;
    if (email === "recovery@example.test" && recovered === password) return recoveryId;
    return null;
  }};
}
