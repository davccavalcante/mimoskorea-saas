/**
 * Smoke test — xAI failover when Gemini fails.
 *
 * How to run:
 *   GEMINI_API_KEY=invalid_key XAI_API_KEY=$XAI_API_KEY \
 *     node --experimental-strip-types scripts/test-failover.ts
 *
 * Expected result: prints "OK xAI failover: <preview>" if Grok answers even
 * with Gemini broken. Fails (exit != 0) if xAI does not work either.
 */

import { chatCompletion } from "../lib/integrations/xai/client.ts";

async function main() {
  if (!process.env.XAI_API_KEY) {
    console.error("ERROR: XAI_API_KEY not configured — cannot test failover.");
    process.exit(1);
  }

  console.log("-> Calling xAI Grok directly (smoke test)...");
  try {
    const result = await chatCompletion({
      messages: [
        {
          role: "system",
          content:
            "Você é um assistente sucinto. Responda em 1 frase em pt-BR.",
        },
        { role: "user", content: "Diga que está tudo OK." },
      ],
      maxTokens: 80,
      temperature: 0.2,
    });
    const preview = result.text.trim().slice(0, 200).replace(/\n+/g, " ");
    console.log(`OK xAI failover: ${preview}`);
    if (result.usage) {
      console.log(
        `   tokens: ${result.usage.prompt_tokens} prompt + ${result.usage.completion_tokens} completion = ${result.usage.total_tokens}`,
      );
    }
    process.exit(0);
  } catch (err) {
    console.error(
      "ERROR: xAI failed:",
      err instanceof Error ? err.message : err,
    );
    process.exit(1);
  }
}

main();
