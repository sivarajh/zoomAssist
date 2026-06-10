import type { AudioFrame, MeetingStarted, MeetingStopped, Utterance } from "../types.js";

export interface MeetingSource {
  onMeetingStart(cb: (m: MeetingStarted) => void): void;
  onMeetingStop(cb: (m: MeetingStopped) => void): void;
  onAudio?(cb: (f: AudioFrame) => void): void;
  onUtterance?(cb: (u: Utterance) => void): void;
}
