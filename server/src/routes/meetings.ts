import express, { type Response } from "express";
import { bus, Topics, type InsightPayload } from "../bus.js";
import type { TranscriptEvent } from "../types.js";
import { getMeetingContext } from "../crm/resolve.js";
import { CrmStore } from "../crm/store.js";

export function meetingsRouter() {
  const r = express.Router();

  r.get("/:id/stream", (req, res: Response) => {
    const { id } = req.params;
    res.set({
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    });
    res.flushHeaders?.();

    const send = (event: string, data: unknown) => {
      res.write(`event: ${event}\n`);
      res.write(`data: ${JSON.stringify(data)}\n\n`);
    };

    const ctx = getMeetingContext(id);
    const account = ctx?.accountId ? CrmStore.getAccount(ctx.accountId) : undefined;
    const contact = ctx?.contactId ? CrmStore.getContact(ctx.contactId) : undefined;
    send("hello", { meetingId: id, contact, account });

    const heartbeat = setInterval(() => res.write(`: ping\n\n`), 15_000);

    const offT = bus.subscribe<TranscriptEvent>(Topics.transcript(id), (evt) => send("transcript", evt));
    const offI = bus.subscribe<InsightPayload>(Topics.insight(id), (evt) => send(evt.kind, evt.data));

    req.on("close", () => {
      clearInterval(heartbeat);
      offT();
      offI();
    });
  });

  return r;
}
