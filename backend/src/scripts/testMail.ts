import '../config/env';
import { logger } from '../utils/logger';
import { prisma } from '../config/prisma';
import { listActiveSenders } from '../services/sender.service';
import { closeAllTransporters, sendEmail } from '../services/mailer.service';

async function main(): Promise<void> {
  const [sender] = await listActiveSenders();
  if (!sender) {
    logger.error('No senders found. Run: npm run seed:senders -- 3');
    process.exitCode = 1;
    return;
  }

  const { messageId, previewUrl } = await sendEmail({
    sender,
    to: 'test-recipient@example.com',
    subject: 'ReachInbox test email',
    body: 'Hello!\n\nThis is a test email sent through Ethereal.',
  });

  logger.info({ messageId, previewUrl }, 'Test email sent');
}

main()
  .catch((err: unknown) => {
    logger.error({ err }, 'testMail failed');
    process.exitCode = 1;
  })
  .finally(async () => {
    await closeAllTransporters();
    await prisma.$disconnect();
  });
