import { MockTranscriber } from "./MockTranscriber.js";
import { DeepgramTranscriber } from "./DeepgramTranscriber.js";
import type { Transcriber } from "./Transcriber.js";

export function createTranscriber(): Transcriber {
  const which = (process.env.TRANSCRIBER ?? "mock").toLowerCase();
  if (which === "deepgram") return new DeepgramTranscriber();
  return new MockTranscriber();
}

export type { Transcriber };
