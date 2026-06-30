import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { hashPassword } from "@/lib/auth/session";

export const DEMO_USER = {
  email: "admin@atlas.dev",
  password: "Atlas@123",
  name: "Admin",
} as const;

let bootstrapPromise: Promise<void> | null = null;

export async function ensureDevBootstrap(): Promise<void> {
  if (process.env.NODE_ENV !== "development") return;

  if (!bootstrapPromise) {
    bootstrapPromise = runBootstrap();
  }

  await bootstrapPromise;
}

async function runBootstrap(): Promise<void> {
  try {
    const userCount = await prisma.user.count();
    if (userCount > 0) return;

    const passwordHash = await hashPassword(DEMO_USER.password);
    await prisma.user.create({
      data: {
        email: DEMO_USER.email,
        name: DEMO_USER.name,
        passwordHash,
      },
    });

    console.info(
      `[auth:bootstrap] Created demo account (${DEMO_USER.email} / ${DEMO_USER.password})`
    );
  } catch (error) {
    console.error("[auth:bootstrap] Failed to create demo account:", error);
    bootstrapPromise = null;
  }
}

export function attachSessionCookie(
  response: NextResponse,
  token: string
): NextResponse {
  const maxAge = 30 * 24 * 60 * 60; // 30 days in seconds

  response.cookies.set("atlas_session", token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge,
    path: "/",
  });

  return response;
}

export function clearSessionCookie(response: NextResponse): NextResponse {
  response.cookies.set("atlas_session", "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 0,
    path: "/",
  });

  return response;
}
