import { MockZoomSource } from "./MockZoomSource.js";
import { ZoomRtmsSource } from "./ZoomRtmsSource.js";
import type { MeetingSource } from "./MeetingSource.js";

export function createMeetingSource(): MeetingSource {
  const which = (process.env.MEETING_SOURCE ?? "mock").toLowerCase();
  if (which === "zoom") return new ZoomRtmsSource();
  return new MockZoomSource();
}

export { MockZoomSource, ZoomRtmsSource };
export type { MeetingSource };
