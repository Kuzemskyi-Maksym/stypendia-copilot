export const FILE_TYPES = ["image/png", "image/jpeg", "image/webp", "application/pdf"];
/** Vercel rejects request bodies over 4.5 MB, so this is the real ceiling for one upload. */
export const MAX_FILE_BYTES = 4 * 1024 * 1024;
/** Photos may be larger: the browser shrinks them before sending. */
export const MAX_IMAGE_INPUT_BYTES = 8 * 1024 * 1024;

/** Trusts the file's first bytes, not the name or the declared type. */
export function sniffType(b: Uint8Array): string | null {
  const ascii = (from: number, to: number) => String.fromCharCode(...b.subarray(from, to));
  if (b[0] === 0x89 && ascii(1, 4) === "PNG") return "image/png";
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return "image/webp";
  if (ascii(0, 5) === "%PDF-") return "application/pdf";
  return null;
}
