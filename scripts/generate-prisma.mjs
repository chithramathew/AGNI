import { execFileSync } from "node:child_process";

const isPostgres = (process.env.DATABASE_URL ?? "").startsWith("postgres") || Boolean(process.env.FIREBASE_APP_HOSTING);
const args = ["generate"];
if (isPostgres) args.push("--schema=prisma/postgres/schema.prisma");
execFileSync("prisma", args, { stdio: "inherit" });
