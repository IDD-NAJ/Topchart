import pg from "pg";
import { readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
const connectionString = process.env.DATABASE_URL || process.env.NEON_DATABASE_URL || process.env.NETLIFY_DATABASE_URL;
if (!connectionString) throw new Error("Configure a nonproduction DATABASE_URL before applying migrations");
const client = new pg.Client({ connectionString });
await client.connect();
try {
  await client.query("BEGIN");
  await client.query("SELECT pg_advisory_xact_lock(hashtext('topchart:migrations'))");
  await client.query("CREATE TABLE IF NOT EXISTS platform_migrations(name TEXT PRIMARY KEY,sha256 TEXT NOT NULL,applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW())");
  for (const name of ["999_password_reset_tokens.sql", "1000_trust_and_operations.sql"]) {
    const source = await readFile(new URL("../migrations/" + name, import.meta.url), "utf8");
    const hash = createHash("sha256").update(source).digest("hex");
    const existing = await client.query("SELECT sha256 FROM platform_migrations WHERE name=$1", [name]);
    if (existing.rows.length) {
      if (existing.rows[0].sha256 !== hash) throw new Error("Previously applied migration changed: " + name);
      continue;
    }
    await client.query(source);
    await client.query("INSERT INTO platform_migrations(name,sha256) VALUES($1,$2)", [name,hash]);
    process.stdout.write("Applied " + name + "\n");
  }
  await client.query("COMMIT");
} catch (failure) { await client.query("ROLLBACK"); throw failure; }
finally { await client.end(); }
