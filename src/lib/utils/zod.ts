import type { ZodError } from "zod";

export function firstZodError(error: ZodError): string {
  return error.issues[0]?.message ?? "Validation failed";
}
