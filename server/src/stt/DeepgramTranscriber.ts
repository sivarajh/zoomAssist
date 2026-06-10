import type { Transcriber } from "./Transcriber.js";
import type { AudioFrame, TranscriptEvent } from "../types.js";

// v2 stub. To implement:
//   - Per meetingId, open a Deepgram streaming WS with key DEEPGRAM_API_KEY
//     (model=nova-3, interim_results=true, diarize=true).
//   - On `push(frame)`, send frame.pcm to that WS.
//   - On Deepgram message, map `is_final` -> TranscriptEvent.final and emit.
export class DeepgramTranscriber implements Transcriber {
  start(_meetingId: string): void {
    throw new Error("DeepgramTranscriber: not implemented. Set TRANSCRIBER=mock for v1.");
  }
  push(_frame: AudioFrame): void {
    throw new Error("DeepgramTranscriber: not implemented.");
  }
  onTranscript(_cb: (t: TranscriptEvent) => void): void {
    throw new Error("DeepgramTranscriber: not implemented.");
  }
  stop(_meetingId: string): void {}
}
