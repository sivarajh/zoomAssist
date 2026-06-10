import type { Router } from "express";
import express from "express";
import { readFile } from "node:fs/promises";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import type { MeetingSource } from "./MeetingSource.js";
import type { MeetingStarted, MeetingStopped, Utterance } from "../types.js";

const __dirname = dirname(fileURLToPath(import.meta.url));

type ScriptLine = { speaker: string; text: string; delayMs?: number };
type StartBody = {
  meetingId?: string;
  topic?: string;
  hostEmail?: string;
  participants?: { name: string; email?: string; role?: "host" | "rep" | "prospect" }[];
  script?: ScriptLine[] | string; // inline OR fixture name
};

export class MockZoomSource implements MeetingSource {
  private startCbs: Array<(m: MeetingStarted) => void> = [];
  private stopCbs: Array<(m: MeetingStopped) => void> = [];
  private uttCbs: Array<(u: Utterance) => void> = [];
  private timers = new Map<string, NodeJS.Timeout[]>();

  onMeetingStart(cb: (m: MeetingStarted) => void) { this.startCbs.push(cb); }
  onMeetingStop(cb: (m: MeetingStopped) => void) { this.stopCbs.push(cb); }
  onUtterance(cb: (u: Utterance) => void) { this.uttCbs.push(cb); }

  router(): Router {
    const r = express.Router();
    r.use(express.json({ limit: "1mb" }));

    r.post("/meetings/start", async (req, res) => {
      const body = req.body as StartBody;
      const meetingId = body.meetingId ?? `mtg_${Date.now()}`;
      const started: MeetingStarted = {
        meetingId,
        topic: body.topic ?? "Discovery Call",
        hostEmail: body.hostEmail ?? "rep@ourco.test",
        participants: body.participants ?? [
          { name: "Sam Rep", email: "rep@ourco.test", role: "rep" },
          { name: "Jane Doe", email: "jane@acme.test", role: "prospect" },
        ],
        startedAt: Date.now(),
      };
      this.startCbs.forEach((cb) => cb(started));

      let script: ScriptLine[] | undefined;
      if (typeof body.script === "string") {
        const file = join(__dirname, "..", "..", "fixtures", body.script);
        script = JSON.parse(await readFile(file, "utf8")) as ScriptLine[];
      } else if (Array.isArray(body.script)) {
        script = body.script;
      } else {
        const file = join(__dirname, "..", "..", "fixtures", "sample-call.json");
        script = JSON.parse(await readFile(file, "utf8")) as ScriptLine[];
      }

      const timers: NodeJS.Timeout[] = [];
      let acc = 0;
      for (const line of script) {
        acc += line.delayMs ?? 3500;
        const t = setTimeout(() => {
          this.uttCbs.forEach((cb) =>
            cb({ meetingId, speaker: line.speaker, text: line.text, ts: Date.now() }),
          );
        }, acc);
        timers.push(t);
      }
      this.timers.set(meetingId, timers);

      res.json({ ok: true, meetingId, scriptLines: script.length });
    });

    r.post("/meetings/:id/utterance", (req, res) => {
      const { id } = req.params;
      const { speaker, text } = req.body as { speaker: string; text: string };
      if (!speaker || !text) return res.status(400).json({ error: "speaker and text required" });
      this.uttCbs.forEach((cb) => cb({ meetingId: id, speaker, text, ts: Date.now() }));
      res.json({ ok: true });
    });

    r.post("/meetings/:id/stop", (req, res) => {
      const { id } = req.params;
      (this.timers.get(id) ?? []).forEach(clearTimeout);
      this.timers.delete(id);
      this.stopCbs.forEach((cb) => cb({ meetingId: id, stoppedAt: Date.now() }));
      res.json({ ok: true });
    });

    return r;
  }
}
