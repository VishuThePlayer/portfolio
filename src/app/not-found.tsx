import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto grid min-h-dvh max-w-page place-content-center px-5 text-center">
      <p className="font-mono text-sm text-muted">404</p>
      <h1 className="mt-2 font-serif text-4xl italic">Nothing lives here.</h1>
      <Link href="/" className="mt-6 text-sm underline decoration-accent underline-offset-4">
        Back home
      </Link>
    </main>
  );
}
