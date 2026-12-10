import { beforeEach, describe, expect, it } from "vitest";
import type { DraftsResponse, InvalidResponse } from "../../../shared/admin";
import type { Env } from "../../env";
import { createTestDb } from "../../test/node.mjs";
import { ADMIN, call, testEnv, writeHeaders } from "../../test/env";

const PNG_BYTES = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3, 4];
const PNG = btoa(String.fromCharCode(...PNG_BYTES));

let env: Env;
beforeEach(() => {
  env = testEnv({ ADMIN_AUTH: "dev", DB: createTestDb() });
});

const upload = (body: unknown) => call(env, `${ADMIN}/media`, { method: "POST", headers: writeHeaders, body: JSON.stringify(body) });
const image = (path: string) => call(env, `${ADMIN}/media?path=${encodeURIComponent(path)}`);

describe("media", () => {
  it("stores an upload as a draft and serves its bytes back", async () => {
    expect((await upload({ name: "shot.png", content: PNG })).status).toBe(200);

    const { drafts } = (await (await call(env, `${ADMIN}/drafts`)).json()) as DraftsResponse;
    expect(drafts).toMatchObject([{ path: "public/media/shot.png", encoding: "base64", baseSha: null, hold: false }]);

    const response = await image("public/media/shot.png");
    expect(response.headers.get("Content-Type")).toBe("image/png");
    expect(response.headers.get("X-Content-Type-Options")).toBe("nosniff");
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect([...new Uint8Array(await response.arrayBuffer())]).toEqual(PNG_BYTES);
  });

  it.each([
    ["an SVG", "logo.svg", PNG],
    ["a script named like an image", "shot.png", btoa("<script>alert(1)</script>")],
    ["a PNG named .jpg", "shot.jpg", PNG],
    ["a path instead of a name", "../../wrangler.png", PNG],
    ["a folder in the name", "nested/shot.png", PNG],
    ["an image over 1 MB", "big.png", PNG + "A".repeat(1_500_000)],
  ])("refuses %s", async (_what, name, content) => {
    const response = await upload({ name, content });
    expect(response.status).toBe(422);
    expect(((await response.json()) as InvalidResponse).issues).toHaveLength(1);
    expect(((await (await call(env, `${ADMIN}/drafts`)).json()) as DraftsResponse).drafts).toEqual([]);
  });

  it("serves only drafted images", async () => {
    expect((await image("public/media/missing.png")).status).toBe(404);
    expect((await image("content/seed/site.json")).status).toBe(404);
  });
});
