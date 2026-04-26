import { Router } from 'express';
import { z } from 'zod';
import { query } from '../db/pool';
import { requireAuth, requireRole } from '../middleware/auth';
import { verifyQr } from '../qr/sign';

const router = Router();

const RedeemSchema = z.object({
  token: z.string(),
  customer_fingerprint: z.string().optional(),
});

// Staff at a venue scans the creator's QR code at redemption time
router.post('/redeem', requireAuth, requireRole('business', 'admin'), async (req, res) => {
  const parsed = RedeemSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'invalid body' });

  const verification = verifyQr(parsed.data.token);
  if (!verification.ok || !verification.payload) {
    await query(
      `INSERT INTO scan_events (qr_code_id, outcome) VALUES ($1, $2)`,
      ['unknown', `rejected:${verification.error}`]
    );
    return res.status(400).json({ error: verification.error });
  }

  const { qr, nonce } = verification.payload;

  // Look up the campaign_creator
  const ccResult = await query<{
    id: number;
    campaign_id: number;
    creator_id: number;
    business_id: number;
    venue_id: number | null;
  }>(
    `SELECT cc.id, cc.campaign_id, cc.creator_id, c.business_id, c.venue_id
     FROM campaign_creators cc
     JOIN campaigns c ON c.id = cc.campaign_id
     WHERE cc.qr_code_id = $1`,
    [qr]
  );

  if (ccResult.rows.length === 0) {
    return res.status(404).json({ error: 'qr code not recognized' });
  }

  const cc = ccResult.rows[0];

  // Verify business owns this campaign
  if (cc.business_id !== req.user!.id) {
    return res.status(403).json({ error: 'this qr belongs to another business' });
  }

  // Replay protection: nonce must not have been used before
  const fingerprint = parsed.data.customer_fingerprint ?? null;

  // Check if this customer has redeemed this campaign before (repeat visit detection)
  let isRepeat = false;
  if (fingerprint) {
    const prior = await query(
      `SELECT 1 FROM redemptions r
       JOIN campaign_creators cc2 ON cc2.id = r.campaign_creator_id
       WHERE cc2.campaign_id = $1 AND r.customer_fingerprint = $2 LIMIT 1`,
      [cc.campaign_id, fingerprint]
    );
    isRepeat = prior.rowCount > 0;
  }

  try {
    const insert = await query(
      `INSERT INTO redemptions (campaign_creator_id, customer_fingerprint, nonce, venue_id, is_repeat_visit)
       VALUES ($1, $2, $3, $4, $5) RETURNING *`,
      [cc.id, fingerprint, nonce, cc.venue_id, isRepeat]
    );
    await query(
      `INSERT INTO scan_events (qr_code_id, outcome) VALUES ($1, 'redeemed')`,
      [qr]
    );
    res.status(201).json({ redemption: insert.rows[0], is_repeat_visit: isRepeat });
  } catch (err: any) {
    if (err.code === '23505') {
      // unique violation on nonce -> replay attempt
      await query(
        `INSERT INTO scan_events (qr_code_id, outcome) VALUES ($1, 'replay_blocked')`,
        [qr]
      );
      return res.status(409).json({ error: 'token already used (replay blocked)' });
    }
    throw err;
  }
});

// Log a scan that did not result in redemption (e.g. customer scanned creator post but didn't convert)
router.post('/scan', async (req, res) => {
  const token = req.body.token as string | undefined;
  if (!token) return res.status(400).json({ error: 'token required' });
  const verification = verifyQr(token);
  if (!verification.ok || !verification.payload) {
    return res.status(400).json({ error: verification.error });
  }
  await query(
    `INSERT INTO scan_events (qr_code_id, outcome) VALUES ($1, 'viewed')`,
    [verification.payload.qr]
  );
  res.status(201).json({ ok: true });
});

export default router;
