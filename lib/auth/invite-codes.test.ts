import { describe, expect, it } from "vitest";
import type { InviteCode } from "@/lib/state/types";
import {
  buildInviteCode,
  inviteCodeStatus,
  isInviteUsable,
  SECTOR_PREFIX,
} from "./invite-codes";

const BASE: InviteCode = {
  code: "MKT-ABCD2345",
  sector: "marketing",
  created_by: "davcavalcante@proton.me",
  created_at: "2026-07-24T00:00:00.000Z",
  used_count: 0,
  used_by: [],
  revoked: false,
};

const NOW = Date.parse("2026-07-24T12:00:00.000Z");

describe("inviteCodeStatus", () => {
  it("a fresh code with no limits is active", () => {
    expect(inviteCodeStatus(BASE, NOW)).toBe("active");
    expect(isInviteUsable(BASE, NOW)).toBe(true);
  });

  it("revoked takes precedence over everything", () => {
    const c: InviteCode = { ...BASE, revoked: true, expires_at: null };
    expect(inviteCodeStatus(c, NOW)).toBe("revoked");
    expect(isInviteUsable(c, NOW)).toBe(false);
  });

  it("expires when expires_at is in the past", () => {
    const c: InviteCode = { ...BASE, expires_at: "2026-07-24T06:00:00.000Z" };
    expect(inviteCodeStatus(c, NOW)).toBe("expired");
    expect(isInviteUsable(c, NOW)).toBe(false);
  });

  it("a future expiry stays active", () => {
    const c: InviteCode = { ...BASE, expires_at: "2026-07-25T00:00:00.000Z" };
    expect(inviteCodeStatus(c, NOW)).toBe("active");
  });

  it("exhausts when used_count reaches max_uses", () => {
    const c: InviteCode = { ...BASE, max_uses: 1, used_count: 1 };
    expect(inviteCodeStatus(c, NOW)).toBe("exhausted");
    expect(isInviteUsable(c, NOW)).toBe(false);
  });

  it("max_uses with headroom stays active", () => {
    const c: InviteCode = { ...BASE, max_uses: 3, used_count: 2 };
    expect(inviteCodeStatus(c, NOW)).toBe("active");
  });
});

describe("buildInviteCode", () => {
  it("uses the sector prefix and an 8-char unambiguous segment", () => {
    const code = buildInviteCode("logistica");
    expect(code.startsWith(`${SECTOR_PREFIX.logistica}-`)).toBe(true);
    const segment = code.split("-")[1] ?? "";
    expect(segment).toHaveLength(8);
    // Sem 0/O/1/I/L (alfabeto anti-ambiguidade).
    expect(segment).not.toMatch(/[01OIL]/);
  });

  it("distinct prefix per sector", () => {
    expect(SECTOR_PREFIX.marketing).toBe("MKT");
    expect(SECTOR_PREFIX.administracao).toBe("ADM");
  });
});
