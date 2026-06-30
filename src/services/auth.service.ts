import { hashPassword, verifyPassword } from "@/lib/auth/session";
import { attachSessionCookie, clearSessionCookie, ensureDevBootstrap } from "@/lib/auth/bootstrap";
import { ConflictError, UnauthorizedError } from "@/lib/errors";
import { logActivity, ActivityActions } from "@/lib/logging/activity";
import { userRepository } from "@/repositories/user.repository";
import { sessionRepository } from "@/repositories/session.repository";
import { NextResponse } from "next/server";
import { nanoid } from "nanoid";
import type { LoginInput, RegisterInput } from "@/validators/auth.validator";

const SESSION_DURATION_MS = 30 * 24 * 60 * 60 * 1000;

interface AuthMeta {
  ipAddress?: string;
  userAgent?: string;
}

async function createSessionForUser(userId: string): Promise<string> {
  const token = nanoid(32);
  const expiresAt = new Date(Date.now() + SESSION_DURATION_MS);
  await sessionRepository.create({ token, userId, expiresAt });
  return token;
}

function authResponse(user: { id: string; name: string; email: string }, token: string) {
  const response = NextResponse.json({
    success: true,
    data: { user: { id: user.id, name: user.name, email: user.email } },
  });
  return attachSessionCookie(response, token);
}

export const authService = {
  async register(input: RegisterInput, meta: AuthMeta) {
    await ensureDevBootstrap();

    const email = input.email.toLowerCase();
    const existing = await userRepository.findByEmail(email);
    if (existing) {
      throw new ConflictError("An account with this email already exists");
    }

    const passwordHash = await hashPassword(input.password);
    const user = await userRepository.create({
      email,
      name: input.name,
      passwordHash,
    });

    const token = await createSessionForUser(user.id);

    await logActivity({
      userId: user.id,
      action: ActivityActions.USER_REGISTERED,
      resource: "user",
      resourceId: user.id,
      ...meta,
    });

    return authResponse(user, token);
  },

  async login(input: LoginInput, meta: AuthMeta) {
    await ensureDevBootstrap();

    const email = input.email.toLowerCase();
    const user = await userRepository.findByEmail(email);

    if (!user) {
      throw new UnauthorizedError("Invalid email or password");
    }

    const valid = await verifyPassword(input.password, user.passwordHash);
    if (!valid) {
      throw new UnauthorizedError("Invalid email or password");
    }

    const token = await createSessionForUser(user.id);

    await logActivity({
      userId: user.id,
      action: ActivityActions.USER_LOGIN,
      resource: "user",
      resourceId: user.id,
      ...meta,
    });

    return authResponse(user, token);
  },

  async logout(userId: string, token: string | undefined, meta: AuthMeta) {
    if (token) {
      await sessionRepository.deleteByToken(token);
    }

    await logActivity({
      userId,
      action: ActivityActions.USER_LOGOUT,
      resource: "user",
      resourceId: userId,
      ...meta,
    });

    const response = NextResponse.json({ success: true, data: { loggedOut: true } });
    return clearSessionCookie(response);
  },
};
