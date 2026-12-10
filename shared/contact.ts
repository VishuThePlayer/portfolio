import { z } from "zod";

// The contact form's rules, shared by the form on the site and the Worker that stores the message.

export const MAX_MESSAGE_LENGTH = 4000;

// No line breaks or other control characters in a name: it ends up in an email subject.
const singleLine = /^[^\p{Cc}]*$/u;

export const ContactSchema = z.object({
  name: z.string().trim().min(1, "Please add your name.").max(100).regex(singleLine, "A name can't contain line breaks."),
  email: z.email("That email address doesn't look right.").max(200),
  message: z.string().trim().min(10, "Please write at least a sentence.").max(MAX_MESSAGE_LENGTH),
  /** The honeypot: hidden from people, so only a bot fills it in. */
  website: z.string().max(200).default(""),
  /** Proof from Cloudflare Turnstile that a person sent this. Only asked for when Turnstile is set up. */
  turnstileToken: z.string().max(2048).default(""),
});

export type ContactInput = z.input<typeof ContactSchema>;

/** What GET /api/contact tells the form before it is filled in. */
export type ContactConfig = {
  /** Null when Turnstile isn't set up; then the form shows no challenge. */
  turnstileSiteKey: string | null;
};

export type ContactResponse = { ok: true } | { error: string };

/** A stored message, as the admin's inbox gets it. */
export type Message = { id: number; name: string; email: string; message: string; createdAt: string; readAt: string | null };
export type MessagesResponse = { messages: Message[] };
