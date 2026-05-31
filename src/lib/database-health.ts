import { Prisma } from "@prisma/client";

export function isDatabaseConnectionError(error: unknown) {
  return (
    error instanceof Prisma.PrismaClientInitializationError ||
    (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P1001") ||
    (error instanceof Error && error.message.includes("Can't reach database server"))
  );
}

export function databaseSetupMessage() {
  return "PostgreSQL is not running at localhost:5432. Start PostgreSQL, set DATABASE_URL, then run prisma migrations before generating news.";
}
