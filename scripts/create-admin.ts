/**
 * Creates/ensures the super-admin in Supabase Auth (best-effort) using the
 * service-role key. Idempotent: if the user already exists, it just confirms.
 *
 * The local `.env` login (`MKD_ADMIN_EMAIL`/`MKD_ADMIN_PASSWORD`) works
 * independently of this script — it only enables the Supabase path as well.
 *
 * Run: node --experimental-strip-types --no-warnings scripts/create-admin.ts
 */

import { createClient } from "@supabase/supabase-js";

async function main() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const email = process.env.MKD_ADMIN_EMAIL;
  const password = process.env.MKD_ADMIN_PASSWORD;

  if (!url || !serviceKey) {
    console.error(
      "WARN: Supabase URL/service-role missing — skipped (local .env login already works).",
    );
    process.exit(0);
  }
  if (!email || !password) {
    console.error("WARN: MKD_ADMIN_EMAIL/PASSWORD missing in .env.");
    process.exit(1);
  }

  const admin = createClient(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  console.log(`-> Creating admin ${email} in Supabase (best-effort)...`);
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { role: "owner" },
  });

  if (error) {
    // User already exists? Treat as idempotent success.
    if (/already|exists|registered/i.test(error.message)) {
      console.log(`OK: admin already existed in Supabase (${email}).`);
      process.exit(0);
    }
    console.error(
      `FAIL: could not create the admin in Supabase: ${error.message}`,
    );
    console.error("  (non-blocking — local .env login keeps working.)");
    process.exit(0);
  }

  console.log(`OK: admin created in Supabase: ${data.user?.id ?? email}`);
  process.exit(0);
}

main().catch((err) => {
  console.error(
    "FAIL: unexpected error:",
    err instanceof Error ? err.message : err,
  );
  process.exit(0);
});
