import type { Sender } from '@prisma/client';
import { prisma } from '../config/prisma';
import { logger } from '../utils/logger';

const ETHEREAL_API_URL = 'https://api.nodemailer.com/user';

interface EtherealApiResponse {
  status: string;
  error?: string;
  user: string;
  pass: string;
  smtp: { host: string; port: number; secure: boolean };
}

/**
 * Asks Ethereal for a brand-new SMTP account.
 * nodemailer.createTestAccount() caches one account per process, so calling it in a
 * loop returns the same account every time. Calling the API directly avoids that.
 */
async function requestEtherealAccount(): Promise<EtherealApiResponse> {
  const res = await fetch(ETHEREAL_API_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ requestor: 'reachinbox-scheduler', version: '1.0.0' }),
  });

  if (!res.ok) {
    throw new Error(`Ethereal API returned HTTP ${res.status}`);
  }

  const data = (await res.json()) as EtherealApiResponse;
  if (data.status !== 'success') {
    throw new Error(`Ethereal account creation failed: ${data.error ?? 'unknown error'}`);
  }

  return data;
}

export async function listActiveSenders(): Promise<Sender[]> {
  return prisma.sender.findMany({
    where: { isActive: true },
    orderBy: { createdAt: 'asc' },
  });
}

export async function getSenderById(id: string): Promise<Sender | null> {
  return prisma.sender.findUnique({ where: { id } });
}

export async function createEtherealSender(): Promise<Sender> {
  const account = await requestEtherealAccount();

  const sender = await prisma.sender.create({
    data: {
      email: account.user,
      smtpHost: account.smtp.host,
      smtpPort: account.smtp.port,
      smtpUser: account.user,
      smtpPass: account.pass,
    },
  });

  logger.info({ id: sender.id, email: sender.email }, 'Created Ethereal sender');
  return sender;
}

export async function ensureSenders(
  count: number,
): Promise<{ created: number; total: number }> {
  const existing = await prisma.sender.count({ where: { isActive: true } });
  const missing = Math.max(0, count - existing);

  for (let i = 0; i < missing; i += 1) {
    await createEtherealSender();
  }

  const total = await prisma.sender.count({ where: { isActive: true } });
  return { created: missing, total };
}