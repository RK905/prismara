import nodemailer, { type Transporter } from "nodemailer";

/*
 * Outgoing email over SMTP, so any provider works (Resend, Postmark, SES, Mailgun, Gmail...).
 * Settings on the server:
 *   SMTP_URL   e.g. smtps://USERNAME:PASSWORD@smtp.example.com:465
 *   MAIL_FROM  e.g. Lumerus <no-reply@lumerus.app>   (an address on a domain the provider has verified)
 * Without SMTP_URL nothing is sent. On a local machine the message is printed to the server log
 * instead, so the flow can be tried end to end; anywhere else only a warning is logged.
 */
let transport: Transporter | null = null;
const smtpUrl = process.env.SMTP_URL;
if (smtpUrl) transport = nodemailer.createTransport(smtpUrl);

export const mailReady = () => !!transport;

export interface Mail {
  to: string;
  subject: string;
  text: string;
  html: string;
}

/** Send a message. Throws if the provider refuses it. `local` says the link points at this machine. */
export async function sendMail(mail: Mail, local: boolean): Promise<void> {
  if (!transport) {
    if (local) console.log(`[mail] not configured; would send to ${mail.to}:\n  ${mail.subject}\n${mail.text.replace(/^/gm, "  ")}`);
    else console.warn(`[mail] SMTP_URL is not set: a "${mail.subject}" email was not sent`);
    return;
  }
  await transport.sendMail({ from: process.env.MAIL_FROM || "Lumerus <no-reply@lumerus.app>", ...mail });
}
