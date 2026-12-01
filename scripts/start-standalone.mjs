import nextEnv from "@next/env";
import { dirname, isAbsolute, resolve } from "node:path";
import { pathToFileURL, fileURLToPath } from "node:url";

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
process.env.NODE_ENV = "production";
nextEnv.loadEnvConfig(projectRoot);

// Next's standalone server changes its working directory into .next/standalone.
// Resolve the local SQLite URL from prisma/schema.prisma before that happens,
// so the same database is used by development and the built server. Hosted
// PostgreSQL URLs and absolute SQLite paths are already location-independent.
const databaseUrl = process.env.DATABASE_URL;
const fileUrl = databaseUrl?.match(/^file:([^?#]+)([?#].*)?$/);
if (fileUrl && !isAbsolute(fileUrl[1])) {
  const databasePath = resolve(projectRoot, "prisma", fileUrl[1]);
  process.env.DATABASE_URL = `file:${databasePath}${fileUrl[2] ?? ""}`;
}

const serverPath = resolve(projectRoot, ".next/standalone/server.js");
await import(pathToFileURL(serverPath).href);
