import type { MeetingSource } from "./MeetingSource.js";
import type { AudioFrame, MeetingStarted, MeetingStopped } from "../types.js";

// v2 stub. To implement:
//   1) Express route for Zoom webhooks (verify x-zm-signature with ZOOM_WEBHOOK_SECRET_TOKEN).
//      Handle event types: meeting.rtms_started, meeting.rtms_stopped.
//   2) On rtms_started: open RTMS signaling WebSocket, then media WebSocket; decode audio frames.
//      Forward MeetingStarted + AudioFrame events to registered callbacks.
//   3) On rtms_stopped: close sockets, emit MeetingStopped.
export class ZoomRtmsSource implements MeetingSource {
  onMeetingStart(_cb: (m: MeetingStarted) => void): void {
    throw new Error("ZoomRtmsSource: not implemented. Set MEETING_SOURCE=mock for v1.");
  }
  onMeetingStop(_cb: (m: MeetingStopped) => void): void {
    throw new Error("ZoomRtmsSource: not implemented.");
  }
  onAudio(_cb: (f: AudioFrame) => void): void {
    throw new Error("ZoomRtmsSource: not implemented.");
  }
}
