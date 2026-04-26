import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import authRouter from './routes/auth';
import campaignsRouter from './routes/campaigns';
import redemptionsRouter from './routes/redemptions';
import analyticsRouter from './routes/analytics';
import creatorsRouter from './routes/creators';

dotenv.config();

const app = express();

app.use(cors());
app.use(express.json());

app.get('/health', (_req, res) => res.json({ ok: true, service: 'qr-attribution-backend' }));

app.use('/auth', authRouter);
app.use('/campaigns', campaignsRouter);
app.use('/redemptions', redemptionsRouter);
app.use('/analytics', analyticsRouter);
app.use('/creators', creatorsRouter);

// Global error handler
app.use((err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error(err);
  res.status(500).json({ error: 'internal server error' });
});

const port = parseInt(process.env.PORT || '4000', 10);
app.listen(port, () => {
  console.log(`QR Attribution API listening on port ${port}`);
});
