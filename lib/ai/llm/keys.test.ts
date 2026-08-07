import { describe, expect, it } from "vitest";
import { keyRotator, parseKeys } from "./keys";

describe("parseKeys", () => {
  it("devolve pool vazio para nulo/vazio", () => {
    expect(parseKeys(undefined)).toEqual([]);
    expect(parseKeys(null)).toEqual([]);
    expect(parseKeys("")).toEqual([]);
    expect(parseKeys("   ")).toEqual([]);
  });

  it("trata uma única chave como pool de 1", () => {
    expect(parseKeys("abc123")).toEqual(["abc123"]);
  });

  it("divide por vírgula, apara espaços e ignora vazios", () => {
    expect(parseKeys("k1, k2 ,, k3 ")).toEqual(["k1", "k2", "k3"]);
  });

  it("deduplica preservando a ordem", () => {
    expect(parseKeys("k1,k2,k1,k3,k2")).toEqual(["k1", "k2", "k3"]);
  });
});

describe("keyRotator", () => {
  it("devolve string vazia para pool vazio", () => {
    const next = keyRotator([]);
    expect(next()).toBe("");
  });

  it("cicla round-robin sobre o pool", () => {
    const next = keyRotator(["a", "b", "c"]);
    expect([next(), next(), next(), next()]).toEqual(["a", "b", "c", "a"]);
  });
});
