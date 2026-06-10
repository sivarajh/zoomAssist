import { bus, Topics, type InsightPayload } from "../bus.js";
import type { TranscriptEvent, Suggestion, Alert, Summary } from "../types.js";
import type { InsightProvider } from "./InsightProvider.js";

interface Rule {
  match: RegExp;
  alert?: Omit<Alert, "meetingId" | "ts" | "quote">;
  suggestion?: Omit<Suggestion, "meetingId" | "ts">;
}

const RULES: Rule[] = [
  {
    match: /\b(too expensive|cost too much|pricing|price)\b/i,
    alert: { kind: "objection", text: "Price objection raised" },
    suggestion: {
      text: "Reframe on value per active user, not seat count. Offer the Q1 tiered plan.",
      reason: "Prospect surfaced pricing concern.",
    },
  },
  {
    match: /\b(frustrat|disappoint|annoying|not working|broken)\b/i,
    alert: { kind: "sentiment_dip", text: "Negative sentiment detected" },
    suggestion: {
      text: "Acknowledge the friction explicitly and offer to schedule a working session.",
      reason: "Tone shift toward frustration.",
    },
  },
  {
    match: /\b(globex|competitor|other vendor|alternative)\b/i,
    alert: { kind: "competitor", text: "Competitor mentioned" },
    suggestion: {
      text: "Pivot to two differentiators: export API throughput and audit-grade SSO.",
      reason: "Competitor reference; prospect comparing options.",
    },
  },
  {
    match: /\b(sso|single sign[- ]on|saml|okta)\b/i,
    suggestion: {
      text: "Mention the SSO ticket already in their account — confirms responsiveness.",
      reason: "SSO came up; there is an open ticket on this account.",
    },
  },
  {
    match: /\b(end of month|by friday|deadline|need to decide)\b/i,
    suggestion: {
      text: "Confirm decision criteria and offer a same-week proposal review.",
      reason: "Timing pressure indicated.",
    },
  },
];

interface State {
  unsubscribe: () => void;
  transcript: TranscriptEvent[];
  emittedKeys: Set<string>;
  summaryTimer: NodeJS.Timeout;
}

export class MockInsightProvider implements InsightProvider {
  private states = new Map<string, State>();

  start(meetingId: string): void {
    if (this.states.has(meetingId)) return;
    const state: State = {
      transcript: [],
      emittedKeys: new Set(),
      unsubscribe: () => {},
      summaryTimer: setInterval(() => this.emitSummary(meetingId), 30_000),
    };
    state.unsubscribe = bus.subscribe<TranscriptEvent>(Topics.transcript(meetingId), (evt) => {
      state.transcript.push(evt);
      this.evaluate(meetingId, evt, state);
    });
    this.states.set(meetingId, state);
    setTimeout(() => this.emitSummary(meetingId), 12_000);
  }

  stop(meetingId: string): void {
    const s = this.states.get(meetingId);
    if (!s) return;
    s.unsubscribe();
    clearInterval(s.summaryTimer);
    this.states.delete(meetingId);
  }

  private evaluate(meetingId: string, evt: TranscriptEvent, state: State) {
    for (const rule of RULES) {
      if (!rule.match.test(evt.text)) continue;
      const key = `${rule.match.source}`;
      if (state.emittedKeys.has(key)) continue;
      state.emittedKeys.add(key);
      const now = Date.now();
      if (rule.alert) {
        const data: Alert = { meetingId, kind: rule.alert.kind, text: rule.alert.text, quote: evt.text, ts: now };
        bus.publish<InsightPayload>(Topics.insight(meetingId), { kind: "alert", data });
      }
      if (rule.suggestion) {
        // Stagger suggestion slightly so it visually follows the alert
        setTimeout(() => {
          const data: Suggestion = {
            meetingId,
            text: rule.suggestion!.text,
            reason: rule.suggestion!.reason,
            ts: Date.now(),
          };
          bus.publish<InsightPayload>(Topics.insight(meetingId), { kind: "suggestion", data });
        }, 600);
      }
    }
  }

  private emitSummary(meetingId: string) {
    const s = this.states.get(meetingId);
    if (!s || s.transcript.length === 0) return;
    const text = s.transcript.map((t) => t.text).join(" ");
    const bullets: string[] = [];
    const nextSteps: string[] = [];
    if (/sso|single sign-on/i.test(text)) bullets.push("Prospect is mid-rollout of SSO and feeling the pain.");
    if (/expensive|pricing|price/i.test(text)) bullets.push("Pricing flagged as the main objection.");
    if (/dashboard|export api/i.test(text)) bullets.push("Active usage is concentrated in dashboards and export API.");
    if (/workflow|frustrat/i.test(text)) bullets.push("Workflow features tried but rated frustrating.");
    if (/globex|competitor/i.test(text)) bullets.push("Evaluating Globex as an alternative.");
    if (/end of month|deadline|decide/i.test(text)) bullets.push("Decision needed by end of month.");
    if (bullets.length === 0) bullets.push(`Conversation in progress (${s.transcript.length} utterances).`);

    if (/pricing|expensive/i.test(text)) nextSteps.push("Send Q1 tiered pricing tailored to their usage.");
    if (/sso/i.test(text)) nextSteps.push("Loop solutions engineer into the open SSO ticket.");
    if (/globex|competitor/i.test(text)) nextSteps.push("Share competitive one-pager vs Globex.");
    if (/end of month|deadline/i.test(text)) nextSteps.push("Propose proposal-review slot this week.");

    const summary: Summary = { meetingId, bullets, nextSteps, ts: Date.now() };
    bus.publish<InsightPayload>(Topics.insight(meetingId), { kind: "summary", data: summary });
  }
}
