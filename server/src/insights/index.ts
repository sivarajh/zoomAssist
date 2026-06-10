import { ClaudeInsightProvider } from "./ClaudeInsightProvider.js";
import { MockInsightProvider } from "./MockInsightProvider.js";
import type { InsightProvider } from "./InsightProvider.js";

export function createInsightProvider(): InsightProvider {
  const which = (process.env.INSIGHTS ?? (process.env.ANTHROPIC_API_KEY ? "claude" : "mock")).toLowerCase();
  if (which === "claude") return new ClaudeInsightProvider();
  return new MockInsightProvider();
}

export type { InsightProvider };
