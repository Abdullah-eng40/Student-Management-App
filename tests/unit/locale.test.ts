import { describe, expect, it } from "vitest";
import { localeRedirectPath } from "@/lib/i18n/routing";

describe("locale routing", () => {
  it.each([["/", "/en"], ["/history", "/en/history"], ["/classes/section-a", "/en/classes/section-a"]])(
    "prefixes %s with the default locale",
    (path, expected) => expect(localeRedirectPath(path)).toBe(expected),
  );

  it.each([
    "/en", "/ur/classes", "/api/v1/health", "/_next/static/app.js", "/_next/image",
    "/manifest.webmanifest", "/sw.js", "/icons/icon-192.png", "/pdfjs/worker.mjs",
    "/.well-known/assetlinks.json", "/favicon.ico",
  ])("leaves %s alone", (path) => expect(localeRedirectPath(path)).toBeNull());
});
