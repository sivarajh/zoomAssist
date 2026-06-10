import express from "express";
import { CrmStore } from "../crm/store.js";
import { meetingsForContact } from "../crm/resolve.js";

export function contactsRouter() {
  const r = express.Router();

  r.get("/", (_req, res) => {
    res.json(CrmStore.listContacts());
  });

  r.get("/:id", (req, res) => {
    const c = CrmStore.getContact(req.params.id);
    if (!c) return res.status(404).json({ error: "not found" });
    const account = CrmStore.getAccount(c.accountId);
    res.json({ contact: c, account });
  });

  r.get("/:id/active-meeting", (req, res) => {
    const ids = meetingsForContact(req.params.id);
    res.json({ meetingId: ids[0] ?? null });
  });

  return r;
}
