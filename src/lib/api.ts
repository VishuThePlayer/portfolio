// Where the site finds its API. Deployed, the site and API share one address, so a path is enough.
// While developing, the site (port 3000) and the API (`npm run api`, port 8795) are separate.
// Set NEXT_PUBLIC_API_URL to point somewhere else.
const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? (process.env.NODE_ENV === "development" ? "http://localhost:8795" : "");

export const apiUrl = (path: string): string => `${API_BASE}${path}`;
