import type { Transcriber } from "./Transcriber.js";
import type { TranscriptEvent, Utterance } from "../types.js";

export class MockTranscriber implements Transcriber {
  private cbs: Array<(t: TranscriptEvent) => void> = [];
  start(_meetingId: string): void {}
  stop(_meetingId: string): void {}
  onTranscript(cb: (t: TranscriptEvent) => void): void { this.cbs.push(cb); }
  pushUtterance(u: Utterance): void {
    const evt: TranscriptEvent = {
      meetingId: u.meetingId,
      speaker: u.speaker,
      text: u.text,
      ts: u.ts,
      final: true,
    };
    this.cbs.forEach((cb) => cb(evt));
  }
}
