export interface MeetingStarted {
  meetingId: string;
  topic?: string;
  hostEmail: string;
  participants: { name: string; email?: string; role?: "host" | "rep" | "prospect" }[];
  startedAt: number;
}

export interface MeetingStopped {
  meetingId: string;
  stoppedAt: number;
}

export interface AudioFrame {
  meetingId: string;
  speaker?: string;
  pcm: Buffer;
  ts: number;
}

export interface Utterance {
  meetingId: string;
  speaker: string;
  text: string;
  ts: number;
}

export interface TranscriptEvent {
  meetingId: string;
  speaker: string;
  text: string;
  ts: number;
  final: boolean;
}

export interface Suggestion {
  meetingId: string;
  text: string;
  reason?: string;
  ts: number;
}

export interface Alert {
  meetingId: string;
  kind: "objection" | "competitor" | "sentiment_dip";
  text: string;
  quote?: string;
  ts: number;
}

export interface Summary {
  meetingId: string;
  bullets: string[];
  nextSteps: string[];
  ts: number;
}

export interface ResearchItem {
  meetingId: string;
  topic: string;        // e.g., "JPMorgan stablecoin stance", "Clarity Act"
  question: string;     // the question being answered
  answer: string;       // 1-3 sentence grounded answer
  citations: { title: string; url: string }[];
  ts: number;
}

export interface Contact {
  id: string;
  name: string;
  email: string;
  accountId: string;
}

export interface Account {
  id: string;
  name: string;
  tier: string;
  openDealValue?: number;
  recentTickets?: { id: string; subject: string; status: string }[];
  recentDeals?: { id: string; stage: string; amount: number }[];
}
