"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { ChatMessage, HimScope, NheEvent } from "@/lib/ai/types";
import { withBasePath } from "@/lib/base-path";

const THREAD_STORAGE_KEY = "mkd-nhe-thread-id";

export interface NheStatus {
  /** Overall state of the turn in progress. */
  phase: "idle" | "thinking" | "consulting" | "streaming";
  /** When phase=consulting, which scope HIM is investigating. */
  scope?: HimScope;
  /** Question sent to HIM (optional debug/transparency). */
  question?: string;
}

const newId = () =>
  typeof crypto !== "undefined" && crypto.randomUUID
    ? crypto.randomUUID()
    : String(Math.random()).slice(2);

/**
 * Hook that manages the NHE dock conversation.
 *
 * - Keeps the (visible) history and the streaming turn.
 * - Faz POST /api/nhe e parseia eventos SSE.
 * - Exposes `status` so the UI can show the "consulting the system..." pulse.
 */
export function useNheChat(opts: { pageContext?: string } = {}) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [status, setStatus] = useState<NheStatus>({ phase: "idle" });
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const assistantIdRef = useRef<string | null>(null);
  const threadIdRef = useRef<string | null>(null);

  // Initializes the threadId persisted in sessionStorage (scope: browser tab).
  useEffect(() => {
    if (typeof window === "undefined") return;
    let id = window.sessionStorage.getItem(THREAD_STORAGE_KEY);
    if (!id) {
      id = newId();
      window.sessionStorage.setItem(THREAD_STORAGE_KEY, id);
    }
    threadIdRef.current = id;
  }, []);

  const reset = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    assistantIdRef.current = null;
    setMessages([]);
    setStatus({ phase: "idle" });
    setError(null);
    if (typeof window !== "undefined") {
      window.sessionStorage.removeItem(THREAD_STORAGE_KEY);
    }
    threadIdRef.current = newId();
    if (typeof window !== "undefined" && threadIdRef.current) {
      window.sessionStorage.setItem(THREAD_STORAGE_KEY, threadIdRef.current);
    }
  }, []);

  const cancel = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    setStatus({ phase: "idle" });
  }, []);

  const send = useCallback(
    async (text: string) => {
      const trimmed = text.trim();
      if (!trimmed) return;

      setError(null);
      const userMsg: ChatMessage = {
        id: newId(),
        role: "user",
        content: trimmed,
        createdAt: Date.now(),
      };
      const assistantMsg: ChatMessage = {
        id: newId(),
        role: "assistant",
        content: "",
        createdAt: Date.now(),
      };
      assistantIdRef.current = assistantMsg.id;
      setMessages((prev) => [...prev, userMsg, assistantMsg]);
      setStatus({ phase: "thinking" });

      function handleEvent(event: NheEvent) {
        switch (event.type) {
          case "turn-start":
            setStatus({ phase: "thinking" });
            break;
          case "him-query":
            setStatus({
              phase: "consulting",
              scope: event.scope,
              question: event.question,
            });
            break;
          case "him-result":
            setStatus({ phase: "thinking" });
            break;
          case "nhe-delta": {
            setStatus((prev) =>
              prev.phase === "streaming" ? prev : { phase: "streaming" },
            );
            const id = assistantIdRef.current;
            if (!id) break;
            setMessages((prev) =>
              prev.map((m) =>
                m.id === id ? { ...m, content: m.content + event.text } : m,
              ),
            );
            break;
          }
          case "turn-end":
            setStatus({ phase: "idle" });
            break;
          case "error":
            setError(event.message);
            break;
        }
      }

      const controller = new AbortController();
      abortRef.current = controller;

      try {
        // withBasePath is mandatory: the browser resolves an absolute path
        // against the host root, and in production `/api/nhe` would land on
        // the neighbour app on port 3001 (legacy `^~ /api/` Nginx rewrite)
        // instead of this SaaS.
        const res = await fetch(withBasePath("/api/nhe"), {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            messages: [...(messagesRef.current ?? []), userMsg],
            pageContext: opts.pageContext,
            threadId: threadIdRef.current,
          }),
          signal: controller.signal,
        });
        if (!res.ok || !res.body) {
          throw new Error(`HTTP ${res.status}`);
        }

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });

          // SSE: blocks separated by a blank line; each line is "data: {...}".
          while (true) {
            const idx = buffer.indexOf("\n\n");
            if (idx === -1) break;
            const block = buffer.slice(0, idx);
            buffer = buffer.slice(idx + 2);
            for (const line of block.split("\n")) {
              if (!line.startsWith("data:")) continue;
              const json = line.slice(5).trim();
              if (!json) continue;
              try {
                const event = JSON.parse(json) as NheEvent;
                handleEvent(event);
              } catch {
                // ignore malformed chunks
              }
            }
          }
        }
      } catch (err) {
        if ((err as Error).name === "AbortError") return;
        setError(err instanceof Error ? err.message : "Falha ao consultar.");
      } finally {
        abortRef.current = null;
        setStatus({ phase: "idle" });
        assistantIdRef.current = null;
      }
    },
    [opts.pageContext],
  );

  // Keeps a ref of the current message state to send to the server without
  // relying on a stale closure.
  const messagesRef = useRef<ChatMessage[]>([]);
  messagesRef.current = messages;

  return { messages, status, error, send, cancel, reset };
}
