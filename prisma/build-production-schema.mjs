// Generates prisma/schema.production.prisma from prisma/schema.prisma by
// swapping the datasource provider from sqlite to postgresql. Prisma's
// generated client bakes in provider-specific SQL dialect, so production
// (Postgres) needs its own `prisma generate` pass against a postgresql
// datasource — a DATABASE_URL swap alone isn't enough. This script keeps
// that a single generated artifact instead of a hand-maintained duplicate
// schema file that can drift from the real one.
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const dir = path.dirname(fileURLToPath(import.meta.url));
const source = readFileSync(path.join(dir, "schema.prisma"), "utf8");

const output = source.replace(
  /datasource db \{\s*provider = "sqlite"\s*\}/,
  'datasource db {\n  provider = "postgresql"\n}'
);

if (output === source) {
  throw new Error("Could not find the sqlite datasource block to replace — schema.prisma may have changed shape.");
}

writeFileSync(path.join(dir, "schema.production.prisma"), output);
console.log("Generated prisma/schema.production.prisma (postgresql datasource)");
