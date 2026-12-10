import type { Env } from "../env";

type Sender = { name: string; email: string; message: string };

/** True when all three email settings exist; with any missing, messages are only stored. */
export const canEmail = (env: Env): boolean => Boolean(env.RESEND_API_KEY && env.CONTACT_FROM && env.CONTACT_TO);

/**
 * Emails a contact-form message to the owner through Resend, as plain text, with the sender as
 * Reply-To. Never throws: the message is already stored, so a failed email is only logged.
 */
export async function emailMessage(env: Env, sender: Sender): Promise<void> {
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: env.CONTACT_FROM,
        to: [env.CONTACT_TO],
        reply_to: sender.email,
        subject: `Message from ${sender.name}`,
        text: `${sender.message}\n\n${sender.name} <${sender.email}>`,
      }),
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) console.error(`Resend refused the email: ${response.status}`);
  } catch (error) {
    console.error("Sending the email failed", error);
  }
}
