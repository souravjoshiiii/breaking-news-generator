import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

const email = process.env.ADMIN_EMAIL;
const password = process.env.ADMIN_PASSWORD;

if (!email || !password || password.length < 8) {
  console.error("Set ADMIN_EMAIL and ADMIN_PASSWORD with a password of at least 8 characters.");
  process.exit(1);
}

const passwordHash = await bcrypt.hash(password, 12);

await prisma.user.upsert({
  where: { email },
  update: { passwordHash, role: "ADMIN" },
  create: {
    email,
    name: "SKS News 24x7 Admin",
    passwordHash,
    role: "ADMIN"
  }
});

await prisma.$disconnect();
console.log(`Admin user ready: ${email}`);
