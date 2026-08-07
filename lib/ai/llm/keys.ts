/**
 * LLM credential pool parser.
 *
 * A key env (`GEMINI_API_KEY`, `XAI_API_KEY`) may hold MULTIPLE
 * comma-separated keys — `keymesh` rotates across them with a circuit
 * breaker (when one fails/exhausts, the next is used, in a loop). A single
 * key remains valid (a pool of 1).
 */
export function parseKeys(raw?: string | null): string[] {
  if (!raw) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const part of raw.split(",")) {
    const key = part.trim();
    if (key.length > 0 && !seen.has(key)) {
      seen.add(key);
      out.push(key);
    }
  }
  return out;
}

/**
 * Deterministic rotator over a key pool — used as `@takk/modelchain`'s
 * `KeySource` `(() => string)` (which takes one key at a time).
 * Round-robin cycle: each call returns the pool's next key.
 */
export function keyRotator(keys: string[]): () => string {
  let i = 0;
  return () => {
    if (keys.length === 0) return "";
    const key = keys[i % keys.length] ?? "";
    i += 1;
    return key;
  };
}
