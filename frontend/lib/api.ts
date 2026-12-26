export type DocumentInfo = { id: string; name: string; pages: number; chunks: number };
export type Citation = { id: string; document_id: string; filename: string; page: number; excerpt: string };
export type Answer = { answer: string; citations: Citation[] };
export type SessionInfo = { token: string; expires_in: number; max_documents: number; max_upload_bytes: number };

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) { super(message); this.status = status; }
}
const base = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000").replace(/\/+$/, "");
export async function request<T>(path: string, token?: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers);
  if (token) headers.set("Authorization", "Bearer " + token);
  if (typeof options.body === "string") headers.set("Content-Type", "application/json");
  let res: Response;
  try {
    res = await fetch(base + path, {...options, headers, credentials: "omit", cache: "no-store", signal: AbortSignal.timeout(180_000)});
  } catch {
    throw new ApiError("Could not reach the backend. Check the API URL or wait for the hosted server to wake up.", 0);
  }
  let data: any;
  try { data = await res.json(); } catch { throw new ApiError("The backend returned an unexpected response. Try again shortly.", res.status); }
  if (!res.ok) throw new ApiError(typeof data.detail === "string" ? data.detail : "Request validation failed.", res.status);
  return data as T;
}
export function validateFiles(files: Pick<File, "name" | "size">[], remaining: number, maxBytes: number): string | null {
  if (!files.length) return "Choose at least one PDF.";
  if (files.length > remaining) return `You can add at most ${remaining} more documents.`;
  if (files.some(f => !f.name.toLowerCase().endsWith(".pdf") || f.size === 0 || f.name.length > 160)) return "Choose readable, non-empty PDF files.";
  if (files.reduce((sum, f) => sum + f.size, 0) > maxBytes) return `Files exceed the ${Math.floor(maxBytes / 1048576)} MB upload limit.`;
  return null;
}
