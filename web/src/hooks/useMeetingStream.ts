import { useEffect, useState } from "react";

export interface TranscriptLine { meetingId: string; speaker: string; text: string; ts: number; final: boolean; }
export interface Suggestion { meetingId: string; text: string; reason?: string; ts: number; }
export interface Alert { meetingId: string; kind: "objection" | "competitor" | "sentiment_dip"; text: string; quote?: string; ts: number; }
export interface Summary { meetingId: string; bullets: string[]; nextSteps: string[]; ts: number; }
export interface ResearchItem {
  meetingId: string;
  topic: string;
  question: string;
  answer: string;
  citations: { title: string; url: string }[];
  ts: number;
}

export interface MeetingStreamState {
  connected: boolean;
  transcript: TranscriptLine[];
  suggestions: Suggestion[];
  alerts: Alert[];
  summary: Summary | null;
  research: ResearchItem[];
}

export function useMeetingStream(meetingId: string | null): MeetingStreamState {
  const [state, setState] = useState<MeetingStreamState>({
    connected: false, transcript: [], suggestions: [], alerts: [], summary: null, research: [],
  });

  useEffect(() => {
    if (!meetingId) {
      setState({ connected: false, transcript: [], suggestions: [], alerts: [], summary: null, research: [] });
      return;
    }
    const es = new EventSource(`/api/meetings/${meetingId}/stream`);
    es.addEventListener("hello", () => setState((s) => ({ ...s, connected: true })));
    es.addEventListener("transcript", (e) => {
      const data = JSON.parse((e as MessageEvent).data) as TranscriptLine;
      setState((s) => ({ ...s, transcript: [...s.transcript, data].slice(-200) }));
    });
    es.addEventListener("suggestion", (e) => {
      const data = JSON.parse((e as MessageEvent).data) as Suggestion;
      setState((s) => ({ ...s, suggestions: [data, ...s.suggestions].slice(0, 20) }));
    });
    es.addEventListener("alert", (e) => {
      const data = JSON.parse((e as MessageEvent).data) as Alert;
      setState((s) => ({ ...s, alerts: [data, ...s.alerts].slice(0, 20) }));
    });
    es.addEventListener("summary", (e) => {
      const data = JSON.parse((e as MessageEvent).data) as Summary;
      setState((s) => ({ ...s, summary: data }));
    });
    es.addEventListener("research", (e) => {
      const data = JSON.parse((e as MessageEvent).data) as ResearchItem;
      setState((s) => ({ ...s, research: [data, ...s.research].slice(0, 12) }));
    });
    es.onerror = () => setState((s) => ({ ...s, connected: false }));
    return () => es.close();
  }, [meetingId]);

  return state;
}
