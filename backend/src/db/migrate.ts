import { pool } from './pool';

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  email VARCHAR(255) UNIQUE NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  role VARCHAR(32) NOT NULL CHECK (role IN ('business', 'creator', 'admin')),
  name VARCHAR(255) NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS venues (
  id SERIAL PRIMARY KEY,
  business_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name VARCHAR(255) NOT NULL,
  address TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS campaigns (
  id SERIAL PRIMARY KEY,
  business_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  venue_id INTEGER REFERENCES venues(id) ON DELETE SET NULL,
  name VARCHAR(255) NOT NULL,
  description TEXT,
  reward_description TEXT,
  starts_at TIMESTAMPTZ DEFAULT NOW(),
  ends_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS creators (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  handle VARCHAR(255) NOT NULL,
  platform VARCHAR(64) NOT NULL,
  follower_count INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(handle, platform)
);

CREATE TABLE IF NOT EXISTS campaign_creators (
  id SERIAL PRIMARY KEY,
  campaign_id INTEGER NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
  creator_id INTEGER NOT NULL REFERENCES creators(id) ON DELETE CASCADE,
  qr_code_id VARCHAR(64) NOT NULL UNIQUE,
  joined_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(campaign_id, creator_id)
);

CREATE TABLE IF NOT EXISTS redemptions (
  id SERIAL PRIMARY KEY,
  campaign_creator_id INTEGER NOT NULL REFERENCES campaign_creators(id) ON DELETE CASCADE,
  customer_fingerprint VARCHAR(128),
  nonce VARCHAR(64) NOT NULL UNIQUE,
  redeemed_at TIMESTAMPTZ DEFAULT NOW(),
  venue_id INTEGER REFERENCES venues(id) ON DELETE SET NULL,
  is_repeat_visit BOOLEAN DEFAULT FALSE
);

CREATE INDEX IF NOT EXISTS idx_redemptions_cc ON redemptions(campaign_creator_id);
CREATE INDEX IF NOT EXISTS idx_redemptions_time ON redemptions(redeemed_at DESC);
CREATE INDEX IF NOT EXISTS idx_redemptions_fingerprint ON redemptions(customer_fingerprint);
CREATE INDEX IF NOT EXISTS idx_campaign_creators_qr ON campaign_creators(qr_code_id);

CREATE TABLE IF NOT EXISTS scan_events (
  id SERIAL PRIMARY KEY,
  qr_code_id VARCHAR(64) NOT NULL,
  scanned_at TIMESTAMPTZ DEFAULT NOW(),
  outcome VARCHAR(32) NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_scan_events_qr ON scan_events(qr_code_id);
`;

async function migrate() {
  console.log('Running migrations...');
  await pool.query(SCHEMA);
  console.log('Migrations complete.');
  await pool.end();
}

migrate().catch((err) => {
  console.error('Migration failed:', err);
  process.exit(1);
});
