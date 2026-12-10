// The two HTML pages the Worker writes itself. Neither exists as a file on the site, so there
// is nothing for a crawler, a sitemap or a curious visitor to come across.

const escapeHtml = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const html = (body: string, status: number, contentSecurityPolicy: string) =>
  new Response(body, { status, headers: { "Content-Type": "text/html; charset=utf-8", "Content-Security-Policy": contentSecurityPolicy } });

const LOGIN_STYLE = `
  body { margin: 0; min-height: 100vh; display: grid; place-items: center; background: #0b0b0a; color: #f5f5f4; font: 15px/1.5 system-ui, sans-serif; }
  form { width: min(20rem, 90vw); display: grid; gap: 0.75rem; }
  label { display: grid; gap: 0.25rem; font-size: 13px; color: #a8a29e; }
  input { padding: 0.55rem 0.7rem; border: 1px solid #3f3c3a; border-radius: 0.5rem; background: #171615; color: inherit; font: inherit; }
  button { padding: 0.6rem; border: 0; border-radius: 0.5rem; background: #f5f5f4; color: #0b0b0a; font: inherit; font-weight: 600; cursor: pointer; }
  p { margin: 0; color: #fca5a5; font-size: 13px; }
`;

/** The sign-in form. It works without JavaScript and loads nothing from anywhere. */
export function loginPage(options: { askForCode: boolean; error?: string; status?: number }): Response {
  const body = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>Sign in</title>
<style>${LOGIN_STYLE}</style>
</head>
<body>
<form method="post" action="login">
  <label>Username <input name="username" autocomplete="username" autocapitalize="none" required autofocus></label>
  <label>Password <input name="password" type="password" autocomplete="current-password" required></label>
  ${options.askForCode ? '<label>One-time code <input name="code" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6}" required></label>' : ""}
  ${options.error ? `<p role="alert">${escapeHtml(options.error)}</p>` : ""}
  <button>Sign in</button>
</form>
</body>
</html>`;
  return html(body, options.status ?? 200, "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'");
}

// The admin app may load its own files, show images and videos from the site or the web, and ask
// GitHub how a deploy is going. Styles are allowed inline because the preview copies the site's.
// 'wasm-unsafe-eval' lets the code highlighter run its WebAssembly; it does not allow eval().
const APP_POLICY = [
  "default-src 'self'",
  "script-src 'self' 'wasm-unsafe-eval'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' https: data: blob:",
  "media-src 'self' https:",
  "connect-src 'self' https://api.github.com",
  "object-src 'none'",
  "frame-ancestors 'none'",
  "base-uri 'none'",
  "form-action 'self'",
].join("; ");

/** The empty page the admin app starts in. Its script and styles are sent only to a signed-in browser. */
export function appPage(): Response {
  const body = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>Admin</title>
<link rel="stylesheet" href="assets/app.css">
</head>
<body>
<div id="root"></div>
<script type="module" src="assets/app.js"></script>
</body>
</html>`;
  return html(body, 200, APP_POLICY);
}
