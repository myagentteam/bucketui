import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { email, password } = body;

    // TODO: Validate credentials against NestJS backend
    // const response = await fetch(`${process.env.NESTJS_API_URL}/auth/login`, {
    //   method: "POST",
    //   headers: { "Content-Type": "application/json" },
    //   body: JSON.stringify({ email, password }),
    // });

    // For demo purposes, simulate successful authentication
    const isAdmin = email.includes("admin");
    const role = isAdmin ? "admin" : "tenant";
    const mockToken = "mock-jwt-token-" + Date.now();

    // Create the response
    const response = NextResponse.json({
      success: true,
      user: {
        id: "1",
        email,
        name: isAdmin ? "Admin User" : "Tenant User",
        role,
      },
    });

    // Set httpOnly cookies for security
    // These cookies will be automatically sent with each request
    response.cookies.set("auth-token", mockToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 60 * 60 * 24, // 24 hours
    });

    response.cookies.set("user-role", role, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 60 * 60 * 24,
    });

    return response;
  } catch (error) {
    return NextResponse.json(
      { success: false, message: "Authentication failed" },
      { status: 401 }
    );
  }
}
