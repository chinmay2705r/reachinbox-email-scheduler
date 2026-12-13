import { Router } from 'express';
import { prisma } from '../config/prisma';
import { logger } from '../utils/logger';

export const healthRouter = Router();

healthRouter.get('/health', (_req, res) => {
  res.json({
    status: 'ok',
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
  });
});

healthRouter.get('/health/db', async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({ status: 'ok', database: 'connected' });
  } catch (err) {
    logger.error({ err }, 'Database health check failed');
    res.status(503).json({ status: 'error', database: 'unreachable' });
  }
});
