import { EventEmitter } from "node:events";
import type { TranscriptEvent, Suggestion, Alert, Summary, ResearchItem, MeetingStarted, MeetingStopped } from "./types.js";

type Topic =
  | `meeting:${string}:transcript`
  | `meeting:${string}:insight`
  | `meeting:lifecycle`;

export interface Bus {
  publish<T>(topic: Topic, payload: T): void;
  subscribe<T>(topic: Topic, handler: (payload: T) => void): () => void;
}

class InMemoryBus implements Bus {
  private ee = new EventEmitter();
  constructor() {
    this.ee.setMaxListeners(0);
  }
  publish<T>(topic: Topic, payload: T): void {
    this.ee.emit(topic, payload);
  }
  subscribe<T>(topic: Topic, handler: (payload: T) => void): () => void {
    this.ee.on(topic, handler as (p: unknown) => void);
    return () => this.ee.off(topic, handler as (p: unknown) => void);
  }
}

export const bus: Bus = new InMemoryBus();

export const Topics = {
  transcript: (id: string) => `meeting:${id}:transcript` as const,
  insight: (id: string) => `meeting:${id}:insight` as const,
  lifecycle: "meeting:lifecycle" as const,
};

export type InsightPayload =
  | { kind: "suggestion"; data: Suggestion }
  | { kind: "alert"; data: Alert }
  | { kind: "summary"; data: Summary }
  | { kind: "research"; data: ResearchItem };

export type LifecyclePayload =
  | { kind: "started"; data: MeetingStarted }
  | { kind: "stopped"; data: MeetingStopped };

export type { TranscriptEvent };
