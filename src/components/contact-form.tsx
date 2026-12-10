"use client";

import { useTheme } from "next-themes";
import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { ContactSchema, MAX_MESSAGE_LENGTH, type ContactConfig, type ContactInput, type ContactResponse } from "../../shared/contact";
import { apiUrl } from "@/lib/api";

type Status = { state: "idle" } | { state: "sending" } | { state: "sent" } | { state: "failed"; error: string };

const fieldClass =
  "w-full rounded-lg border border-border bg-subtle px-3 py-2 text-[15px] text-foreground placeholder:text-muted/70 focus:border-accent focus:outline-none";

type ContactFormProps = {
  email: string;
  /** Draws the form without sending anything. The admin's preview uses it. */
  disabled?: boolean;
};

// The contact section: a short form that reaches the owner's inbox, with the email address beside
// it for anyone who prefers their own mail app, or if the API is down.
export function ContactForm({ email, disabled = false }: ContactFormProps) {
  const [status, setStatus] = useState<Status>({ state: "idle" });
  const [siteKey, setSiteKey] = useState<string | null>(null);
  const [token, setToken] = useState("");
  // A Turnstile token works once, so each attempt that reached the API gets a fresh challenge.
  const [attempt, setAttempt] = useState(0);
  const id = useId();

  useEffect(() => {
    if (disabled) return;
    fetch(apiUrl("/api/contact"))
      .then((response) => response.json() as Promise<ContactConfig>)
      .then((config) => setSiteKey(config.turnstileSiteKey))
      // Without an answer the form shows no challenge; the API has the last word when it is sent.
      .catch(() => undefined);
  }, [disabled]);

  const send = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (disabled) return;

    const form = event.currentTarget;
    const fields = Object.fromEntries(new FormData(form)) as Record<string, string>;
    const input: ContactInput = { name: fields.name, email: fields.email, message: fields.message, website: fields.website, turnstileToken: token };

    const checked = ContactSchema.safeParse(input);
    if (!checked.success) return setStatus({ state: "failed", error: checked.error.issues[0].message });
    if (siteKey && !token) return setStatus({ state: "failed", error: "Please finish the check that you're a person." });

    setStatus({ state: "sending" });
    try {
      const response = await fetch(apiUrl("/api/contact"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
      });
      const body = (await response.json()) as ContactResponse;
      setAttempt((count) => count + 1);
      if ("error" in body) return setStatus({ state: "failed", error: body.error });
      form.reset();
      setStatus({ state: "sent" });
    } catch {
      setStatus({ state: "failed", error: `The message couldn't be sent. Please email ${email} instead.` });
    }
  };

  if (status.state === "sent") {
    return (
      <p role="status" className="rounded-lg border border-border bg-subtle p-6 text-[15px] leading-relaxed">
        Thanks, your message is on its way. I&apos;ll reply by email.
      </p>
    );
  }

  return (
    <div>
      <p className="mb-6 leading-relaxed text-muted">
        Hiring, building something, or just want to talk shop? Write to me here, or email{" "}
        <a href={`mailto:${email}`} className="text-foreground underline decoration-accent underline-offset-4">
          {email}
        </a>
        .
      </p>

      <form onSubmit={send} noValidate className="grid gap-4 sm:grid-cols-2">
        <label htmlFor={`${id}-name`} className="grid gap-1.5 text-sm text-muted">
          Name
          <input id={`${id}-name`} name="name" autoComplete="name" required maxLength={100} className={fieldClass} />
        </label>
        <label htmlFor={`${id}-email`} className="grid gap-1.5 text-sm text-muted">
          Email
          <input id={`${id}-email`} name="email" type="email" autoComplete="email" required maxLength={200} className={fieldClass} />
        </label>
        <label htmlFor={`${id}-message`} className="grid gap-1.5 text-sm text-muted sm:col-span-2">
          Message
          <textarea id={`${id}-message`} name="message" rows={5} required maxLength={MAX_MESSAGE_LENGTH} className={`${fieldClass} resize-y`} />
        </label>

        {/* The honeypot. People never see or reach it; a bot that fills every field gives itself away. */}
        <div aria-hidden="true" className="absolute -left-[9999px] size-px overflow-hidden">
          <label>
            Leave this empty
            <input name="website" tabIndex={-1} autoComplete="off" />
          </label>
        </div>

        {siteKey && !disabled && (
          <div className="sm:col-span-2">
            <Turnstile key={attempt} siteKey={siteKey} onToken={setToken} />
          </div>
        )}

        <div className="flex flex-wrap items-center gap-4 sm:col-span-2">
          <button
            type="submit"
            disabled={status.state === "sending"}
            className="rounded-full bg-foreground px-5 py-2 text-sm font-medium text-background transition-opacity hover:opacity-85 disabled:opacity-60"
          >
            {status.state === "sending" ? "Sending…" : "Send message"}
          </button>
          <p role="alert" className="text-sm text-muted">
            {status.state === "failed" ? status.error : null}
          </p>
        </div>
      </form>
    </div>
  );
}

type TurnstileApi = {
  render: (element: HTMLElement, options: { sitekey: string; theme: "light" | "dark"; callback: (token: string) => void; "expired-callback": () => void }) => string;
  remove: (widgetId: string) => void;
};

const TURNSTILE_SCRIPT = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
let turnstileLoading: Promise<TurnstileApi> | null = null;

// Cloudflare's script is fetched only once a form that needs it is on the page.
function loadTurnstile(): Promise<TurnstileApi> {
  turnstileLoading ??= new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = TURNSTILE_SCRIPT;
    script.async = true;
    script.onload = () => resolve((window as unknown as { turnstile: TurnstileApi }).turnstile);
    script.onerror = () => reject(new Error("Turnstile failed to load"));
    document.head.append(script);
  });
  return turnstileLoading;
}

function Turnstile({ siteKey, onToken }: { siteKey: string; onToken: (token: string) => void }) {
  const container = useRef<HTMLDivElement>(null);
  const { resolvedTheme } = useTheme();

  useEffect(() => {
    let widgetId: string | null = null;
    let turnstile: TurnstileApi | null = null;
    let cancelled = false;

    loadTurnstile()
      .then((api) => {
        if (cancelled || !container.current) return;
        turnstile = api;
        widgetId = api.render(container.current, {
          sitekey: siteKey,
          theme: resolvedTheme === "light" ? "light" : "dark",
          callback: onToken,
          "expired-callback": () => onToken(""),
        });
      })
      .catch((error: unknown) => console.error(error));

    return () => {
      cancelled = true;
      if (turnstile && widgetId) turnstile.remove(widgetId);
      onToken("");
    };
  }, [siteKey, resolvedTheme, onToken]);

  return <div ref={container} />;
}
