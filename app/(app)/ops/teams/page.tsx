import { ArrowRight } from "@phosphor-icons/react/dist/ssr";
import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { KpiStat } from "@/components/dashboard/kpi-stat";
import { PageHeader } from "@/components/layout/page-header";
import { Block, Section } from "@/components/layout/section";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CopyButton } from "@/components/ui/copy-button";
import { Input } from "@/components/ui/input";
import { SubmitButton } from "@/components/ui/submit-button";
import {
  type InviteCodeStatus,
  inviteCodeStatus,
  readInviteCodes,
} from "@/lib/auth/invite-codes";
import { ALL_SECTORS, SECTOR_LABELS } from "@/lib/auth/sectors";
import { getSession } from "@/lib/auth/server";
import { readUsers } from "@/lib/auth/users";
import type { InviteCode, Sector } from "@/lib/state/types";
import { createInviteCodeAction, revokeInviteCodeAction } from "./actions";

export const metadata: Metadata = { title: "Equipe" };

const STATUS_LABEL: Record<
  string,
  { label: string; variant: "secondary" | "outline" | "destructive" }
> = {
  approved: { label: "Aprovado", variant: "secondary" },
  pending: { label: "Pendente", variant: "outline" },
  rejected: { label: "Recusado", variant: "destructive" },
};

const INVITE_STATUS: Record<
  InviteCodeStatus,
  { label: string; variant: "secondary" | "outline" | "destructive" }
> = {
  active: { label: "Ativo", variant: "secondary" },
  expired: { label: "Expirado", variant: "outline" },
  exhausted: { label: "Esgotado", variant: "outline" },
  revoked: { label: "Revogado", variant: "destructive" },
};

export default async function TeamsPage() {
  await connection();
  const [session, users, inviteCodes] = await Promise.all([
    getSession(),
    readUsers(),
    readInviteCodes(),
  ]);
  const isOwner = session?.role === "owner";

  const approved = users.filter((u) => u.status === "approved");
  const pending = users.filter((u) => u.status === "pending");

  // The owner has no `sector` in the YAML but operates as `administracao`
  // (the session is minted with that sector). Maps to an honest coverage.
  const memberSector = (u: (typeof users)[number]): Sector | undefined =>
    u.sector ?? (u.role === "owner" ? "administracao" : undefined);

  const sectorCounts = new Map<Sector, number>(ALL_SECTORS.map((s) => [s, 0]));
  for (const u of approved) {
    const s = memberSector(u);
    if (s) sectorCounts.set(s, (sectorCounts.get(s) ?? 0) + 1);
  }
  const coveredCount = ALL_SECTORS.filter(
    (s) => (sectorCounts.get(s) ?? 0) > 0,
  ).length;

  return (
    <>
      <PageHeader
        eyebrow="Operações › Equipe"
        title="Membros da equipe"
        description="Pessoas com acesso ao painel, papel e setor. Aprovação, troca de setor e remoção ficam em Configurações › Usuários (restrito ao admin global)."
        actions={
          <Button asChild size="sm" variant="ghost">
            <Link href="/settings/users" className="gap-1.5">
              Gerenciar usuários
              <ArrowRight className="size-3.5" aria-hidden />
            </Link>
          </Button>
        }
      />

      <Section className="pt-4">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <Block>
            <KpiStat
              label="Membros"
              valueText={users.length.toLocaleString("pt-BR")}
              caption="com acesso ou pendentes"
              size="md"
            />
          </Block>
          <Block>
            <KpiStat
              label="Aprovados"
              valueText={approved.length.toLocaleString("pt-BR")}
              caption="acesso ativo"
              size="md"
            />
          </Block>
          <Block>
            <KpiStat
              label="Pendentes"
              valueText={pending.length.toLocaleString("pt-BR")}
              caption="aguardando aprovação"
              size="md"
            />
          </Block>
          <Block>
            <KpiStat
              label="Setores cobertos"
              valueText={coveredCount.toLocaleString("pt-BR")}
              caption={`de ${ALL_SECTORS.length}`}
              size="md"
            />
          </Block>
        </div>
      </Section>

      {isOwner ? <InviteCodesPanel codes={inviteCodes} /> : null}

      <Section
        title="Cobertura por setor"
        description="Membros aprovados por setor. Setores sem ninguém precisam de alocação."
        className="pt-2"
      >
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
          {ALL_SECTORS.map((s) => {
            const count = sectorCounts.get(s) ?? 0;
            const covered = count > 0;
            return (
              <Block key={s} className={covered ? undefined : "opacity-70"}>
                <p className="text-[11px] uppercase tracking-wider text-muted-foreground">
                  {SECTOR_LABELS[s]}
                </p>
                <p
                  className={`mt-1 font-mono text-2xl${covered ? "" : " text-muted-foreground"}`}
                >
                  {count}
                </p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {covered
                    ? count === 1
                      ? "1 membro"
                      : `${count} membros`
                    : "Descoberto"}
                </p>
              </Block>
            );
          })}
        </div>
      </Section>

      <Section
        title="Roster"
        description="Ordenado por papel, depois por setor."
        className="pt-2"
      >
        <Block padded={false} className="overflow-hidden">
          {users.length === 0 ? (
            <p className="p-8 text-center text-sm text-muted-foreground">
              Nenhum membro cadastrado. Novos cadastros entram por{" "}
              <Link href="/signup" className="underline">
                /signup
              </Link>{" "}
              e são aprovados em Configurações › Usuários.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="border-b border-border bg-muted/30 text-left text-xs uppercase tracking-wide text-muted-foreground">
                  <tr>
                    <th className="px-4 py-2 font-medium">E-mail</th>
                    <th className="px-4 py-2 font-medium">Papel</th>
                    <th className="px-4 py-2 font-medium">Setor</th>
                    <th className="px-4 py-2 font-medium">Status</th>
                    <th className="px-4 py-2 font-medium">Último acesso</th>
                    <th className="px-4 py-2 font-medium">Desde</th>
                  </tr>
                </thead>
                <tbody>
                  {[...users]
                    .sort((a, b) => {
                      if (a.role !== b.role) return a.role === "owner" ? -1 : 1;
                      return (a.sector ?? "").localeCompare(b.sector ?? "");
                    })
                    .map((u) => {
                      const st =
                        STATUS_LABEL[u.status] ?? STATUS_LABEL.approved!;
                      return (
                        <tr key={u.email} className="border-b border-border/50">
                          <td className="px-4 py-2 font-medium">{u.email}</td>
                          <td className="px-4 py-2">
                            <Badge
                              variant={
                                u.role === "owner" ? "default" : "outline"
                              }
                              className="text-[10px]"
                            >
                              {u.role === "owner" ? "Admin global" : "Membro"}
                            </Badge>
                          </td>
                          <td className="px-4 py-2 text-xs text-muted-foreground">
                            {u.sector
                              ? SECTOR_LABELS[u.sector]
                              : u.role === "owner"
                                ? "Todos"
                                : "—"}
                          </td>
                          <td className="px-4 py-2">
                            <Badge variant={st.variant} className="text-[10px]">
                              {st.label}
                            </Badge>
                          </td>
                          <td className="px-4 py-2 text-xs text-muted-foreground">
                            {u.last_login_at
                              ? new Date(u.last_login_at).toLocaleString(
                                  "pt-BR",
                                )
                              : "nunca"}
                          </td>
                          <td className="px-4 py-2 text-xs text-muted-foreground">
                            {new Date(u.created_at).toLocaleDateString("pt-BR")}
                          </td>
                        </tr>
                      );
                    })}
                </tbody>
              </table>
            </div>
          )}
        </Block>
      </Section>
    </>
  );
}

/**
 * Owner-only invite codes panel. Only the SaaS owner (role `owner`) sees and
 * operates it. Generating binds the code to a sector; whoever signs up with
 * it lands DIRECTLY in that sector (the form selection is ignored) and is
 * auto-approved.
 */
function InviteCodesPanel({ codes }: { codes: InviteCode[] }) {
  const activeCount = codes.filter(
    (c) => inviteCodeStatus(c) === "active",
  ).length;

  return (
    <Section
      title="Códigos de convite"
      description="Exclusivo do dono do SaaS. Gere um código vinculado a um setor e entregue a quem for usar. Quem se cadastrar com ele entra direto no setor do código (a seleção do formulário é ignorada) e é aprovado automaticamente."
      className="pt-2"
    >
      <Block className="flex flex-col gap-4">
        <form
          action={createInviteCodeAction}
          className="flex flex-wrap items-end gap-3"
        >
          <label className="flex flex-col gap-1 text-xs">
            <span className="text-muted-foreground">Setor do código</span>
            <select
              name="sector"
              required
              defaultValue=""
              aria-label="Setor do código"
              className="h-9 rounded-md border border-input bg-transparent px-2 text-sm"
            >
              <option value="" disabled>
                Selecione
              </option>
              {ALL_SECTORS.map((s) => (
                <option key={s} value={s}>
                  {SECTOR_LABELS[s]}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-xs">
            <span className="text-muted-foreground">Rótulo (opcional)</span>
            <Input
              name="label"
              placeholder="ex.: Agência XPTO"
              className="h-9 w-48"
            />
          </label>
          <label className="flex flex-col gap-1 text-xs">
            <span className="text-muted-foreground">Usos</span>
            <Input
              name="max_uses"
              type="number"
              min={1}
              defaultValue={1}
              className="h-9 w-20"
            />
          </label>
          <label className="flex flex-col gap-1 text-xs">
            <span className="text-muted-foreground">Validade (dias)</span>
            <Input
              name="expires_days"
              type="number"
              min={1}
              placeholder="sem validade"
              className="h-9 w-32"
            />
          </label>
          <SubmitButton size="sm" pendingLabel="Gerando...">
            Gerar código
          </SubmitButton>
        </form>
        <p className="text-[11px] text-muted-foreground">
          Usos 1 = uso único. Deixe a validade vazia para não expirar. Revogar
          invalida na hora.
          {codes.length > 0
            ? ` ${activeCount} ativo(s) de ${codes.length}.`
            : ""}
        </p>

        {codes.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Nenhum código gerado ainda. Gere o primeiro acima.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b border-border bg-muted/30 text-left text-xs uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="px-3 py-2 font-medium">Código</th>
                  <th className="px-3 py-2 font-medium">Setor</th>
                  <th className="px-3 py-2 font-medium">Status</th>
                  <th className="px-3 py-2 font-medium">Usos</th>
                  <th className="px-3 py-2 font-medium">Rótulo</th>
                  <th className="px-3 py-2 font-medium">Validade</th>
                  <th className="px-3 py-2 font-medium">Ação</th>
                </tr>
              </thead>
              <tbody>
                {codes.map((c) => {
                  const status = inviteCodeStatus(c);
                  const badge = INVITE_STATUS[status];
                  return (
                    <tr key={c.code} className="border-b border-border/50">
                      <td className="px-3 py-2">
                        <div className="flex items-center gap-2">
                          <span className="num-tabular rounded bg-surface-muted px-1.5 py-0.5 font-mono text-xs text-foreground">
                            {c.code}
                          </span>
                          <CopyButton
                            value={c.code}
                            size="sm"
                            variant="ghost"
                          />
                        </div>
                      </td>
                      <td className="px-3 py-2">
                        <Badge variant="outline" className="text-[10px]">
                          {SECTOR_LABELS[c.sector]}
                        </Badge>
                      </td>
                      <td className="px-3 py-2">
                        <Badge variant={badge.variant} className="text-[10px]">
                          {badge.label}
                        </Badge>
                      </td>
                      <td className="px-3 py-2 font-mono text-xs text-muted-foreground">
                        {c.used_count}
                        {c.max_uses != null ? ` / ${c.max_uses}` : " / ∞"}
                      </td>
                      <td className="px-3 py-2 text-xs text-muted-foreground">
                        {c.label ?? "—"}
                      </td>
                      <td className="px-3 py-2 text-xs text-muted-foreground">
                        {c.expires_at
                          ? new Date(c.expires_at).toLocaleDateString("pt-BR")
                          : "sem validade"}
                      </td>
                      <td className="px-3 py-2">
                        {status === "revoked" ? (
                          <span className="text-xs text-muted-foreground">
                            —
                          </span>
                        ) : (
                          <form action={revokeInviteCodeAction}>
                            <input type="hidden" name="code" value={c.code} />
                            <SubmitButton
                              size="sm"
                              variant="ghost"
                              pendingLabel="..."
                            >
                              Revogar
                            </SubmitButton>
                          </form>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Block>
    </Section>
  );
}
