import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { pool } from './pool';

async function seed() {
  console.log('Seeding database...');

  await pool.query('TRUNCATE users, venues, campaigns, creators, campaign_creators, redemptions, scan_events RESTART IDENTITY CASCADE');

  const hash = await bcrypt.hash('password123', 10);

  // Businesses
  const biz = await pool.query(
    `INSERT INTO users (email, password_hash, role, name) VALUES
      ('owner@brewhouse.com', $1, 'business', 'Brewhouse Coffee'),
      ('admin@tacolibre.com', $1, 'business', 'Taco Libre')
     RETURNING id, name`,
    [hash]
  );

  const brewhouseId = biz.rows[0].id;
  const tacoId = biz.rows[1].id;

  // Venues
  const venues = await pool.query(
    `INSERT INTO venues (business_id, name, address) VALUES
      ($1, 'Brewhouse Downtown', '123 Main St, Madison, WI'),
      ($1, 'Brewhouse East Side', '456 Willy St, Madison, WI'),
      ($2, 'Taco Libre State St', '789 State St, Madison, WI')
     RETURNING id, business_id`,
    [brewhouseId, tacoId]
  );

  // Creators (each has a user account)
  const creatorNames = [
    { email: 'sam@example.com', name: 'Sam Rivera', handle: 'samrivera', followers: 45000 },
    { email: 'maya@example.com', name: 'Maya Chen', handle: 'mayachen', followers: 120000 },
    { email: 'jordan@example.com', name: 'Jordan Kim', handle: 'jordankim', followers: 28000 },
    { email: 'priya@example.com', name: 'Priya Singh', handle: 'priyasingh', followers: 89000 },
    { email: 'alex@example.com', name: 'Alex Martinez', handle: 'alexmtz', followers: 15000 },
  ];

  const creatorIds: number[] = [];
  for (const c of creatorNames) {
    const u = await pool.query(
      `INSERT INTO users (email, password_hash, role, name) VALUES ($1, $2, 'creator', $3) RETURNING id`,
      [c.email, hash, c.name]
    );
    const cr = await pool.query(
      `INSERT INTO creators (user_id, handle, platform, follower_count) VALUES ($1, $2, 'instagram', $3) RETURNING id`,
      [u.rows[0].id, c.handle, c.followers]
    );
    creatorIds.push(cr.rows[0].id);
  }

  // Campaigns
  const campaigns = await pool.query(
    `INSERT INTO campaigns (business_id, venue_id, name, description, reward_description, ends_at) VALUES
      ($1, $2, 'Spring Latte Launch', 'Promote our new oat-milk lavender latte', 'Free drink for customer', NOW() + INTERVAL '30 days'),
      ($1, $3, 'Weekend Brunch Push', 'Drive brunch traffic on weekends', '20% off brunch', NOW() + INTERVAL '14 days'),
      ($4, $5, 'Taco Tuesday Relaunch', 'Revive Taco Tuesday traffic', 'Free taco with entree', NOW() + INTERVAL '45 days')
     RETURNING id`,
    [brewhouseId, venues.rows[0].id, venues.rows[1].id, tacoId, venues.rows[2].id]
  );

  // Enroll creators in campaigns with unique QR code IDs
  const campaignCreatorIds: { id: number; qr: string }[] = [];
  for (const campaign of campaigns.rows) {
    for (const creatorId of creatorIds.slice(0, 3 + Math.floor(Math.random() * 3))) {
      const qrId = crypto.randomBytes(16).toString('hex');
      const cc = await pool.query(
        `INSERT INTO campaign_creators (campaign_id, creator_id, qr_code_id) VALUES ($1, $2, $3) RETURNING id`,
        [campaign.id, creatorId, qrId]
      );
      campaignCreatorIds.push({ id: cc.rows[0].id, qr: qrId });
    }
  }

  // Simulate redemptions with realistic distribution
  console.log('Simulating redemption events...');
  for (const cc of campaignCreatorIds) {
    const numRedemptions = Math.floor(Math.random() * 12) + 1;
    for (let i = 0; i < numRedemptions; i++) {
      const fingerprint = crypto.randomBytes(8).toString('hex');
      const nonce = crypto.randomBytes(16).toString('hex');
      const daysAgo = Math.floor(Math.random() * 14);
      const isRepeat = Math.random() < 0.2;
      await pool.query(
        `INSERT INTO redemptions (campaign_creator_id, customer_fingerprint, nonce, redeemed_at, is_repeat_visit)
         VALUES ($1, $2, $3, NOW() - ($4 || ' days')::INTERVAL, $5)`,
        [cc.id, fingerprint, nonce, daysAgo, isRepeat]
      );
    }
    // Scan events (some scans don't convert)
    const numScans = numRedemptions + Math.floor(Math.random() * 8);
    for (let i = 0; i < numScans; i++) {
      const outcome = i < numRedemptions ? 'redeemed' : 'abandoned';
      await pool.query(
        `INSERT INTO scan_events (qr_code_id, outcome) VALUES ($1, $2)`,
        [cc.qr, outcome]
      );
    }
  }

  console.log('Seed complete.');
  console.log('Login as business: owner@brewhouse.com / password123');
  console.log('Login as creator:  sam@example.com / password123');
  await pool.end();
}

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
