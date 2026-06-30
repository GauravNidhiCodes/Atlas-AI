import { NextRequest } from "next/server";
import { authService } from "@/services/auth.service";
import { requireUser, getClientMeta, rateLimit } from "@/lib/api/request";
import { parseBody } from "@/lib/api/validation";
import { handleApiError } from "@/lib/api/response";
import { ValidationError } from "@/lib/errors";
import { loginSchema, registerSchema } from "@/validators/auth.validator";
import { cookies } from "next/headers";
import { SESSION_COOKIE } from "@/lib/auth/session";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const action = body.action as string;
    const meta = getClientMeta(request);

    if (action === "register") {
      rateLimit(`register:${meta.ipAddress ?? "unknown"}`, 5, 60_000);
      const input = parseBody(registerSchema, body);
      return await authService.register(input, meta);
    }

    if (action === "login") {
      rateLimit(`login:${meta.ipAddress ?? "unknown"}`, 10, 60_000);
      const input = parseBody(loginSchema, body);
      return await authService.login(input, meta);
    }

    return handleApiError(new ValidationError("Invalid action"), "auth.POST");
  } catch (error) {
    return handleApiError(error, "auth.POST");
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const user = await requireUser();
    const cookieStore = await cookies();
    const token = cookieStore.get(SESSION_COOKIE)?.value;
    const meta = getClientMeta(request);
    return await authService.logout(user.id, token, meta);
  } catch (error) {
    return handleApiError(error, "auth.DELETE");
  }
}

export async function GET() {
  try {
    const user = await requireUser();
    const { apiSuccess } = await import("@/lib/api/response");
    return apiSuccess({ user });
  } catch (error) {
    return handleApiError(error, "auth.GET");
  }
}
