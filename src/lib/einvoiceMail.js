import nodemailer from "nodemailer";
import { EINVOICE_TITLE, REGISTRATION_CONFIRMATION } from "./einvoice";

const ACCOUNTS_INBOX = "accounts@crownexcel.ae";

export async function sendRegistrationConfirmations({ email, invoiceEmail, entityName }, reference) {
  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS } = process.env;
  const port = Number(SMTP_PORT || 587);
  if (!SMTP_HOST || !SMTP_USER || !SMTP_PASS || !Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error("Missing SMTP configuration");
  }
  const transport = nodemailer.createTransport({
    host: SMTP_HOST,
    port,
    secure: port === 465,
    requireTLS: true,
    auth: { user: SMTP_USER, pass: SMTP_PASS },
    connectionTimeout: 8000,
    greetingTimeout: 8000,
    socketTimeout: 12000,
  });

  // Separate envelopes keep partner addresses private. Prefer the internal copy for a shared inbox.
  const recipients = new Map();
  for (const [role, address] of Object.entries({ crownExcel: ACCOUNTS_INBOX, contact: email, accounts: invoiceEmail })) {
    const key = address.toLowerCase();
    if (!recipients.has(key)) recipients.set(key, { role, address });
  }
  const deliveries = await Promise.all(Array.from(recipients.values(), async ({ role, address }) => {
    const internal = role === "crownExcel";
    const text = internal
      ? `A new registration was received from ${entityName}.\n\nPartner confirmation\n${REGISTRATION_CONFIRMATION}`
      : REGISTRATION_CONFIRMATION;
    const message = {
      from: { name: "Crown Excel", address: SMTP_USER },
      to: { address },
      replyTo: ACCOUNTS_INBOX,
      subject: internal ? EINVOICE_TITLE + " received" : EINVOICE_TITLE + " confirmation",
      text: `${text}\n\nSubmission reference: ${reference}\n\nCrown Excel`,
    };
    try {
      await transport.sendMail(message);
      return [role, "sent"];
    } catch (error) {
      console.error("E-invoicing confirmation failed", reference, role, error.code);
      return [role, "failed"];
    }
  }));
  return Object.fromEntries(deliveries);
}
