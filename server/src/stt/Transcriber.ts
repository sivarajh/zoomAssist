import type { AudioFrame, TranscriptEvent, Utterance } from "../types.js";

export interface Transcriber {
  start(meetingId: string): void;
  push?(frame: AudioFrame): void;
  pushUtterance?(u: Utterance): void;
  onTranscript(cb: (t: TranscriptEvent) => void): void;
  stop(meetingId: string): void;
}
