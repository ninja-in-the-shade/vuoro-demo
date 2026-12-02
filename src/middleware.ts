import { auth } from "@/auth";
import { NextResponse } from "next/server";

export default auth((req) => {
  const { pathname } = req.nextUrl;
  const session = req.auth;

  if (pathname.startsWith("/demo/viesti") || pathname === "/demo/nollaa") {
    return NextResponse.next();
  }

  if (pathname === "/login") {
    if (session) {
      return NextResponse.redirect(
        new URL(session.user.role === "PLANNER" ? "/planner" : "/cleaner", req.url)
      );
    }
    return NextResponse.next();
  }

  if (!session) {
    return NextResponse.redirect(new URL("/login", req.url));
  }

  if (pathname.startsWith("/planner") && session.user.role !== "PLANNER") {
    return NextResponse.redirect(new URL("/cleaner", req.url));
  }

  if (pathname.startsWith("/cleaner") && session.user.role !== "CLEANER") {
    return NextResponse.redirect(new URL("/planner", req.url));
  }

  return NextResponse.next();
});

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico).*)"],
};