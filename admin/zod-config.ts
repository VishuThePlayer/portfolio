import { z } from "zod";

// Zod normally compiles its checks with new Function, which the admin page's Content-Security-Policy
// forbids. This must run before any schema is created, so main.tsx imports it first.
z.config({ jitless: true });
