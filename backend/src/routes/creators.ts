import { Router } from 'express';
import { query } from '../db/pool';
import { requireAuth, requireRole } from '../middleware/auth';

const router = Router();

router.get('/', requireAuth, requireRole('business'), async (req, res) => {
  const { rows } = await query(
    `SELECT cr.id, cr.handle, cr.platform, cr.follower_count, u.name, u.email
     FROM creators cr JOIN users u ON u.id = cr.user_id
     ORDER BY cr.follower_count DESC`
  );
  res.json(rows);
});

export default router;
