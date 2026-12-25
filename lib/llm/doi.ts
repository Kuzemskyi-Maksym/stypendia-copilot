const DOI = /\b10\.\d{4,9}\/[^\s"<>]+/;

export const findDoi = (text: string) => text.match(DOI)?.[0].replace(/[.,;)\]]+$/, "") ?? null;

/**
 * Looks a DOI up in Crossref. The host is fixed: pasted URLs are never fetched, which rules out SSRF.
 * Returns null on any failure: the pasted text is still classified without it.
 */
export async function doiMetadata(text: string): Promise<string | null> {
  const doi = findDoi(text);
  if (!doi) return null;
  try {
    const res = await fetch(`https://api.crossref.org/works/${encodeURIComponent(doi)}`, { signal: AbortSignal.timeout(6000) });
    if (!res.ok) return null;
    const m = ((await res.json()) as { message: Record<string, unknown> }).message;
    const pick = { DOI: m.DOI, type: m.type, title: m.title, venue: m["container-title"], publisher: m.publisher, ISSN: m.ISSN, event: m.event, published: m.published };
    return JSON.stringify(pick).slice(0, 4000);
  } catch {
    return null;
  }
}
