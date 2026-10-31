export type Legal = { terms: boolean; privacy: boolean };

/** A link to a legal page, or plain text until 9Lab switches that page on (a link would 404). */
export function LegalLink({ live, slug, children }: { live: boolean; slug: string; children: string }) {
  return live ? <a href={`/pages/${slug}`} target="_blank" rel="noopener" className="underline">{children}</a> : <>{children}</>;
}
