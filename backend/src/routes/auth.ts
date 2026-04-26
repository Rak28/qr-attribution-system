import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { query } from '../db/pool';

const router = Router();

const LoginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
});

router.post('/login', async (req, res) => {
  const parsed = LoginSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'invalid body' });

  const { rows } = await query<{
    id: number;
    email: string;
    password_hash: string;
    role: string;
    name: string;
  }>(
    'SELECT id, email, password_hash, role, name FROM users WHERE email = $1',
    [parsed.data.email]
  );

  if (rows.length === 0) return res.status(401).json({ error: 'invalid credentials' });

  const user = rows[0];
  const ok = await bcrypt.compare(parsed.data.password, user.password_hash);
  if (!ok) return res.status(401).json({ error: 'invalid credentials' });

  const secret = process.env.JWT_SECRET;
  if (!secret) return res.status(500).json({ error: 'server misconfigured' });

  const token = jwt.sign(
    { id: user.id, email: user.email, role: user.role },
    secret,
    { expiresIn: '7d' }
  );

  res.json({
    token,
    user: { id: user.id, email: user.email, role: user.role, name: user.name },
  });
});

export default router;
