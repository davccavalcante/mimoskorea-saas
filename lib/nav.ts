import type { Icon } from "@phosphor-icons/react";
import {
  Bell,
  ChartBar,
  ChartLine,
  CurrencyCircleDollar,
  GearSix,
  Kanban,
  Megaphone,
  Package,
  Plug,
  Pulse,
  ShoppingCart,
  Sparkle,
  SquaresFour,
  Stack,
  Storefront,
  Truck,
  Users,
} from "@phosphor-icons/react/dist/ssr";
import { isPathAllowed } from "@/lib/auth/sectors";
import type { Sector } from "@/lib/state/types";

export type NavItem = {
  label: string;
  href: string;
  icon?: Icon;
  /** Optional numeric badge (e.g. pending tasks). When null/undefined,
   *  nothing renders — we avoid fake numbers. */
  badge?: number | null;
  children?: NavItem[];
};

export type NavGroup = {
  label?: string;
  items: NavItem[];
};

/**
 * Section mapping.
 * Order matters: it defines the sidebar's visual hierarchy.
 * No hard-coded badges — those numbers come from the real integrations.
 */
export const navConfig: NavGroup[] = [
  {
    items: [
      { label: "Dashboard", href: "/dashboard", icon: SquaresFour },
      { label: "Marketing", href: "/marketing", icon: Megaphone },
      { label: "Vendas", href: "/sales", icon: ShoppingCart },
      { label: "Produtos", href: "/products", icon: Package },
      { label: "Logística", href: "/logistics", icon: Truck },
      { label: "Financeiro", href: "/finance", icon: CurrencyCircleDollar },
      { label: "Análise", href: "/analytics", icon: ChartLine },
      { label: "Operações", href: "/ops", icon: Kanban },
      { label: "Configurações", href: "/settings", icon: GearSix },
    ],
  },
  {
    label: "Canais",
    items: [
      { label: "WordPress / Woo", href: "/sales/wordpress", icon: Storefront },
      { label: "Amazon", href: "/sales/amazon", icon: Storefront },
      { label: "Mercado Livre", href: "/sales/mercadolivre", icon: Storefront },
      { label: "Shopee", href: "/sales/shopee", icon: Storefront },
      { label: "Linx (ERP)", href: "/logistics/linx", icon: Stack },
    ],
  },
  {
    label: "Inteligência",
    items: [
      { label: "NHE · assistente", href: "/analytics/nhe", icon: Sparkle },
      {
        label: "NHE · conversas",
        href: "/analytics/nhe/conversations",
        icon: Sparkle,
      },
      {
        label: "Campeões invisíveis",
        href: "/analytics/curva-gap",
        icon: ChartLine,
      },
      { label: "Atividade", href: "/ops/activity", icon: Pulse },
      { label: "Equipe", href: "/ops/teams", icon: Users },
      { label: "Notificações", href: "/ops/notifications", icon: Bell },
      { label: "Integrações", href: "/settings/integrations", icon: Plug },
      { label: "Relatórios", href: "/analytics/reports", icon: ChartBar },
    ],
  },
];

/**
 * Filters the navigation by the user's sector. The global admin (`isOwner`)
 * and legacy users without a sector see everything; the rest only see items
 * allowed for their sector. Groups left without items are removed.
 */
export function filterNav(
  groups: NavGroup[],
  opts: { sector?: Sector | undefined; isOwner: boolean },
): NavGroup[] {
  if (opts.isOwner || !opts.sector) return groups;
  const sector = opts.sector;
  return groups
    .map((group) => ({
      ...group,
      items: group.items.filter((item) => isPathAllowed(sector, item.href)),
    }))
    .filter((group) => group.items.length > 0);
}

/** Resolves an href to the matching navigation item
 *  (useful for breadcrumbs, page headers, etc.) */
export function findNavItem(href: string): NavItem | undefined {
  for (const group of navConfig) {
    for (const item of group.items) {
      if (item.href === href) return item;
      if (item.children) {
        const child = item.children.find((c) => c.href === href);
        if (child) return child;
      }
    }
  }
  return undefined;
}
