import type { Metadata } from "next";
import { connection } from "next/server";
import { IntegrationEmpty } from "@/components/layout/integration-empty";
import { PageHeader } from "@/components/layout/page-header";
import { Block, Section } from "@/components/layout/section";
import { Badge } from "@/components/ui/badge";
import { SubmitButton } from "@/components/ui/submit-button";
import { ALL_SECTORS, SECTOR_LABELS } from "@/lib/auth/sectors";
import { getSession } from "@/lib/auth/server";
import { readUsers } from "@/lib/auth/users";
import type { Sector, UserEntry } from "@/lib/state/types";
import {
  approveUserAction,
  changeSectorAction,
  rejectUserAction,
} from "./actions";

export const metadata: Metadata = { title: "Usuários" };

export default async function SettingsUsersPage() {
  await connection();
  const [session, users] = await Promise.all([getSession(), readUsers()]);
  const isOwner = session?.role === "owner";

  const pending = users.filter((u) => u.status === "pending");
  const approved = users.filter((u) => u.status === "approved");
  const rejected = users.filter((u) => u.status === "rejected");

  return (
    <>
      <PageHeader
        eyebrow="Configurações › Usuários"
        title="Usuários e setores"
        description="Cadastros chegam como pendentes. Só o administrador global aprova e define o setor (Marketing, Vendas, Análise, Logística, Administração), podendo reatribuir a qualquer momento."
        meta={
          <Badge variant="secondary" className="text-xs">
            {pending.length} pendente(s)
          </Badge>
        }
      />

      {!isOwner ? (
        <Section className="pt-4">
          <Block tone="muted" className="text-sm text-muted-foreground">
            Apenas o administrador global gerencia usuários. Esta tela é somente
            leitura para o seu setor.
          </Block>
        </Section>
      ) : null}

      {/* PENDENTES */}
      <Section
        title={`Aguardando aprovação (${pending.length})`}
        className="pt-4"
      >
        {pending.length === 0 ? (
          <Block tone="muted" className="text-sm text-muted-foreground">
            Nenhum cadastro pendente.
          </Block>
        ) : (
          <div className="flex flex-col gap-3">
            {pending.map((u) => (
              <PendingCard key={u.email} user={u} canManage={isOwner} />
            ))}
          </div>
        )}
      </Section>

      {/* APROVADOS */}
      <Section title={`Aprovados (${approved.length})`} className="pt-2">
        <Block padded={false} className="overflow-hidden">
          {approved.length === 0 ? (
            <IntegrationEmpty
              channels={["data/state/users.yaml"]}
              message="Nenhum usuário aprovado ainda."
              className="border-0 py-12"
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="border-b border-border bg-muted/30 text-left text-xs uppercase tracking-wide text-muted-foreground">
                  <tr>
                    <th className="px-4 py-2 font-medium">E-mail</th>
                    <th className="px-4 py-2 font-medium">Setor</th>
                    <th className="px-4 py-2 font-medium">Papel</th>
                    <th className="px-4 py-2 font-medium">Último login</th>
                    {isOwner ? (
                      <th className="px-4 py-2 font-medium">
                        Reatribuir setor
                      </th>
                    ) : null}
                  </tr>
                </thead>
                <tbody>
                  {approved.map((u) => (
                    <tr key={u.email} className="border-b border-border/50">
                      <td className="px-4 py-2 font-mono text-xs">{u.email}</td>
                      <td className="px-4 py-2">
                        <Badge variant="secondary" className="text-xs">
                          {u.sector ? SECTOR_LABELS[u.sector] : "—"}
                        </Badge>
                      </td>
                      <td className="px-4 py-2 text-xs text-muted-foreground">
                        {u.role}
                      </td>
                      <td className="px-4 py-2 text-xs text-muted-foreground">
                        {u.last_login_at
                          ? new Date(u.last_login_at).toLocaleString("pt-BR")
                          : "—"}
                      </td>
                      {isOwner ? (
                        <td className="px-4 py-2">
                          <form
                            action={changeSectorAction}
                            className="flex items-center gap-2"
                          >
                            <input type="hidden" name="email" value={u.email} />
                            <SectorSelect
                              name="sector"
                              defaultValue={u.sector}
                            />
                            <SubmitButton
                              size="sm"
                              variant="outline"
                              pendingLabel="..."
                            >
                              Trocar
                            </SubmitButton>
                          </form>
                        </td>
                      ) : null}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Block>
      </Section>

      {/* RECUSADOS */}
      {rejected.length > 0 ? (
        <Section title={`Recusados (${rejected.length})`} className="pt-2">
          <Block padded={false} className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <tbody>
                  {rejected.map((u) => (
                    <tr key={u.email} className="border-b border-border/50">
                      <td className="px-4 py-2 font-mono text-xs">{u.email}</td>
                      <td className="px-4 py-2 text-xs text-muted-foreground">
                        pediu{" "}
                        {u.requested_sector
                          ? SECTOR_LABELS[u.requested_sector]
                          : "—"}
                      </td>
                      {isOwner ? (
                        <td className="px-4 py-2">
                          <form
                            action={approveUserAction}
                            className="flex items-center gap-2"
                          >
                            <input type="hidden" name="email" value={u.email} />
                            <SectorSelect
                              name="sector"
                              defaultValue={u.requested_sector}
                            />
                            <SubmitButton
                              size="sm"
                              variant="outline"
                              pendingLabel="..."
                            >
                              Reativar
                            </SubmitButton>
                          </form>
                        </td>
                      ) : null}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Block>
        </Section>
      ) : null}
    </>
  );
}

function PendingCard({
  user,
  canManage,
}: {
  user: UserEntry;
  canManage: boolean;
}) {
  return (
    <Block className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
      <div className="flex flex-col gap-1">
        <span className="font-mono text-sm">{user.email}</span>
        <span className="text-xs text-muted-foreground">
          Pediu{" "}
          <span className="font-medium text-foreground">
            {user.requested_sector ? SECTOR_LABELS[user.requested_sector] : "—"}
          </span>
          {user.verification_code ? (
            <>
              {" · código "}
              <span className="num-tabular rounded bg-surface-muted px-1.5 py-0.5 font-mono text-foreground">
                {user.verification_code}
              </span>
            </>
          ) : null}
          {user.requested_at
            ? ` · ${new Date(user.requested_at).toLocaleString("pt-BR")}`
            : ""}
        </span>
      </div>
      {canManage ? (
        <div className="flex flex-wrap items-center gap-2">
          <form action={approveUserAction} className="flex items-center gap-2">
            <input type="hidden" name="email" value={user.email} />
            <SectorSelect name="sector" defaultValue={user.requested_sector} />
            <SubmitButton size="sm" pendingLabel="Aprovando...">
              Aprovar
            </SubmitButton>
          </form>
          <form action={rejectUserAction}>
            <input type="hidden" name="email" value={user.email} />
            <SubmitButton size="sm" variant="ghost" pendingLabel="...">
              Recusar
            </SubmitButton>
          </form>
        </div>
      ) : null}
    </Block>
  );
}

function SectorSelect({
  name,
  defaultValue,
}: {
  name: string;
  defaultValue?: Sector | undefined;
}) {
  return (
    <select
      name={name}
      defaultValue={defaultValue ?? ""}
      required
      aria-label="Setor"
      className="h-9 rounded-md border border-input bg-transparent px-2 text-xs"
    >
      <option value="" disabled>
        Setor
      </option>
      {ALL_SECTORS.map((s) => (
        <option key={s} value={s}>
          {SECTOR_LABELS[s]}
        </option>
      ))}
    </select>
  );
}
