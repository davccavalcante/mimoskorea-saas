/**
 * Maps Supabase Auth (GoTrue) error messages to honest pt-BR UI strings.
 *
 * The auth screens must never leak a raw provider message (English) to the
 * user. Callers log the original message server-side (`console.error`) for
 * diagnostics; only the translated string reaches the UI.
 *
 * Pure module (no Next.js imports) so it stays unit-testable under vitest.
 */

/** Shown whenever the auth provider cannot be reached at the network layer. */
export const AUTH_SERVICE_UNAVAILABLE_MESSAGE =
  "Serviço de autenticação temporariamente indisponível. Tente novamente em alguns minutos.";

/** Fallback for provider errors without a dedicated translation. */
export const AUTH_GENERIC_ERROR_MESSAGE =
  "Não foi possível concluir a operação. Tente novamente.";

/**
 * True when the error is a network/reachability failure (undici "fetch
 * failed", DNS ENOTFOUND, refused/timed-out connections), as opposed to a
 * business rejection returned by the provider.
 */
export function isNetworkAuthError(message: string): boolean {
  return /fetch|network|ENOTFOUND|ECONNREFUSED|ETIMEDOUT|timed?\s?out/i.test(
    message,
  );
}

/** Known GoTrue business errors worth a specific pt-BR message. */
const KNOWN_ERRORS: ReadonlyArray<readonly [RegExp, string]> = [
  [/invalid login credentials/i, "E-mail ou senha incorretos."],
  [
    /email not confirmed/i,
    "E-mail ainda não confirmado. Verifique sua caixa de entrada.",
  ],
  [
    /user already registered/i,
    "Este e-mail já possui cadastro. Use a tela Entrar ou Esqueci a senha.",
  ],
  [
    /rate limit|too many requests/i,
    "Muitas tentativas. Aguarde alguns minutos e tente novamente.",
  ],
  [/password should be/i, "Senha fraca: use no mínimo 8 caracteres."],
];

/**
 * Translates a Supabase Auth error message to the pt-BR string rendered by
 * the auth screens. Never returns the raw provider message.
 */
export function translateAuthError(message: string): string {
  if (isNetworkAuthError(message)) return AUTH_SERVICE_UNAVAILABLE_MESSAGE;
  for (const [pattern, ptBr] of KNOWN_ERRORS) {
    if (pattern.test(message)) return ptBr;
  }
  return AUTH_GENERIC_ERROR_MESSAGE;
}
