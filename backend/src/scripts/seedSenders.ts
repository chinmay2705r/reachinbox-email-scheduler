import '../config/env';
import { logger } from '../utils/logger';
import { prisma } from '../config/prisma';
import { ensureSenders, listActiveSenders } from '../services/sender.service';

async function main(): Promise<void> {
  const raw = process.argv[2] ?? '3';
  const count = Number.parseInt(raw, 10);

  if (!Number.isInteger(count) || count < 1 || count > 20) {
    logger.error('Usage: npm run seed:senders -- <count>  (integer from 1 to 20)');
    process.exitCode = 1;
    return;
  }

  const { created, total } = await ensureSenders(count);
  logger.info({ created, total }, 'Senders ensured');

  const senders = await listActiveSenders();
  for (const sender of senders) {
    logger.info(
      {
        id: sender.id,
        email: sender.email,
        host: sender.smtpHost,
        port: sender.smtpPort,
      },
      'Active sender',
    );
  }
}

main()
  .catch((err: unknown) => {
    logger.error({ err }, 'seedSenders failed');
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
