export function createTestDb(): D1Database;
export function readMigrations(): { name: string; sql: string }[];
export function readRepoFile(path: string): string;
