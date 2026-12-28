import { request } from "./api";
export type Event = "page_view" | "session_started" | "sample_loaded" | "upload_completed" | "answer_completed";
// Opt-in deployment setting; no URL, filenames, text, tokens, cookies or user identifiers.
export function track(event: Event) {
  if (process.env.NEXT_PUBLIC_ENABLE_ANALYTICS !== "true") return;
  void request("/api/analytics", undefined, {method:"POST",body:JSON.stringify({event})}).catch(()=>{});
}
