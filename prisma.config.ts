import "dotenv/config";
import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  datasource: {
    // Deliberately not using prisma/config's `env()` helper: it eagerly
    // throws if the variable is unset at config-load time, which breaks
    // `prisma generate` (invoked from postinstall) on hosts — like Vercel's
    // install phase — where DATABASE_URL isn't injected yet even though
    // generation itself never needs a live connection. Migrate/db-push
    // commands that do need a real URL still get one when it's actually set.
    url: process.env.DATABASE_URL ?? "postgresql://placeholder/placeholder",
  },
});
