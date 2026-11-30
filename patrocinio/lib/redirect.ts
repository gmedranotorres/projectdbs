// Where to go after signing in: only a page on this site.
//
// v2's first version checked "starts with / but not //", which a security
// review (Nov 29) showed browsers get around: they read "\" as "/" and drop
// tabs and newlines, so "/\evil.example" and "/<tab>/evil.example" became
// https://evil.example. Now the value is resolved the way a browser would,
// against a placeholder origin, and kept only if it stays on that origin.

const HERE = "https://patrocinio.invalid";

export function safeBackPath(raw: string | string[] | undefined | null): string {
  const v = Array.isArray(raw) ? raw[0] : raw;
  if (!v) return "/";
  try {
    const url = new URL(v, HERE);
    if (url.origin !== HERE) return "/";
    return url.pathname + url.search + url.hash;
  } catch {
    return "/";
  }
}
