/*
 * Outgoing email through Resend's web API (https://resend.com). The droplet cannot use SMTP:
 * DigitalOcean blocks the outgoing mail ports, so mail goes over HTTPS instead.
 * Settings on the server:
 *   RESEND_API_KEY  a Resend API key with "Sending access" only
 *   MAIL_FROM       e.g. Lumerus <no-reply@lumerus.app>, on a domain verified in Resend
 * Without RESEND_API_KEY nothing is sent. On a local machine the message is printed to the
 * server log instead, so the flow can be tried end to end; anywhere else only a warning is logged.
 */
const apiKey = process.env.RESEND_API_KEY;

export const mailReady = () => !!apiKey;

export interface Mail {
  to: string;
  subject: string;
  text: string;
  html: string;
}

/** Send a message. Throws if Resend refuses it. `local` says the link points at this machine. */
export async function sendMail(mail: Mail, local: boolean): Promise<void> {
  if (!apiKey) {
    if (local) console.log(`[mail] not configured; would send to ${mail.to}:\n  ${mail.subject}\n${mail.text.replace(/^/gm, "  ")}`);
    else console.warn(`[mail] RESEND_API_KEY is not set: a "${mail.subject}" email was not sent`);
    return;
  }
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: process.env.MAIL_FROM || "Lumerus <no-reply@lumerus.app>", to: [mail.to], subject: mail.subject, text: mail.text, html: mail.html }),
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) {
    // Resend explains itself in the body (bad key, unverified domain...); the key is never in it
    const detail = await res.text().catch(() => "");
    throw new Error(`Resend refused the email (${res.status}): ${detail.slice(0, 300)}`);
  }
}
