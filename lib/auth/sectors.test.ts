import { describe, expect, it } from "vitest";
import {
  ALL_SECTORS,
  isApiPathAllowed,
  isPathAllowed,
  SECTOR_ACCESS,
  sectorHome,
} from "./sectors";

describe("isPathAllowed", () => {
  it("administracao reaches any route", () => {
    for (const p of [
      "/dashboard",
      "/finance",
      "/settings/users",
      "/ops/kanban",
      "/marketing",
    ]) {
      expect(isPathAllowed("administracao", p)).toBe(true);
    }
  });

  it("every sector reaches the dashboard and the NHE assistant", () => {
    for (const s of ALL_SECTORS) {
      expect(isPathAllowed(s, "/dashboard")).toBe(true);
      expect(isPathAllowed(s, "/analytics/nhe")).toBe(true);
    }
  });

  it("logistica does NOT reach marketing, finance, or settings", () => {
    expect(isPathAllowed("logistica", "/marketing")).toBe(false);
    expect(isPathAllowed("logistica", "/finance")).toBe(false);
    expect(isPathAllowed("logistica", "/settings/users")).toBe(false);
  });

  it("logistica reaches logistics, products, and sales (shipping)", () => {
    expect(isPathAllowed("logistica", "/logistics")).toBe(true);
    expect(isPathAllowed("logistica", "/logistics/linx")).toBe(true);
    expect(isPathAllowed("logistica", "/products")).toBe(true);
    expect(isPathAllowed("logistica", "/sales/amazon")).toBe(true);
  });

  it("vendas does NOT reach finance or settings", () => {
    expect(isPathAllowed("vendas", "/finance")).toBe(false);
    expect(isPathAllowed("vendas", "/settings")).toBe(false);
  });

  it("marketing does NOT reach sales or logistics", () => {
    expect(isPathAllowed("marketing", "/sales")).toBe(false);
    expect(isPathAllowed("marketing", "/logistics")).toBe(false);
  });

  it("a prefix covers sub-routes but not a false prefix", () => {
    expect(isPathAllowed("vendas", "/sales")).toBe(true);
    expect(isPathAllowed("vendas", "/sales/orders")).toBe(true);
    // '/salesfoo' must not match the '/sales' prefix
    expect(isPathAllowed("vendas", "/salesfoo")).toBe(false);
  });

  it("settings and ops stay restricted to administracao", () => {
    for (const s of ALL_SECTORS) {
      if (s === "administracao") continue;
      expect(isPathAllowed(s, "/settings/integrations")).toBe(false);
      expect(isPathAllowed(s, "/ops/kanban")).toBe(false);
    }
  });
});

describe("sectorHome", () => {
  it("every sector has the (sector-aware) dashboard as home", () => {
    expect(sectorHome("vendas")).toBe("/dashboard");
    expect(sectorHome("marketing")).toBe("/dashboard");
    expect(sectorHome("logistica")).toBe("/dashboard");
    expect(sectorHome("analise")).toBe("/dashboard");
    expect(sectorHome("administracao")).toBe("/dashboard");
  });
});

describe("SECTOR_ACCESS", () => {
  it("covers exactly the 5 sectors", () => {
    expect(Object.keys(SECTOR_ACCESS).sort()).toEqual(
      ["administracao", "analise", "logistica", "marketing", "vendas"].sort(),
    );
  });
});

describe("isApiPathAllowed", () => {
  it("blocks non-admin sectors from the full-state export", () => {
    expect(isApiPathAllowed("marketing", "/api/export")).toBe(false);
    expect(isApiPathAllowed("vendas", "/api/export")).toBe(false);
  });

  it("blocks non-admin sectors from integration connect/disconnect", () => {
    expect(isApiPathAllowed("vendas", "/api/integrations/meta/connect")).toBe(
      false,
    );
    expect(
      isApiPathAllowed("analise", "/api/integrations/shopee/disconnect"),
    ).toBe(false);
  });

  it("mirrors the /sales page sectors on the order report", () => {
    expect(isApiPathAllowed("vendas", "/api/sales/report")).toBe(true);
    expect(isApiPathAllowed("logistica", "/api/sales/report")).toBe(true);
    expect(isApiPathAllowed("analise", "/api/sales/report")).toBe(true);
    expect(isApiPathAllowed("marketing", "/api/sales/report")).toBe(false);
  });

  it("mirrors the /finance and /logistics page sectors", () => {
    expect(isApiPathAllowed("analise", "/api/state/physical-stores")).toBe(
      true,
    );
    expect(isApiPathAllowed("vendas", "/api/state/physical-stores")).toBe(
      false,
    );
    expect(isApiPathAllowed("logistica", "/api/linx/refresh")).toBe(true);
    expect(isApiPathAllowed("marketing", "/api/linx/refresh")).toBe(false);
  });

  it("leaves unmapped API routes open to every approved sector", () => {
    expect(isApiPathAllowed("marketing", "/api/nhe")).toBe(true);
    expect(isApiPathAllowed("vendas", "/api/nhe")).toBe(true);
  });
});
