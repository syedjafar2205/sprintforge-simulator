/**
 * Extracts plain text from an uploaded PDF resume buffer safely in pure JS (zero native binaries).
 * Uses dynamic import so PDF parsing only loads when a student actually uploads a PDF.
 * Caps output size to protect LLM token budget and memory on 4GB environments.
 */
export async function extractPdfResumeText(bytes: Uint8Array): Promise<string> {
  if (!bytes || bytes.byteLength === 0 || bytes.byteLength > 4 * 1024 * 1024) {
    return "";
  }
  try {
    const { extractText } = await import("unpdf");
    const { text } = await extractText(bytes, { mergePages: true });
    const joined = Array.isArray(text) ? text.join("\n") : String(text ?? "");
    return joined.replace(/\u0000/g, "").trim().slice(0, 12_000);
  } catch {
    return "";
  }
}
