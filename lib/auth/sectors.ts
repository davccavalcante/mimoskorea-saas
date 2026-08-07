import type { Sector } from "@/lib/state/types";

/**
 * Sector-based authorization.
 *
 * The SINGLE source of the sector -> routes map. The global admin
 * (`MKD_ADMIN_EMAIL`, role `owner`) and the `administracao` sector see
 * everything. Other sectors only reach the listed prefixes
 * (least-privilege). To reassign a module to a sector, edit ONLY
 * `SECTOR_ACCESS` here.
 *
 * Enforcement happens at two points, both reading this map:
 *   1. `proxy.ts` (Edge): blocks navigation to disallowed routes.
 *   2. sidebar/command-palette: hides items outside the sector.
 */

export const SECTOR_LABELS: Record<Sector, string> = {
  marketing: "Marketing",
  vendas: "Vendas",
  analise: "Análise",
  logistica: "Logística",
  administracao: "Administração",
};

export const ALL_SECTORS: Sector[] = [
  "marketing",
  "vendas",
  "analise",
  "logistica",
  "administracao",
];

/** Routes open to EVERY approved sector (home + AI assistant). */
const COMMON: string[] = ["/dashboard", "/analytics/nhe"];

/**
 * Default map (least-privilege). A prefix covers the route and its
 * sub-routes (`/sales` covers `/sales/amazon`). `administracao` uses
 * `['/']` = everything. ADJUST HERE to match the real policy.
 */
export const SECTOR_ACCESS: Record<Sector, string[]> = {
  administracao: ["/"],
  vendas: [...COMMON, "/sales", "/products", "/analytics"],
  marketing: [...COMMON, "/marketing", "/products", "/analytics"],
  logistica: [...COMMON, "/logistics", "/products", "/sales"],
  analise: [
    ...COMMON,
    "/analytics",
    "/marketing",
    "/sales",
    "/products",
    "/logistics",
    "/finance",
  ],
};

/**
 * Each sector's home route (redirect target when blocked). Every sector has
 * `/dashboard` as home: the dashboard is sector-aware and renders the
 * profile's dedicated panel (Sales/Marketing/Logistics/Analytics/Administration).
 */
export const SECTOR_HOME: Record<Sector, string> = {
  administracao: "/dashboard",
  vendas: "/dashboard",
  marketing: "/dashboard",
  logistica: "/dashboard",
  analise: "/dashboard",
};

/** A prefix covers the exact route and its sub-routes (never `/salesfoo`). */
function matchesPrefix(path: string, prefix: string): boolean {
  if (prefix === "/") return true;
  return path === prefix || path.startsWith(`${prefix}/`);
}

/**
 * Sector map for the RESTRICTED data `/api` routes, mirroring the page
 * permissions above. The owner and `administracao` pass everything (the
 * guard skips them); a route absent from this list is open to every
 * approved sector (e.g. `/api/nhe`). Machine-auth routes (crons, push,
 * OAuth callbacks) never reach this check.
 */
const API_SECTOR_ACCESS: Array<{ prefix: string; sectors: Sector[] }> = [
  // Full-state dumps with PII: Administration only (mirrors /settings/export).
  { prefix: "/api/export", sectors: [] },
  // Channel connect/disconnect: Administration only (mirrors /settings/integrations).
  { prefix: "/api/integrations", sectors: [] },
  // Order reports (mirrors the sectors that see /sales).
  { prefix: "/api/sales/report", sectors: ["vendas", "logistica", "analise"] },
  // Physical-store entries (mirrors the sectors that see /finance).
  { prefix: "/api/state/physical-stores", sectors: ["analise"] },
  // Linx snapshot refresh (mirrors the sectors that see /logistics).
  { prefix: "/api/linx/refresh", sectors: ["logistica", "analise"] },
];

/**
 * Can the sector call this API path? Only consulted for NON-admin sessions
 * (the guard skips the owner and `administracao`).
 */
export function isApiPathAllowed(sector: Sector, path: string): boolean {
  const rule = API_SECTOR_ACCESS.find((r) => matchesPrefix(path, r.prefix));
  if (!rule) return true;
  return rule.sectors.includes(sector);
}

/**
 * Can the sector access the path? Settings (`/settings`) and Operations
 * (`/ops`) stay restricted to `administracao` because they are in no common
 * sector map (sensitive data: users, integrations, tokens).
 */
export function isPathAllowed(sector: Sector, path: string): boolean {
  const allowed = SECTOR_ACCESS[sector];
  return allowed.some((prefix) => matchesPrefix(path, prefix));
}

/** The sector's home, with a safe fallback to the dashboard. */
export function sectorHome(sector: Sector): string {
  return SECTOR_HOME[sector] ?? "/dashboard";
}
