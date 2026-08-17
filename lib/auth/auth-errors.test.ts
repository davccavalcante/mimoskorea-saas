import { describe, expect, it } from "vitest";
import {
  AUTH_GENERIC_ERROR_MESSAGE,
  AUTH_SERVICE_UNAVAILABLE_MESSAGE,
  isNetworkAuthError,
  translateAuthError,
} from "./auth-errors";

describe("isNetworkAuthError", () => {
  it("detects the undici fetch failure (the exact production incident)", () => {
    expect(isNetworkAuthError("fetch failed")).toBe(true);
  });

  it("detects browser-style and DNS/connection failures", () => {
    expect(isNetworkAuthError("Failed to fetch")).toBe(true);
    expect(isNetworkAuthError("getaddrinfo ENOTFOUND x.supabase.co")).toBe(
      true,
    );
    expect(isNetworkAuthError("connect ECONNREFUSED 127.0.0.1:443")).toBe(true);
    expect(isNetworkAuthError("Connection timed out")).toBe(true);
  });

  it("does not flag business rejections as network errors", () => {
    expect(isNetworkAuthError("Invalid login credentials")).toBe(false);
    expect(isNetworkAuthError("Email not confirmed")).toBe(false);
  });
});

describe("translateAuthError", () => {
  it("maps network failures to the honest unavailable message", () => {
    expect(translateAuthError("fetch failed")).toBe(
      AUTH_SERVICE_UNAVAILABLE_MESSAGE,
    );
  });

  it("maps known GoTrue business errors to pt-BR", () => {
    expect(translateAuthError("Invalid login credentials")).toBe(
      "E-mail ou senha incorretos.",
    );
    expect(translateAuthError("Email not confirmed")).toBe(
      "E-mail ainda não confirmado. Verifique sua caixa de entrada.",
    );
    expect(translateAuthError("User already registered")).toBe(
      "Este e-mail já possui cadastro. Use a tela Entrar ou Esqueci a senha.",
    );
    expect(translateAuthError("Request rate limit reached")).toBe(
      "Muitas tentativas. Aguarde alguns minutos e tente novamente.",
    );
  });

  it("never leaks the raw provider message on unknown errors", () => {
    const raw = "Some new GoTrue error the map does not know";
    const translated = translateAuthError(raw);
    expect(translated).toBe(AUTH_GENERIC_ERROR_MESSAGE);
    expect(translated).not.toContain(raw);
  });
});
