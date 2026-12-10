export function ContactBlock({ email }: { email: string }) {
  return (
    <p className="leading-relaxed text-muted">
      Hiring, building something, or just want to talk shop? Email me at{" "}
      <a href={`mailto:${email}`} className="text-foreground underline decoration-accent underline-offset-4">
        {email}
      </a>
      .
    </p>
  );
}
