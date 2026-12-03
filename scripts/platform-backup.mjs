import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, randomUUID } from "node:crypto";
import { mkdtemp, readFile, writeFile, rm, chmod } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawn } from "node:child_process";
import pg from "pg";
import { createClient } from "@supabase/supabase-js";

const required = ["DATABASE_URL","BACKUP_RESTORE_DATABASE_URL","PLATFORM_INTERNAL_APP_URL","CRON_SECRET","BACKUP_ATTESTATION_SECRET","PLATFORM_ENCRYPTION_KEY","SUPABASE_URL","SUPABASE_SERVICE_ROLE_KEY","SUPABASE_BUCKET_BACKUPS"];
for (const name of required) if (!process.env[name]) throw new Error(`Configure ${name} before running the backup worker`);
if (!/^[a-f0-9]{64}$/i.test(process.env.PLATFORM_ENCRYPTION_KEY)) throw new Error("PLATFORM_ENCRYPTION_KEY must be a 32-byte hexadecimal key");
const key = Buffer.from(process.env.PLATFORM_ENCRYPTION_KEY, "hex");
const base = process.env.PLATFORM_INTERNAL_APP_URL.replace(/\/$/, "");
const response = await fetch(base + "/api/platform/backup", { headers: { authorization: `Bearer ${process.env.CRON_SECRET}` }, redirect: "error" });
if (!response.ok) throw new Error("Could not claim a backup job");
const { job } = await response.json();
if (!job) { process.stdout.write("No pending backup jobs\n"); process.exit(0); }
const directory = await mkdtemp(join(tmpdir(), "topchart-backup-"));
await chmod(directory, 0o700);
const temporaryDatabase = "topchart_restore_" + randomUUID().replace(/-/g, "");
const admin = new pg.Client({ connectionString: process.env.BACKUP_RESTORE_DATABASE_URL });
let created = false, proof;
function connectionEnvironment(connection, database) {
  const url = new URL(connection);
  return { ...process.env, PGHOST: url.hostname, PGPORT: url.port || "5432", PGUSER: decodeURIComponent(url.username), PGPASSWORD: decodeURIComponent(url.password), PGDATABASE: database || decodeURIComponent(url.pathname.slice(1)), PGSSLMODE: url.searchParams.get("sslmode") || "require" };
}
async function run(binary, args, environment) {
  await new Promise((resolve, reject) => {
    const child = spawn(binary, args, { env: environment, stdio: ["ignore", "ignore", "ignore"] });
    const timeout = setTimeout(() => { child.kill("SIGTERM"); reject(new Error(`${binary} timed out`)); }, 15 * 60000);
    child.on("error", () => { clearTimeout(timeout); reject(new Error(`${binary} is unavailable`)); });
    child.on("exit", code => { clearTimeout(timeout); code === 0 ? resolve() : reject(new Error(`${binary} failed`)); });
  });
}
try {
  const dump = join(directory, "database.dump");
  await run("pg_dump", ["--format=custom", "--no-owner", "--no-acl", "--file", dump], connectionEnvironment(process.env.DATABASE_URL));
  await chmod(dump, 0o600);
  const plain = await readFile(dump), nonce = randomBytes(12), cipher = createCipheriv("aes-256-gcm", key, nonce);
  const encrypted = Buffer.concat([nonce, cipher.update(plain), cipher.final(), cipher.getAuthTag()]);
  const hash = createHash("sha256").update(encrypted).digest("hex"), path = `backups/${job.id}/${hash}.aesgcm`;
  const storage = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
  const bucket = process.env.SUPABASE_BUCKET_BACKUPS;
  const info = await storage.storage.getBucket(bucket);
  if (info.error || info.data.public) throw new Error("Backup storage must be private");
  const uploaded = await storage.storage.from(bucket).upload(path, encrypted, { contentType: "application/octet-stream", upsert: false });
  if (uploaded.error) throw new Error("Backup upload failed");
  const downloaded = await storage.storage.from(bucket).download(path);
  if (downloaded.error) throw new Error("Backup download verification failed");
  const saved = Buffer.from(await downloaded.data.arrayBuffer());
  if (createHash("sha256").update(saved).digest("hex") !== hash) throw new Error("Backup artifact integrity check failed");
  const decipher = createDecipheriv("aes-256-gcm", key, saved.subarray(0, 12));
  decipher.setAuthTag(saved.subarray(saved.length - 16));
  const restoredDump = join(directory, "restore.dump");
  await writeFile(restoredDump, Buffer.concat([decipher.update(saved.subarray(12, -16)), decipher.final()]), { mode: 0o600 });
  await admin.connect();
  await admin.query(`CREATE DATABASE "${temporaryDatabase}" TEMPLATE template0`);
  created = true;
  await run("pg_restore", ["--no-owner", "--no-acl", "--exit-on-error", "--single-transaction", restoredDump], connectionEnvironment(process.env.BACKUP_RESTORE_DATABASE_URL, temporaryDatabase));
  const targetUrl = new URL(process.env.BACKUP_RESTORE_DATABASE_URL); targetUrl.pathname = "/" + temporaryDatabase;
  const restored = new pg.Client({ connectionString: targetUrl.toString() });
  await restored.connect();
  try {
    const count = await restored.query("SELECT COUNT(*)::int AS count FROM information_schema.tables WHERE table_schema = 'public'");
    const audit = await restored.query("SELECT canonical_payload,previous_hash,entry_hash FROM platform_audit ORDER BY sequence");
    let previous = "GENESIS";
    for (const row of audit.rows) {
      if (row.previous_hash !== previous || createHash("sha256").update(previous + ":" + row.canonical_payload).digest("hex") !== row.entry_hash) throw new Error("Restored audit chain failed validation");
      previous = row.entry_hash;
    }
    proof = { id: job.id, status: "verified", artifactHash: hash, storagePath: path, restoredTables: count.rows[0].count, auditVerified: true };
  } finally { await restored.end(); }
} catch { proof = { id: job.id, status: "failed" }; }
finally {
  if (created) await admin.query(`DROP DATABASE "${temporaryDatabase}" WITH (FORCE)`).catch(() => {});
  await admin.end().catch(() => {});
  await rm(directory, { recursive: true, force: true });
}
const body = JSON.stringify(proof), timestamp = String(Date.now());
const result = await fetch(base + "/api/platform/backup", { method: "POST", redirect: "error", headers: { "content-type": "application/json", "x-backup-timestamp": timestamp, "x-backup-signature": createHmac("sha256", process.env.BACKUP_ATTESTATION_SECRET).update(timestamp + ":" + body).digest("hex") }, body });
if (!result.ok) throw new Error("Could not record backup verification evidence");
process.stdout.write(`Backup ${job.id}: ${proof.status}\n`);
if (proof.status !== "verified") process.exitCode = 1;
