import { readdir } from "node:fs/promises";
import { join } from "node:path";
import {
  type NheConversation,
  type NheMessage,
  nheConversationSchema,
} from "@/lib/state/types";
import { readYaml, writeYaml } from "@/lib/state/yaml";

/**
 * Best-effort persistence of NHE conversations.
 *
 * Path: `data/state/ai-conversations/{thread_id}.yaml`. Each turn is
 * appended at the end. Limit: 200 messages per thread (FIFO beyond that).
 *
 * `user_email` is optional — the NHE route passes the session email.
 */

const MAX_MESSAGES_PER_THREAD = 200;

function pathFor(threadId: string): string {
  // Sanitizes into a safe path segment.
  const safe = threadId.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 64);
  return `ai-conversations/${safe}.yaml`;
}

export async function readConversation(
  threadId: string,
): Promise<NheConversation | null> {
  return readYaml(pathFor(threadId), nheConversationSchema).catch(() => null);
}

/**
 * Lists the available threadIds. In dev/fs it does a direct `readdir`; on
 * Blob-backed prod it uses `@vercel/blob`'s `list`. Best-effort — failures
 * become an empty array.
 */
export async function listConversationIds(): Promise<string[]> {
  if (process.env.BLOB_READ_WRITE_TOKEN) {
    try {
      const { list } = await import("@vercel/blob");
      const result = await list({
        prefix: "state/ai-conversations/",
        limit: 200,
      });
      return result.blobs
        .map((b) =>
          b.pathname
            .replace(/^state\/ai-conversations\//, "")
            .replace(/\.yaml$/, ""),
        )
        .filter(Boolean);
    } catch {
      return [];
    }
  }
  try {
    const dir = join(process.cwd(), "data", "state", "ai-conversations");
    const entries = await readdir(dir, { withFileTypes: true });
    return entries
      .filter((e) => e.isFile() && e.name.endsWith(".yaml"))
      .map((e) => e.name.replace(/\.yaml$/, ""));
  } catch {
    return [];
  }
}

/**
 * Reads every conversation — useful for the dashboard listing. Parallel reads.
 */
export async function listConversations(
  limit = 50,
): Promise<NheConversation[]> {
  const ids = await listConversationIds();
  const slice = ids.slice(0, limit);
  const conversations = await Promise.all(
    slice.map((id) => readConversation(id)),
  );
  return conversations
    .filter((c): c is NheConversation => c !== null)
    .sort((a, b) => b.updated_at.localeCompare(a.updated_at));
}

export async function appendConversationTurn(args: {
  threadId: string;
  userEmail?: string | null;
  userMessage: string;
  assistantMessage: string;
  toolsUsed?: string[];
}): Promise<void> {
  try {
    const path = pathFor(args.threadId);
    const now = new Date().toISOString();
    const userMsg: NheMessage = {
      ts: now,
      role: "user",
      content: args.userMessage,
    };
    const asstMsg: NheMessage = {
      ts: now,
      role: "assistant",
      content: args.assistantMessage,
      tools_used: args.toolsUsed,
    };
    const existing = await readYaml(path, nheConversationSchema).catch(
      () => null,
    );
    const next: NheConversation = existing
      ? {
          ...existing,
          updated_at: now,
          user_email: args.userEmail ?? existing.user_email ?? null,
          messages: [...existing.messages, userMsg, asstMsg].slice(
            -MAX_MESSAGES_PER_THREAD,
          ),
        }
      : {
          thread_id: args.threadId,
          user_email: args.userEmail ?? null,
          created_at: now,
          updated_at: now,
          messages: [userMsg, asstMsg],
        };
    await writeYaml(path, next, nheConversationSchema);
  } catch {
    // History is best-effort; it never breaks the main turn.
  }
}
