export interface InsightProvider {
  start(meetingId: string): void;
  stop(meetingId: string): void;
}
