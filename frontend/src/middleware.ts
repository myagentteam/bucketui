import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

// Paths that don't require authentication
const publicPaths = ["/login", "/api/auth/login", "/api/auth/logout"];

// Role-based path prefixes
const adminPaths = ["/dashboard", "/systems", "/tenants", "/buckets", "/keys", "/browser", "/audit", "/settings"];
const tenantPaths = ["/files", "/usage"];

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const token = request.cookies.get("auth-token")?.value;

  // Allow public paths
  if (publicPaths.some((path) => pathname.startsWith(path))) {
    // If already logged in, redirect to appropriate dashboard
    if (token) {
      const userRole = request.cookies.get("user-role")?.value;
      if (userRole === "admin") {
        return NextResponse.redirect(new URL("/dashboard", request.url));
      }
      return NextResponse.redirect(new URL("/files", request.url));
    }
    return NextResponse.next();
  }

  // Check if user is authenticated
  if (!token) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("redirect", pathname);
    return NextResponse.redirect(loginUrl);
  }

  // Check role-based access
  const userRole = request.cookies.get("user-role")?.value;

  if (adminPaths.some((path) => pathname.startsWith(path))) {
    if (userRole !== "admin") {
      // Tenant trying to access admin paths - redirect to tenant dashboard
      return NextResponse.redirect(new URL("/files", request.url));
    }
  }

  if (tenantPaths.some((path) => pathname.startsWith(path))) {
    // Both admin and tenant can access tenant paths
    // But we might want to scope tenant data differently
    return NextResponse.next();
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    /*
     * Match all request paths except:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * - public folder
     */
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
