export function safeReturnPath(value: unknown, fallback = "/dashboard"): string {
  if (typeof value !== "string" || !value.startsWith("/") || value.startsWith("//") || (value.includes("\\") || Array.from(value).some(character => character.charCodeAt(0) < 32))) return fallback;
  try {
    const url = new URL(value, "https://internal.invalid");
    return url.origin === "https://internal.invalid" ? url.pathname + url.search + url.hash : fallback;
  } catch { return fallback; }
}
