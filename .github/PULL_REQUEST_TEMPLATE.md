## Summary

<!-- One sentence: what changes and why. -->

## Affected surface

<!-- Check everything the diff touches. -->

- [ ] `app/(app)/` (panel pages)
- [ ] `app/(auth)/` (login, signup, recovery)
- [ ] `app/api/` (routes)
- [ ] `lib/auth/` (session, sectors, invites) — CRITICAL SURFACE
- [ ] `lib/state/` (YAML persistence) — CRITICAL SURFACE
- [ ] `lib/ai/` (NHE, HIM, governance) — CRITICAL SURFACE
- [ ] `lib/integrations/` (channels, OAuth, crons) — CRITICAL SURFACE
- [ ] `components/` (UI)
- [ ] `.github/`, `next.config.mjs`, `proxy.ts` (infra)
- [ ] Documentation only

## What changed

<!-- Objective list. Every item traces back to a request. -->

## Constitution

<!-- Confirm the diff violates none of the locked rules. -->

- [ ] No database, ORM, or SQL table added
- [ ] No mocked data or numeric placeholder on screen (`IntegrationEmpty` where no integration exists)
- [ ] `revalidateTag(tag, 'minutes')` always with the second argument
- [ ] State only through `lib/state/yaml.ts` (never raw `fs`)
- [ ] Session only through `getSession()`
- [ ] New `/api` routes guarded with `requireApiSession()`
- [ ] HIM tools remain read-only
- [ ] NHE shortcut remains `Cmd/Ctrl+I`
- [ ] No secret, live state (`data/state/`), or snapshot committed
- [ ] UI strings remain 100% pt-BR; code and docs in English

## Quality gate

<!-- Paste the REAL numbers from this run. Counts are dynamic; never fix them. -->

```
npx tsc --noEmit   →
npm run lint       →
npm test           →
npm run build      →
npm run test:e2e   →   (when the diff touches UI)
```

## Live verification

<!-- Evidence from real execution: HTTP statuses, YAML state read from disk,
     screenshot. "Should work" is not evidence. -->

## Production impact

- [ ] Requires a rebuild (basePath change, build-time env, Next config)
- [ ] Requires a new variable in the server `.env` (which: ......)
- [ ] Requires an Nginx or PM2 change
- [ ] Requires external human action (register `redirect_uri`, unlock a credential)
- [ ] None of the above

## Anything else
