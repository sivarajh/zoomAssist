import Anthropic from "@anthropic-ai/sdk";
import { bus, Topics, type InsightPayload } from "../bus.js";
import type { TranscriptEvent, ResearchItem } from "../types.js";

const MODEL = process.env.ANTHROPIC_MODEL ?? "claude-sonnet-4-6";
const RESEARCH_INTERVAL_MS = 25_000;
const WINDOW_MS = 180_000;

interface State {
  transcript: TranscriptEvent[];
  unsubscribe: () => void;
  timer: NodeJS.Timeout;
  inFlight: boolean;
  recentTopics: Set<string>;
}

const states = new Map<string, State>();
let client: Anthropic | null = null;
function getClient(): Anthropic | null {
  if (!process.env.ANTHROPIC_API_KEY) return null;
  if (!client) client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
  return client;
}

function formatTranscript(events: TranscriptEvent[]): string {
  return events.map((e) => `${e.speaker}: ${e.text}`).join("\n");
}

const SYSTEM = `You are a real-time research copilot for a sales/customer call.
Listen to the rolling transcript. Identify external-world topics that the rep would benefit
from knowing about RIGHT NOW — proper nouns, organizations, named laws/regulations/acts,
products, public events, market news, public stances of named companies, etc.

For each promising topic, use the web_search tool to find current, authoritative info,
then answer in 1-3 sentences. Always include sources.

Skip topics already covered in PREVIOUSLY_COVERED.
If nothing new warrants research, return an empty items array.

Output your final response as exactly one fenced JSON code block:

\`\`\`json
{
  "items": [
    {
      "topic": "short label, max 6 words",
      "question": "what the rep wants to know",
      "answer": "1-3 sentence grounded answer",
      "citations": [{ "title": "page title", "url": "https://..." }]
    }
  ]
}
\`\`\``;

function extractJson(text: string): { items?: Array<{ topic: string; question: string; answer: string; citations?: { title: string; url: string }[] }> } | null {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  const raw = fenced ? fenced[1] : text;
  const start = raw.indexOf("{");
  const end = raw.lastIndexOf("}");
  if (start === -1 || end === -1) return null;
  try { return JSON.parse(raw.slice(start, end + 1)); } catch { return null; }
}

async function runResearch(meetingId: string, s: State) {
  if (s.inFlight) return;
  const recent = s.transcript.filter((e) => e.ts >= Date.now() - WINDOW_MS);
  if (recent.length < 2) return;
  const c = getClient();
  if (!c) return;
  s.inFlight = true;
  try {
    const userContent = [
      `TRANSCRIPT WINDOW:`,
      formatTranscript(recent),
      ``,
      `PREVIOUSLY_COVERED: ${[...s.recentTopics].join(", ") || "(none)"}`,
      ``,
      `Identify up to 2 high-value research items. Use web_search before answering.`,
    ].join("\n");

    const msg = await c.messages.create({
      model: MODEL,
      max_tokens: 1500,
      system: SYSTEM,
      tools: [{ type: "web_search_20250305", name: "web_search", max_uses: 3 } as unknown as Anthropic.Tool],
      messages: [{ role: "user", content: userContent }],
    });

    const finalText = msg.content
      .filter((b): b is Anthropic.TextBlock => b.type === "text")
      .map((b) => b.text)
      .join("\n");
    const parsed = extractJson(finalText);
    if (!parsed?.items?.length) return;

    for (const item of parsed.items) {
      const key = item.topic.toLowerCase().trim();
      if (s.recentTopics.has(key)) continue;
      s.recentTopics.add(key);
      const data: ResearchItem = {
        meetingId,
        topic: item.topic,
        question: item.question,
        answer: item.answer,
        citations: (item.citations ?? []).slice(0, 5),
        ts: Date.now(),
      };
      bus.publish<InsightPayload>(Topics.insight(meetingId), { kind: "research", data });
    }
  } catch (err) {
    console.error("[research] error", err instanceof Error ? err.message : err);
  } finally {
    s.inFlight = false;
  }
}

export function startResearchWorker(meetingId: string) {
  if (states.has(meetingId)) return;
  const state: State = {
    transcript: [],
    unsubscribe: () => {},
    inFlight: false,
    recentTopics: new Set(),
    timer: setInterval(() => runResearch(meetingId, state), RESEARCH_INTERVAL_MS),
  };
  state.unsubscribe = bus.subscribe<TranscriptEvent>(Topics.transcript(meetingId), (evt) => {
    if (evt.final) state.transcript.push(evt);
  });
  states.set(meetingId, state);
}

export function stopResearchWorker(meetingId: string) {
  const s = states.get(meetingId);
  if (!s) return;
  s.unsubscribe();
  clearInterval(s.timer);
  states.delete(meetingId);
}
