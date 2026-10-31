// Pure (no node: imports) so client components can share it. Only names we generated ourselves are ever read back:
// no slashes, no dots to climb with.
export const isUploadName = (s: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.webp$/.test(s);
