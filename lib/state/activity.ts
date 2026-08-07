import { randomUUID } from "node:crypto";
import { revalidateTag } from "next/cache";
import { type ActivityEntry, activityFileSchema } from "./types";
import { readYaml, writeYaml } from "./yaml";

/**
 * Append-only system event feed.
 *
 * Single writer used by refresh routes, Server Actions, and cron jobs.
 * Keeps only the latest 1000 entries (FIFO) to avoid bloating the YAML.
 */

const ACTIVITY_PATH = "activity.yaml";
const MAX_ENTRIES = 1000;

export interface RecordActivityArgs {
  kind: ActivityEntry["kind"];
  actor?: string | undefined;
  target?: string | undefined;
  detail?: string | undefined;
}

export async function recordActivity(args: RecordActivityArgs): Promise<void> {
  try {
    const current = (await readYaml(ACTIVITY_PATH, activityFileSchema)) ?? {
      entries: [],
    };
    const entry: ActivityEntry = {
      id: randomUUID(),
      ts: new Date().toISOString(),
      kind: args.kind,
      actor: args.actor,
      target: args.target,
      detail: args.detail,
    };
    const next = {
      entries: [entry, ...current.entries].slice(0, MAX_ENTRIES),
    };
    await writeYaml(ACTIVITY_PATH, next, activityFileSchema);
    revalidateTag("activity", "minutes");
  } catch {
    // activity is best-effort; never break the main flow over a logging failure.
  }
}
