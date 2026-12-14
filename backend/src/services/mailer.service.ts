import nodemailer from 'nodemailer';
import type { Transporter } from 'nodemailer';
import type SMTPTransport from 'nodemailer/lib/smtp-transport';
import type { Sender } from '@prisma/client';
import { logger } from '../utils/logger';

type SmtpTransporter = Transporter<SMTPTransport.SentMessageInfo>;

// One transporter per sender, reused across sends
const transporters = new Map<string, SmtpTransporter>();

export type SendEmailInput = {
  sender: Sender;
  to: string;
  subject: string;
  body: string;
};

export type SendEmailResult = {
  messageId: string;
  previewUrl: string | null;
};

function looksLikeHtml(body: string): boolean {
  return /<[a-z][\s\S]*>/i.test(body);
}

function escapePlainText(body: string): string {
  return body
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/\r?\n/g, '<br>');
}

function getTransporter(sender: Sender): SmtpTransporter {
  const cached = transporters.get(sender.id);
  if (cached) {
    return cached;
  }

  const transporter = nodemailer.createTransport({
    host: sender.smtpHost,
    port: sender.smtpPort,
    secure: sender.smtpPort === 465,
    auth: {
      user: sender.smtpUser,
      pass: sender.smtpPass,
    },
  });

  transporters.set(sender.id, transporter);
  return transporter;
}

/** Sends one email. Throws on failure so the worker can retry. */
export async function sendEmail({
  sender,
  to,
  subject,
  body,
}: SendEmailInput): Promise<SendEmailResult> {
  const html = looksLikeHtml(body) ? body : escapePlainText(body);
  const info = await getTransporter(sender).sendMail({
    from: sender.email,
    to,
    subject,
    text: body,
    html,
  });

  const preview = nodemailer.getTestMessageUrl(info);
  const previewUrl = typeof preview === 'string' ? preview : null;

  logger.info(
    { senderId: sender.id, to, messageId: info.messageId },
    'Email sent',
  );

  return { messageId: info.messageId, previewUrl };
}

export async function closeAllTransporters(): Promise<void> {
  for (const transporter of transporters.values()) {
    transporter.close();
  }
  transporters.clear();
}