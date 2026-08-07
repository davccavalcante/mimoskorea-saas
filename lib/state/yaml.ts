import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import * as YAML from "yaml";
import type { z } from "zod";

/**
 * YAML persistence layer.
 *
 * In production on Vercel serverless the filesystem is read-only at
 * runtime, so we use Vercel Blob when `BLOB_READ_WRITE_TOKEN` is present.
 * In dev, CLI scripts, and self-hosted servers we fall back to
 * `node:fs/promises` under `./data/state/`.
 *
 * A per-path mutex prevents concurrent writes from corrupting the YAML.
 */

const STATE_ROOT = join(process.cwd(), "data", "state");
const writeLocks = new Map<string, Promise<unknown>>();

function blobEnabled(): boolean {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN);
}

async function withLock<T>(key: string, fn: () => Promise<T>): Promise<T> {
  const previous = writeLocks.get(key) ?? Promise.resolve();
  const next = previous.then(fn, fn);
  writeLocks.set(
    key,
    next.finally(() => {
      if (writeLocks.get(key) === next) writeLocks.delete(key);
    }),
  );
  return next;
}

export async function readYaml<T>(
  relativePath: string,
  schema: z.ZodSchema<T>,
): Promise<T | null> {
  const raw = await readRaw(relativePath);
  if (raw === null) return null;
  const parsed = YAML.parse(raw);
  return schema.parse(parsed);
}

/**
 * Same as `readYaml`, but never throws on malformed YAML / schema mismatch
 * (A8). Returns `null` and logs to the console instead of taking down the
 * RSC route. Use in pages/handlers where corruption must not break the UX.
 */
export async function readYamlSafe<T>(
  relativePath: string,
  schema: z.ZodSchema<T>,
): Promise<T | null> {
  try {
    return await readYaml(relativePath, schema);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error(`[readYamlSafe] ${relativePath}: ${message.slice(0, 200)}`);
    return null;
  }
}

export async function writeYaml<T>(
  relativePath: string,
  data: T,
  schema: z.ZodSchema<T>,
): Promise<void> {
  const validated = schema.parse(data);
  const yaml = YAML.stringify(validated, { lineWidth: 0 });
  await withLock(relativePath, () => writeRaw(relativePath, yaml));
}

async function readRaw(relativePath: string): Promise<string | null> {
  if (blobEnabled()) {
    const { head } = await import("@vercel/blob");
    const url = blobUrl(relativePath);
    try {
      const meta = await head(url);
      const res = await fetch(meta.url, { cache: "no-store" });
      if (!res.ok) return null;
      return await res.text();
    } catch (err) {
      const code = (err as { code?: string })?.code;
      if (code === "BlobNotFoundError" || code === "not_found") return null;
      throw err;
    }
  }
  const fsPath = join(STATE_ROOT, relativePath);
  try {
    return await readFile(fsPath, "utf8");
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw err;
  }
}

async function writeRaw(relativePath: string, content: string): Promise<void> {
  if (blobEnabled()) {
    const { put } = await import("@vercel/blob");
    await put(blobUrl(relativePath), content, {
      access: "public",
      contentType: "text/yaml",
      addRandomSuffix: false,
      allowOverwrite: true,
    });
    return;
  }
  const fsPath = join(STATE_ROOT, relativePath);
  const tmp = `${fsPath}.tmp`;
  await mkdir(dirname(fsPath), { recursive: true });
  await writeFile(tmp, content, "utf8");
  await rename(tmp, fsPath);
}

function blobUrl(relativePath: string): string {
  const trimmed = relativePath.replace(/^\/+/, "");
  return `state/${trimmed}`;
}
