import { NextResponse, type NextRequest } from "next/server";
import { localeRedirectPath } from "@/lib/i18n/routing";

export function proxy(request: NextRequest) {
  const pathname = localeRedirectPath(request.nextUrl.pathname);
  if (pathname === null) return NextResponse.next();

  const url = request.nextUrl.clone();
  url.pathname = pathname;
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ["/((?!api(?:/|$)|_next(?:/|$)|icons(?:/|$)|pdfjs(?:/|$)|\\.well-known(?:/|$)|.*\\.[^/]+$).*)"],
};
