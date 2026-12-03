import { neon } from '@neondatabase/serverless';

if (!process.env.DATABASE_URL) throw new Error("Set DATABASE_URL before running this script");
const sql = neon(process.env.DATABASE_URL);

async function checkTables() {
  const result = await sql`SELECT table_name FROM information_schema.tables WHERE table_schema = 'public'`;
  console.log(result.map(r => r.table_name));
}

checkTables().catch(console.error);
