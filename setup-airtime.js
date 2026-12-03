import { neon } from '@neondatabase/serverless';

if (!process.env.DATABASE_URL) throw new Error("Set DATABASE_URL before running this script");
const sql = neon(process.env.DATABASE_URL);

async function setupAirtimePricing() {
  await sql`
    CREATE TABLE IF NOT EXISTS airtime_pricing (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      network VARCHAR(50) NOT NULL UNIQUE,
      discount_percent NUMERIC(5,2) DEFAULT 0,
      markup_percent NUMERIC(5,2) DEFAULT 0,
      is_active BOOLEAN DEFAULT true,
      min_amount NUMERIC(10,2) DEFAULT 1.00,
      max_amount NUMERIC(10,2) DEFAULT 1000.00,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
      updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    );
  `;
  console.log("airtime_pricing table created or already exists");

  // Insert default values for main networks
  const networks = ['MTN', 'Vodafone', 'AirtelTigo'];
  for (const net of networks) {
    await sql`
      INSERT INTO airtime_pricing (network, is_active)
      VALUES (${net}, true)
      ON CONFLICT (network) DO NOTHING;
    `;
  }
  console.log("Default network rows inserted");
}

setupAirtimePricing().catch(console.error);
