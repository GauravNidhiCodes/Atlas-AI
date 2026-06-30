import { Prisma } from "@prisma/client";

export function getAuthErrorMessage(error: unknown): string {
  if (error instanceof Prisma.PrismaClientInitializationError) {
    return "Database connection failed. Run `npm run db:setup` and ensure the database is available.";
  }

  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === "P2021" || error.code === "P2022") {
      return "Database schema is out of date. Run `npm run db:setup` to apply migrations.";
    }
    if (error.code === "P2002") {
      return "An account with this email already exists";
    }
  }

  if (error instanceof SyntaxError) {
    return "Invalid request body";
  }

  if (error instanceof Error) {
    if (error.message.includes("Can't reach database server")) {
      return "Database connection failed. Run `npm run db:setup` and ensure the database is available.";
    }
  }

  return "Authentication failed due to a server error. Check server logs for details.";
}

export function logAuthError(context: string, error: unknown): void {
  console.error(`[auth:${context}]`, error);
  if (error instanceof Error && error.stack) {
    console.error(error.stack);
  }
}
