// Disposable loopback substitute for the Storage API; no real project or user data.
const bucketLimits = new Map([["school-admissions-private", 5_242_880], ["school-notices-private", 12_582_912]]);
export function storageFixture(key) {
  const objects = new Map();
  return {
    reset() { objects.clear(); },
    async handle(request, response) {
      const url = new URL(request.url, "http://127.0.0.1");
      if (!url.pathname.startsWith("/storage/v1/")) return false;
      if (request.headers.apikey !== key) { response.writeHead(403).end(); return true; }
      const bucket = url.pathname.split("/")[4] === "authenticated" ? url.pathname.split("/")[5] : url.pathname.split("/")[4];
      const maxBytes = bucketLimits.get(bucket);
      if (!maxBytes) { response.writeHead(404).end(); return true; }
      try {
        if (request.method === "POST" && url.pathname.startsWith(`/storage/v1/object/${bucket}/`)) {
          const path = `${bucket}/${decodeURIComponent(url.pathname.slice(`/storage/v1/object/${bucket}/`.length))}`;
          if (objects.has(path)) { response.writeHead(400).end(); return true; }
          const chunks = []; let bytes = 0;
          for await (const chunk of request) {
            bytes += chunk.length;
            if (bytes > maxBytes) { response.writeHead(413).end(); return true; }
            chunks.push(chunk);
          }
          objects.set(path, { content: Buffer.concat(chunks), mime: request.headers["content-type"] });
          if (path.endsWith("/synthetic-lost-ack.png")) { response.writeHead(503).end(); return true; }
          response.writeHead(200, { "Content-Type": "application/json" }).end("{}");
          return true;
        }
        if (request.method === "DELETE" && url.pathname === `/storage/v1/object/${bucket}`) {
          const chunks = [];
          for await (const chunk of request) chunks.push(chunk);
          const command = JSON.parse(Buffer.concat(chunks).toString("utf8"));
          for (const path of command.prefixes) objects.delete(`${bucket}/${path}`);
          response.writeHead(200, { "Content-Type": "application/json" }).end("[]");
          return true;
        }
        const prefix = `/storage/v1/object/authenticated/${bucket}/`;
        if (["GET","HEAD"].includes(request.method) && url.pathname.startsWith(prefix)) {
          const object = objects.get(`${bucket}/${decodeURIComponent(url.pathname.slice(prefix.length))}`);
          if (!object) { response.writeHead(404).end(); return true; }
          const { content, mime } = object;
          const range = /^bytes=(\d+)-(\d+)$/.exec(request.headers.range ?? "");
          const start = range ? Number(range[1]) : 0;
          const end = range ? Number(range[2]) : content.length-1;
          const headers = { "Content-Length": end-start+1, "Content-Type": mime,
            ...(range ? { "Content-Range": `bytes ${start}-${end}/${content.length}` } : {}) };
          response.writeHead(range ? 206 : 200, headers).end(request.method === "HEAD" ? undefined : content.subarray(start,end+1));
          return true;
        }
        response.writeHead(404).end();
      } catch {
        response.writeHead(400).end();
      }
      return true;
    },
  };
}
