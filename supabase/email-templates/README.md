# Email templates — Supabase Auth (Mimos Korea Design)

Transactional authentication emails for Supabase, branded with the **Mimos Korea Design** identity (black `#000000` · cream `#f6f7ed` · lime green `#8ffe01` · purple `#7201ff`) and written **100% in pt-BR** (the product language). Each `.html` file is a complete, self-contained document, ready to paste into the **Body** field of the matching template in the Supabase dashboard.

> **Mandatory prerequisite (Supabase limitation):** Supabase **only allows editing the subject and body** of the templates **after** a **custom SMTP** is configured. Without your own SMTP, the dashboard uses the default templates (English, Supabase branding) and the editor is **read-only** (`Subject` readOnly, body not editable, `Save changes` disabled, warning "Set up custom SMTP to edit templates").

## Map: Supabase template → file → subject

| Supabase (Authentication › Emails) | File | Subject | Variables |
|---|---|---|---|
| Confirm sign up | `confirm-signup.html` | `Confirme seu e-mail · Mimos Korea Design` | `{{ .ConfirmationURL }}` |
| Invite user | `invite.html` | `Você foi convidado para o painel da Mimos Korea Design` | `{{ .ConfirmationURL }}` |
| Magic Link (Magic link or OTP) | `magic-link.html` | `Seu link de acesso · Mimos Korea Design` | `{{ .ConfirmationURL }}` · `{{ .Token }}` |
| Change Email Address | `change-email.html` | `Confirme seu novo e-mail · Mimos Korea Design` | `{{ .ConfirmationURL }}` · `{{ .Email }}` · `{{ .NewEmail }}` |
| Reset Password | `reset-password.html` | `Redefinição de senha · Mimos Korea Design` | `{{ .ConfirmationURL }}` |
| Reauthentication | `reauthentication.html` | `Seu código de verificação · Mimos Korea Design` | `{{ .Token }}` |

The two **security notifications** (`Password changed`, `Email address changed`) on the same page are **notification toggles**, not user-editable templates — they are outside this set.

## Runbook — applying in Supabase (after SMTP is configured)

1. Configure the custom SMTP: **Authentication › Emails › SMTP Settings › Enable Custom SMTP** (host, port, user, password/API key, sender). Verify the sender domain (SPF/DKIM) — DNS propagation can take hours.
2. Go to **Authentication › Emails** and open each template from the table above.
3. In the **Subject** field, paste the subject from the matching column.
4. In the **Body** field, switch to the **Source** tab (code) and paste the **entire** content of the `.html` file (including `<!DOCTYPE html>` … `</html>`). The `<!-- … -->` comment at the top is harmless and can stay.
5. Check the **Preview** tab and click **Save changes**.
6. Repeat for all 6 templates.

> **`{{ .NewEmail }}` (Change email):** only populated when **"Secure email change"** is enabled (Authentication › Providers › Email). With the option off, Supabase sends the confirmation only to the new address and `{{ .NewEmail }}` may come empty — the template degrades cleanly (the "Para:" line stays blank without breaking the layout).

## Design notes (why it is built this way)

- **Table-based layout + inline styles:** maximum compatibility across email clients (Gmail, Apple Mail, Outlook, webmails). No flexbox/grid, which many clients ignore.
- **Wordmark as text, not an image:** Gmail strips `<img>` SVG and blocks images by default. The `MKD.` mark (monospace, with the dot in lime green) and the `MIMOS KOREA DESIGN` label render identically in every client, without depending on a hosted asset.
- **Palette:** black header, lime-green accent bar (`#8ffe01`), white body over a cream background (`#f6f7ed`), black primary button, purple fallback links (`#7201ff`). Body font Arial/Helvetica; wordmark and OTP codes in monospace.
- **`color-scheme: light`:** avoids the aggressive dark-mode auto-inversion that would break the design.
- **Responsive:** `@media (max-width:600px)` collapses the card to 100% and reduces the side padding.
- **Security/pt-BR:** every template carries the "se você não solicitou, ignore" line and the "e-mail automático, não responda" footer. No unsubscribe link (internal system, not marketing).

## Local verification (optional)

Open any `.html` file in a browser to check the visuals. The `{{ .ConfirmationURL }}` / `{{ .Token }}` variables will appear literally in the local preview — Supabase substitutes them at send time.
