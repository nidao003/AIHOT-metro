// PDF article bodies: some publishers (notably MTR's press releases) publish the complete text only
// in a PDF. Read it with poppler's pdftotext instead of treating the binary as an HTML page.
import { execFile } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { stripTags } from "../lib/text.ts";

const run = promisify(execFile);
const MIN_PDF_TEXT_CHARS = 200;
const MAX_PDF_OUTPUT_BYTES = 16 * 1024 * 1024;

/** A PDF response can arrive as application/pdf or as a generic download with a .pdf address. */
export function isPdfResponse(contentType: string, url: string): boolean {
  if (/^application\/(?:x-)?pdf\b/i.test(contentType.trim())) return true;
  return !contentType.trim() || /^application\/octet-stream\b/i.test(contentType.trim())
    ? /\.pdf(?:$|[?#])/i.test(url)
    : false;
}

/** Turn pdftotext's plain text into the same escaped, paragraph-shaped body used for web articles. */
export function pdfTextBody(raw: string): { html: string; text: string } | null {
  const pages = raw.replace(/\r\n?/g, "\n").split("\f").map((page) =>
    page.split("\n").map((line) => line.trimEnd()).join("\n").trim());
  const text = pages.filter(Boolean).join("\n\n");
  if (text.length < MIN_PDF_TEXT_CHARS) return null;
  const html = text.split(/\n{2,}/).map((paragraph) =>
    `<p>${paragraph.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/\n/g, "<br>")}</p>`).join("\n");
  return { html, text: stripTags(html) };
}

/** Read a fetched PDF through poppler. Text is capped by the caller's response limit and our timeout. */
export async function extractPdfText(body: Buffer): Promise<{ html: string; text: string } | null> {
  const dir = await mkdtemp(join(tmpdir(), "metrohot-pdf-"));
  try {
    const file = join(dir, "document.pdf");
    await writeFile(file, body);
    const { stdout } = await run("pdftotext", ["-enc", "UTF-8", "-layout", file, "-"], {
      encoding: "utf8",
      timeout: 20_000,
      maxBuffer: MAX_PDF_OUTPUT_BYTES,
    });
    return pdfTextBody(stdout);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}
