import type { InsightProvider } from "./InsightProvider.js";
import { startMeetingWorker, stopMeetingWorker } from "./worker.js";
import { startResearchWorker, stopResearchWorker } from "./research.js";

export class ClaudeInsightProvider implements InsightProvider {
  start(meetingId: string): void {
    startMeetingWorker(meetingId);
    startResearchWorker(meetingId);
  }
  stop(meetingId: string): void {
    stopMeetingWorker(meetingId);
    stopResearchWorker(meetingId);
  }
}
