import Anthropic from "@anthropic-ai/sdk";
import { bus, Topics, type InsightPayload } from "../bus.js";
import type { TranscriptEvent, Alert, Suggestion, Summary } from "../types.js";
import { getMeetingContext } from "../crm/resolve.js";
import { SYSTEM_PROMPT, FAST_INSTRUCTIONS, SUMMARY_INSTRUCTIONS, buildCrmContextBlock } from "./prompts.js";

const MODEL = process.env.ANTHROPIC_MODEL ?? "claude-sonnet-4-6";
const FAST_INTERVAL_MS = 5_000;
const SUMMARY_INTERVAL_MS = 60_000;
const WINDOW_MS = 120_000;

interface MeetingState {
  transcript: TranscriptEvent[];
  lastFast: number;
  lastSummary: number;
  fastInFlight: boolean;
  summaryInFlight: boolean;
  fastTimer?: NodeJS.Timeout;
  summaryTimer?: NodeJS.Timeout;
  unsubscribe: () => void;
}

const states = new Map<string, MeetingState>();
let client: Anthropic | null = null;
function getClient(): Anthropic | null {
  if (!process.env.ANTHROPIC_API_KEY) return null;
  if (!client) client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
  return client;
}

function formatTranscript(events: TranscriptEvent[]): string {
  return events.map((e) => `[${new Date(e.ts).toISOString().slice(11, 19)}] ${e.speaker}: ${e.text}`).join("\n");
}

function extractJson(text: string): unknown {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  const raw = fenced ? fenced[1] : text;
  const start = raw.indexOf("{");
  const end = raw.lastIndexOf("}");
  if (start === -1 || end === -1) return null;
  try { return JSON.parse(raw.slice(start, end + 1)); } catch { return null; }
}

async function runFast(meetingId: string, s: MeetingState) {
  if (s.fastInFlight) return;
  const recent = s.transcript.filter((e) => e.ts >= Date.now() - WINDOW_MS);
  if (recent.length === 0) return;
  const c = getClient();
  if (!c) return;
  s.fastInFlight = true;
  try {
    const ctx = getMeetingContext(meetingId);
    const msg = await c.messages.create({
      model: MODEL,
      max_tokens: 600,
      system: [
        { type: "text", text: SYSTEM_PROMPT, cache_control: { type: "ephemeral" } },
        { type: "text", text: `CRM CONTEXT:\n${buildCrmContextBlock(ctx)}`, cache_control: { type: "ephemeral" } },
      ] as unknown as Anthropic.TextBlockParam[],
      messages: [
        {
          role: "user",
          content: `Transcript window (most recent first at bottom):\n${formatTranscript(recent)}\n\n${FAST_INSTRUCTIONS}`,
        },
      ],
    });
    const text = msg.content.map((b) => (b.type === "text" ? b.text : "")).join("");
    const parsed = extractJson(text) as { suggestions?: Array<{ text: string; reason?: string }>; alerts?: Array<Omit<Alert, "meetingId" | "ts">> } | null;
    if (parsed) {
      const now = Date.now();
      for (const sug of parsed.suggestions ?? []) {
        const data: Suggestion = { meetingId, text: sug.text, reason: sug.reason, ts: now };
        bus.publish<InsightPayload>(Topics.insight(meetingId), { kind: "suggestion", data });
      }
      for (const a of parsed.alerts ?? []) {
        const data: Alert = { meetingId, kind: a.kind, text: a.text, quote: a.quote, ts: now };
        bus.publish<InsightPayload>(Topics.insight(meetingId), { kind: "alert", data });
      }
    }
  } catch (err) {
    console.error("[insights] fast loop error", err);
  } finally {
    s.fastInFlight = false;
    s.lastFast = Date.now();
  }
}

async function runSummary(meetingId: string, s: MeetingState) {
  if (s.summaryInFlight) return;
  if (s.transcript.length === 0) return;
  const c = getClient();
  if (!c) return;
  s.summaryInFlight = true;
  try {
    const ctx = getMeetingContext(meetingId);
    const msg = await c.messages.create({
      model: MODEL,
      max_tokens: 800,
      system: [
        { type: "text", text: SYSTEM_PROMPT, cache_control: { type: "ephemeral" } },
        { type: "text", text: `CRM CONTEXT:\n${buildCrmContextBlock(ctx)}`, cache_control: { type: "ephemeral" } },
      ] as unknown as Anthropic.TextBlockParam[],
      messages: [
        {
          role: "user",
          content: `Full transcript so far:\n${formatTranscript(s.transcript)}\n\n${SUMMARY_INSTRUCTIONS}`,
        },
      ],
    });
    const text = msg.content.map((b) => (b.type === "text" ? b.text : "")).join("");
    const parsed = extractJson(text) as { bullets?: string[]; nextSteps?: string[] } | null;
    if (parsed) {
      const data: Summary = {
        meetingId,
        bullets: parsed.bullets ?? [],
        nextSteps: parsed.nextSteps ?? [],
        ts: Date.now(),
      };
      bus.publish<InsightPayload>(Topics.insight(meetingId), { kind: "summary", data });
    }
  } catch (err) {
    console.error("[insights] summary loop error", err);
  } finally {
    s.summaryInFlight = false;
    s.lastSummary = Date.now();
  }
}

export function startMeetingWorker(meetingId: string) {
  if (states.has(meetingId)) return;
  const state: MeetingState = {
    transcript: [],
    lastFast: 0,
    lastSummary: 0,
    fastInFlight: false,
    summaryInFlight: false,
    unsubscribe: () => {},
  };
  state.unsubscribe = bus.subscribe<TranscriptEvent>(Topics.transcript(meetingId), (evt) => {
    if (evt.final) state.transcript.push(evt);
  });
  state.fastTimer = setInterval(() => runFast(meetingId, state), FAST_INTERVAL_MS);
  state.summaryTimer = setInterval(() => runSummary(meetingId, state), SUMMARY_INTERVAL_MS);
  states.set(meetingId, state);
}

export function stopMeetingWorker(meetingId: string) {
  const s = states.get(meetingId);
  if (!s) return;
  s.unsubscribe();
  if (s.fastTimer) clearInterval(s.fastTimer);
  if (s.summaryTimer) clearInterval(s.summaryTimer);
  states.delete(meetingId);
}
