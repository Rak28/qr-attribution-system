import { Router } from 'express';
import { z } from 'zod';
import crypto from 'crypto';
import { query } from '../db/pool';
import { requireAuth, requireRole } from '../middleware/auth';
import { signQr } from '../qr/sign';

const router = Router();

router.get('/', requireAuth, async (req, res) => {
  if (req.user!.role === 'business') {
    const { rows } = await query(
      `SELECT c.*, v.name as venue_name,
        (SELECT COUNT(*) FROM campaign_creators cc WHERE cc.campaign_id = c.id) as creator_count,
        (SELECT COUNT(*) FROM redemptions r
           JOIN campaign_creators cc ON cc.id = r.campaign_creator_id
           WHERE cc.campaign_id = c.id) as redemption_count
       FROM campaigns c
       LEFT JOIN venues v ON v.id = c.venue_id
       WHERE c.business_id = $1
       ORDER BY c.created_at DESC`,
      [req.user!.id]
    );
    return res.json(rows);
  }
  // Creator: campaigns they are enrolled in
  const { rows } = await query(
    `SELECT c.*, v.name as venue_name, cc.qr_code_id,
       (SELECT COUNT(*) FROM redemptions r WHERE r.campaign_creator_id = cc.id) as my_redemptions
     FROM campaigns c
     JOIN campaign_creators cc ON cc.campaign_id = c.id
     JOIN creators cr ON cr.id = cc.creator_id
     LEFT JOIN venues v ON v.id = c.venue_id
     WHERE cr.user_id = $1
     ORDER BY c.created_at DESC`,
    [req.user!.id]
  );
  res.json(rows);
});

const CreateCampaignSchema = z.object({
  name: z.string().min(1),
  description: z.string().optional(),
  reward_description: z.string().optional(),
  venue_id: z.number().int().optional(),
  ends_at: z.string().optional(),
});

router.post('/', requireAuth, requireRole('business'), async (req, res) => {
  const parsed = CreateCampaignSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'invalid body' });

  const { rows } = await query(
    `INSERT INTO campaigns (business_id, venue_id, name, description, reward_description, ends_at)
     VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
    [
      req.user!.id,
      parsed.data.venue_id ?? null,
      parsed.data.name,
      parsed.data.description ?? null,
      parsed.data.reward_description ?? null,
      parsed.data.ends_at ?? null,
    ]
  );
  res.status(201).json(rows[0]);
});

router.get('/:id', requireAuth, async (req, res) => {
  const id = parseInt(req.params.id, 10);
  const { rows } = await query(
    `SELECT c.*, v.name as venue_name FROM campaigns c
     LEFT JOIN venues v ON v.id = c.venue_id
     WHERE c.id = $1`,
    [id]
  );
  if (rows.length === 0) return res.status(404).json({ error: 'not found' });
  res.json(rows[0]);
});

router.post('/:id/enroll', requireAuth, requireRole('business'), async (req, res) => {
  const campaignId = parseInt(req.params.id, 10);
  const { creator_id } = req.body;
  if (!creator_id) return res.status(400).json({ error: 'creator_id required' });

  const qrCodeId = crypto.randomBytes(16).toString('hex');
  try {
    const { rows } = await query(
      `INSERT INTO campaign_creators (campaign_id, creator_id, qr_code_id)
       VALUES ($1, $2, $3) RETURNING *`,
      [campaignId, creator_id, qrCodeId]
    );
    const token = signQr(qrCodeId);
    res.status(201).json({ ...rows[0], signed_token: token });
  } catch (err: any) {
    if (err.code === '23505') return res.status(409).json({ error: 'already enrolled' });
    throw err;
  }
});

// Get signed QR token for a creator's campaign (used by scanner app display)
router.get('/:id/my-qr', requireAuth, requireRole('creator'), async (req, res) => {
  const campaignId = parseInt(req.params.id, 10);
  const { rows } = await query<{ qr_code_id: string }>(
    `SELECT cc.qr_code_id FROM campaign_creators cc
     JOIN creators cr ON cr.id = cc.creator_id
     WHERE cc.campaign_id = $1 AND cr.user_id = $2`,
    [campaignId, req.user!.id]
  );
  if (rows.length === 0) return res.status(404).json({ error: 'not enrolled' });
  const token = signQr(rows[0].qr_code_id);
  res.json({ qr_code_id: rows[0].qr_code_id, signed_token: token });
});

export default router;
