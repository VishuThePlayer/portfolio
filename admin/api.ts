import type {
  Baseline,
  Draft,
  DraftInput,
  DraftResponse,
  DraftsResponse,
  InvalidResponse,
  MeResponse,
  PublishHistoryResponse,
  PublishPlan,
  PublishResponse,
} from "../shared/admin";
import type { Message, MessagesResponse } from "../shared/contact";

// Calls to the admin API. Addresses are relative to the page, so the admin's secret address is
// never written in this code.

/** The server refused a file; `issues` says what is wrong with it. */
export class InvalidFileError extends Error {
  constructor(public issues: string[]) {
    super(issues.join("\n"));
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, init);
  if (response.status === 401) {
    // The session ended. Reloading shows the sign-in form.
    location.reload();
    throw new Error("Signed out");
  }
  const body: unknown = await response.json().catch(() => null);
  if (response.status === 422) throw new InvalidFileError((body as InvalidResponse).issues);
  if (!response.ok) {
    const { error, paths } = (body ?? {}) as { error?: string; paths?: string[] };
    // A publish conflict names the files that changed underneath their drafts.
    throw new Error([error ?? `Request failed (${response.status})`, ...(paths ?? [])].join(" "));
  }
  return body as T;
}

const write = (method: string, body: unknown = {}): RequestInit => ({
  method,
  headers: { "Content-Type": "application/json", "X-Admin": "1" },
  body: JSON.stringify(body),
});

const draftUrl = (path: string) => `drafts?path=${encodeURIComponent(path)}`;

export const api = {
  me: () => request<MeResponse>("me"),
  baseline: () => request<Baseline>("assets/content.json"),
  drafts: async () => (await request<DraftsResponse>("drafts")).drafts,
  draft: async (path: string): Promise<Draft> => (await request<DraftResponse>(draftUrl(path))).draft,
  saveDraft: async (draft: DraftInput): Promise<Draft> => (await request<DraftResponse>("drafts", write("PUT", draft))).draft,
  discardDraft: (path: string) => request<{ ok: true }>(draftUrl(path), write("DELETE")),
  uploadImage: async (name: string, content: string, baseSha: string | null): Promise<Draft> =>
    (await request<DraftResponse>("media", write("POST", { name, content, baseSha }))).draft,
  /** Where the admin can load an uploaded image that isn't published yet. */
  draftImageUrl: (path: string) => new URL(`media?path=${encodeURIComponent(path)}`, location.href).href,
  publishPlan: () => request<PublishPlan>("publish?dryRun=1", write("POST")),
  publish: () => request<PublishResponse>("publish", write("POST")),
  publishHistory: () => request<PublishHistoryResponse>("publish"),
  messages: async (): Promise<Message[]> => (await request<MessagesResponse>("messages")).messages,
  markMessage: (id: number, read: boolean) => request<{ ok: true }>(`messages/${id}`, write("PUT", { read })),
  deleteMessage: (id: number) => request<{ ok: true }>(`messages/${id}`, write("DELETE")),
  signOut: () => request<{ ok: true }>("logout", write("POST")),
};
