import { cn } from "@/lib/utils";

/**
 * Live diagram of the MKD intelligence architecture.
 *
 *  You ──▶ NHE ──▶ HIM ──▶ Tools
 *          ◀──     ◀──
 *
 * - Green lines (--live)        = the single user ↔ NHE channel
 * - Violet lines (--highlight)  = internal NHE ↔ HIM ↔ tools queries
 * - "Pulses" = particles running along the lines (pure CSS via mkd-flow)
 *
 * The SVG scales fluidly (preserveAspectRatio) and honours prefers-reduced-motion.
 */

const TOOL_LABELS = [
  "catálogo",
  "vendas",
  "marketing",
  "financeiro",
  "logística",
  "sistema",
] as const;

type Props = { className?: string };

export function ArchitectureDiagram({ className }: Props) {
  // Coordinates of the 3 main nodes (in the 720x340 viewBox)
  const userX = 90;
  const nheX = 280;
  const himX = 470;
  const centerY = 170;

  // Tools grid (right side)
  const toolBaseX = 600;
  const toolStartY = 60;
  const toolHeight = 38;
  const toolGap = 8;

  return (
    <div
      className={cn(
        "relative w-full overflow-hidden rounded-lg border border-border bg-surface-muted",
        className,
      )}
    >
      <svg
        viewBox="0 0 720 340"
        preserveAspectRatio="xMidYMid meet"
        className="block w-full h-auto"
        role="img"
        aria-label="Arquitetura: Você fala com NHE, NHE consulta HIM, HIM lê as ferramentas do sistema"
      >
        <defs>
          {/* Hatched background pattern, identical to bg-hatch */}
          <pattern
            id="nhe-hatch"
            width="6"
            height="6"
            patternTransform="rotate(45)"
            patternUnits="userSpaceOnUse"
          >
            <line
              x1="0"
              y1="0"
              x2="0"
              y2="6"
              stroke="var(--border)"
              strokeWidth="1"
              opacity="0.5"
            />
          </pattern>
        </defs>

        <rect width="720" height="340" fill="url(#nhe-hatch)" opacity="0.4" />

        {/* ========== Lines (You <-> NHE channel in green) ========== */}
        <line
          x1={userX + 50}
          y1={centerY - 8}
          x2={nheX - 50}
          y2={centerY - 8}
          stroke="var(--border)"
          strokeWidth="1.5"
        />
        <line
          x1={userX + 50}
          y1={centerY - 8}
          x2={nheX - 50}
          y2={centerY - 8}
          stroke="var(--live)"
          strokeWidth="2"
          className="mkd-flow"
          style={{ ["--mkd-flow-len" as string]: "180" }}
        />
        <line
          x1={nheX - 50}
          y1={centerY + 8}
          x2={userX + 50}
          y2={centerY + 8}
          stroke="var(--border)"
          strokeWidth="1.5"
        />
        <line
          x1={nheX - 50}
          y1={centerY + 8}
          x2={userX + 50}
          y2={centerY + 8}
          stroke="var(--live)"
          strokeWidth="2"
          className="mkd-flow"
          style={{
            ["--mkd-flow-len" as string]: "180",
            animationDelay: "1.2s",
          }}
        />

        {/* ========== NHE <-> HIM lines (violet) ========== */}
        <line
          x1={nheX + 50}
          y1={centerY - 8}
          x2={himX - 50}
          y2={centerY - 8}
          stroke="var(--border)"
          strokeWidth="1.5"
          strokeDasharray="3 3"
        />
        <line
          x1={nheX + 50}
          y1={centerY - 8}
          x2={himX - 50}
          y2={centerY - 8}
          stroke="var(--highlight)"
          strokeWidth="2"
          className="mkd-flow"
          style={{
            ["--mkd-flow-len" as string]: "180",
            animationDelay: "0.4s",
          }}
        />
        <line
          x1={himX - 50}
          y1={centerY + 8}
          x2={nheX + 50}
          y2={centerY + 8}
          stroke="var(--border)"
          strokeWidth="1.5"
          strokeDasharray="3 3"
        />
        <line
          x1={himX - 50}
          y1={centerY + 8}
          x2={nheX + 50}
          y2={centerY + 8}
          stroke="var(--highlight)"
          strokeWidth="2"
          className="mkd-flow"
          style={{
            ["--mkd-flow-len" as string]: "180",
            animationDelay: "1.6s",
          }}
        />

        {/* ========== HIM -> Tools lines (violet, curved) ========== */}
        {TOOL_LABELS.map((_, i) => {
          const ty = toolStartY + (toolHeight + toolGap) * i + toolHeight / 2;
          const d = `M ${himX + 50} ${centerY} C ${himX + 95} ${centerY}, ${toolBaseX - 30} ${ty}, ${toolBaseX} ${ty}`;
          return (
            <g key={i}>
              <path
                d={d}
                fill="none"
                stroke="var(--border)"
                strokeWidth="1"
                strokeDasharray="2 3"
              />
              <path
                d={d}
                fill="none"
                stroke="var(--highlight)"
                strokeWidth="1.5"
                className="mkd-flow"
                style={{
                  ["--mkd-flow-len" as string]: "160",
                  animationDelay: `${i * 0.18}s`,
                }}
              />
            </g>
          );
        })}

        {/* ========== Node: You ========== */}
        <g>
          <rect
            x={userX - 50}
            y={centerY - 30}
            width="100"
            height="60"
            rx="10"
            fill="var(--foreground)"
          />
          <text
            x={userX}
            y={centerY - 4}
            textAnchor="middle"
            fontSize="11"
            fill="var(--background)"
            opacity="0.6"
            fontFamily="var(--font-sans)"
          >
            01
          </text>
          <text
            x={userX}
            y={centerY + 14}
            textAnchor="middle"
            fontSize="14"
            fontWeight="600"
            fill="var(--background)"
            fontFamily="var(--font-sans)"
          >
            Você
          </text>
        </g>

        {/* ========== Node: NHE ========== */}
        <g>
          <rect
            x={nheX - 50}
            y={centerY - 30}
            width="100"
            height="60"
            rx="10"
            fill="var(--card)"
            stroke="var(--foreground)"
            strokeWidth="1.5"
          />
          {/* Live dot */}
          <circle cx={nheX - 36} cy={centerY - 16} r="3" fill="var(--live)" />
          <text
            x={nheX}
            y={centerY - 4}
            textAnchor="middle"
            fontSize="11"
            fill="var(--muted-foreground)"
            fontFamily="var(--font-sans)"
          >
            agente
          </text>
          <text
            x={nheX}
            y={centerY + 14}
            textAnchor="middle"
            fontSize="14"
            fontWeight="600"
            fill="var(--foreground)"
            fontFamily="var(--font-sans)"
          >
            NHE
          </text>
        </g>

        {/* ========== Node: HIM ========== */}
        <g>
          <rect
            x={himX - 50}
            y={centerY - 30}
            width="100"
            height="60"
            rx="10"
            fill="var(--card)"
            stroke="var(--foreground)"
            strokeWidth="1.5"
          />
          <circle
            cx={himX - 36}
            cy={centerY - 16}
            r="3"
            fill="var(--highlight)"
          />
          <text
            x={himX}
            y={centerY - 4}
            textAnchor="middle"
            fontSize="11"
            fill="var(--muted-foreground)"
            fontFamily="var(--font-sans)"
          >
            motor
          </text>
          <text
            x={himX}
            y={centerY + 14}
            textAnchor="middle"
            fontSize="14"
            fontWeight="600"
            fill="var(--foreground)"
            fontFamily="var(--font-sans)"
          >
            HIM
          </text>
        </g>

        {/* ========== Tools column ========== */}
        {TOOL_LABELS.map((label, i) => {
          const ty = toolStartY + (toolHeight + toolGap) * i;
          return (
            <g key={label}>
              <rect
                x={toolBaseX}
                y={ty}
                width="90"
                height={toolHeight}
                rx="6"
                fill="var(--card)"
                stroke="var(--border)"
                strokeWidth="1"
              />
              <circle
                cx={toolBaseX + 12}
                cy={ty + toolHeight / 2}
                r="2.5"
                fill="var(--highlight)"
                opacity="0.7"
              />
              <text
                x={toolBaseX + 22}
                y={ty + toolHeight / 2 + 4}
                fontSize="11"
                fill="var(--foreground)"
                fontFamily="var(--font-sans)"
              >
                {label}
              </text>
            </g>
          );
        })}

        {/* ========== Channel captions ========== */}
        <text
          x={(userX + nheX) / 2}
          y={centerY - 38}
          textAnchor="middle"
          fontSize="10"
          fill="var(--muted-foreground)"
          fontFamily="var(--font-sans)"
          letterSpacing="0.08em"
        >
          CANAL ÚNICO
        </text>
        <text
          x={(nheX + himX) / 2}
          y={centerY - 38}
          textAnchor="middle"
          fontSize="10"
          fill="var(--muted-foreground)"
          fontFamily="var(--font-sans)"
          letterSpacing="0.08em"
        >
          CONSULTA INTERNA
        </text>
        <text
          x={toolBaseX + 45}
          y={toolStartY - 12}
          textAnchor="middle"
          fontSize="10"
          fill="var(--muted-foreground)"
          fontFamily="var(--font-sans)"
          letterSpacing="0.08em"
        >
          FERRAMENTAS
        </text>
      </svg>
    </div>
  );
}
