import dotenv from "dotenv";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";

// Load .env from repo root (one level up from server/), then server/.env as fallback.
const __dirname2 = dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: resolve(__dirname2, "../../.env"), override: true });
dotenv.config({ path: resolve(__dirname2, "../.env"), override: true });
import cors from "cors";
import { bus, Topics, type LifecyclePayload } from "./bus.js";
import { createMeetingSource, MockZoomSource } from "./sources/index.js";
import { createTranscriber } from "./stt/index.js";
import { MockTranscriber } from "./stt/MockTranscriber.js";
import { resolveMeetingToCrm, clearMeetingContext } from "./crm/resolve.js";
import { createInsightProvider } from "./insights/index.js";
import { contactsRouter } from "./routes/contacts.js";
import { meetingsRouter } from "./routes/meetings.js";

const app = express();
app.use(cors());
app.use(express.json());

const source = createMeetingSource();
const transcriber = createTranscriber();
const insights = createInsightProvider();
console.log(`[server] InsightProvider: ${insights.constructor.name}`);

// Wire source -> transcriber -> bus
source.onMeetingStart((m) => {
  console.log(`[lifecycle] start ${m.meetingId} host=${m.hostEmail}`);
  resolveMeetingToCrm(m);
  transcriber.start(m.meetingId);
  insights.start(m.meetingId);
  bus.publish<LifecyclePayload>(Topics.lifecycle, { kind: "started", data: m });
});
source.onMeetingStop((m) => {
  console.log(`[lifecycle] stop ${m.meetingId}`);
  transcriber.stop(m.meetingId);
  insights.stop(m.meetingId);
  bus.publish<LifecyclePayload>(Topics.lifecycle, { kind: "stopped", data: m });
  clearMeetingContext(m.meetingId);
});

// Mock path: utterance -> mock transcriber -> bus
if (source instanceof MockZoomSource && transcriber instanceof MockTranscriber) {
  source.onUtterance((u) => transcriber.pushUtterance(u));
}
// Real path: audio frames -> deepgram (wired when implemented)
const onAudio = (source as { onAudio?: (cb: (f: import("./types.js").AudioFrame) => void) => void }).onAudio;
const push = (transcriber as { push?: (f: import("./types.js").AudioFrame) => void }).push;
if (onAudio && push) {
  onAudio.call(source, (f) => push.call(transcriber, f));
}
transcriber.onTranscript((t) => bus.publish(Topics.transcript(t.meetingId), t));

// Mount mock-zoom HTTP control endpoints if active
if (source instanceof MockZoomSource) {
  app.use("/mock/zoom", source.router());
  console.log("[server] MockZoomSource mounted at /mock/zoom");
}

app.use("/api/contacts", contactsRouter());
app.use("/api/meetings", meetingsRouter());

app.get("/health", (_req, res) => res.json({ ok: true, source: source.constructor.name, transcriber: transcriber.constructor.name }));

const port = Number(process.env.PORT ?? 4000);
app.listen(port, () => console.log(`[server] listening on http://localhost:${port}`));
