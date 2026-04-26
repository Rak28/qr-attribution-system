import { Router } from 'express';
import { query } from '../db/pool';
import { requireAuth, requireRole } from '../middleware/auth';

const router = Router();

// Overview stats for a business
router.get('/overview', requireAuth, requireRole('business'), async (req, res) => {
  const businessId = req.user!.id;
  const { rows: totals } = await query<{
    total_campaigns: string;
    total_creators: string;
    total_redemptions: string;
    total_scans: string;
    repeat_visits: string;
  }>(
    `SELECT
       (SELECT COUNT(*) FROM campaigns WHERE business_id = $1) as total_campaigns,
       (SELECT COUNT(DISTINCT cc.creator_id) FROM campaign_creators cc
          JOIN campaigns c ON c.id = cc.campaign_id WHERE c.business_id = $1) as total_creators,
       (SELECT COUNT(*) FROM redemptions r
          JOIN campaign_creators cc ON cc.id = r.campaign_creator_id
          JOIN campaigns c ON c.id = cc.campaign_id WHERE c.business_id = $1) as total_redemptions,
       (SELECT COUNT(*) FROM scan_events se
          JOIN campaign_creators cc ON cc.qr_code_id = se.qr_code_id
          JOIN campaigns c ON c.id = cc.campaign_id WHERE c.business_id = $1) as total_scans,
       (SELECT COUNT(*) FROM redemptions r
          JOIN campaign_creators cc ON cc.id = r.campaign_creator_id
          JOIN campaigns c ON c.id = cc.campaign_id
          WHERE c.business_id = $1 AND r.is_repeat_visit = true) as repeat_visits`,
    [businessId]
  );

  const { rows: daily } = await query(
    `SELECT DATE_TRUNC('day', r.redeemed_at) AS day, COUNT(*) AS redemptions
     FROM redemptions r
     JOIN campaign_creators cc ON cc.id = r.campaign_creator_id
     JOIN campaigns c ON c.id = cc.campaign_id
     WHERE c.business_id = $1 AND r.redeemed_at > NOW() - INTERVAL '30 days'
     GROUP BY day ORDER BY day`,
    [businessId]
  );

  res.json({ totals: totals[0], daily });
});

// Funnel per campaign: scans -> redemptions -> repeat visits
router.get('/campaigns/:id/funnel', requireAuth, requireRole('business'), async (req, res) => {
  const campaignId = parseInt(req.params.id, 10);
  const { rows } = await query<{
    scans: string;
    redemptions: string;
    repeat_visits: string;
  }>(
    `SELECT
       (SELECT COUNT(*) FROM scan_events se
          JOIN campaign_creators cc ON cc.qr_code_id = se.qr_code_id
          WHERE cc.campaign_id = $1) as scans,
       (SELECT COUNT(*) FROM redemptions r
          JOIN campaign_creators cc ON cc.id = r.campaign_creator_id
          WHERE cc.campaign_id = $1) as redemptions,
       (SELECT COUNT(*) FROM redemptions r
          JOIN campaign_creators cc ON cc.id = r.campaign_creator_id
          WHERE cc.campaign_id = $1 AND r.is_repeat_visit = true) as repeat_visits`,
    [campaignId]
  );
  res.json(rows[0]);
});

// Per-creator performance for a campaign
router.get('/campaigns/:id/creators', requireAuth, requireRole('business'), async (req, res) => {
  const campaignId = parseInt(req.params.id, 10);
  const { rows } = await query(
    `SELECT
       cr.id as creator_id, cr.handle, cr.platform, cr.follower_count,
       u.name,
       (SELECT COUNT(*) FROM scan_events se WHERE se.qr_code_id = cc.qr_code_id) as scans,
       (SELECT COUNT(*) FROM redemptions r WHERE r.campaign_creator_id = cc.id) as redemptions,
       (SELECT COUNT(*) FROM redemptions r WHERE r.campaign_creator_id = cc.id AND r.is_repeat_visit) as repeat_visits
     FROM campaign_creators cc
     JOIN creators cr ON cr.id = cc.creator_id
     JOIN users u ON u.id = cr.user_id
     WHERE cc.campaign_id = $1
     ORDER BY redemptions DESC`,
    [campaignId]
  );
  res.json(rows);
});

// Recent redemptions feed
router.get('/recent-redemptions', requireAuth, requireRole('business'), async (req, res) => {
  const businessId = req.user!.id;
  const { rows } = await query(
    `SELECT r.id, r.redeemed_at, r.is_repeat_visit,
       c.name as campaign_name, cr.handle as creator_handle, u.name as creator_name,
       v.name as venue_name
     FROM redemptions r
     JOIN campaign_creators cc ON cc.id = r.campaign_creator_id
     JOIN campaigns c ON c.id = cc.campaign_id
     JOIN creators cr ON cr.id = cc.creator_id
     JOIN users u ON u.id = cr.user_id
     LEFT JOIN venues v ON v.id = r.venue_id
     WHERE c.business_id = $1
     ORDER BY r.redeemed_at DESC LIMIT 50`,
    [businessId]
  );
  res.json(rows);
});

export default router;
