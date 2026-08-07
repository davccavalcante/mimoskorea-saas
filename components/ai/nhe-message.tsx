import type { ChatMessage } from "@/lib/ai/types";
import { cn } from "@/lib/utils";

/**
 * NHE dock message bubble.
 *
 * Style: minimalist. User on the right with primary fill; NHE on the left as
 * plain text with editorial typography. No heavy markdown.
 */
export function NheMessage({
  message,
  pending,
}: {
  message: ChatMessage;
  /** True while the assistant message is still streaming (empty). */
  pending?: boolean;
}) {
  const isUser = message.role === "user";
  return (
    <div
      className={cn(
        "mkd-enter flex w-full",
        isUser ? "justify-end" : "justify-start",
      )}
    >
      <div
        className={cn(
          "max-w-[85%] whitespace-pre-wrap text-[13px] leading-relaxed",
          isUser
            ? "rounded-2xl rounded-br-md bg-primary px-3 py-2 text-primary-foreground"
            : "text-foreground",
        )}
      >
        {pending && !message.content ? (
          <span
            role="status"
            className="inline-flex items-center gap-1 text-muted-foreground"
            aria-label="Pensando"
          >
            <Dot delay="0ms" />
            <Dot delay="160ms" />
            <Dot delay="320ms" />
          </span>
        ) : (
          message.content
        )}
      </div>
    </div>
  );
}

function Dot({ delay }: { delay: string }) {
  return (
    <span
      className="block h-1 w-1 rounded-full bg-current"
      style={{
        animation: "mkd-pulse 1.2s ease-in-out infinite",
        animationDelay: delay,
      }}
    />
  );
}
