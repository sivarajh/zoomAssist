import type { MeetingStarted } from "../types.js";
import { CrmStore } from "./store.js";

export interface MeetingContext {
  meetingId: string;
  contactId?: string;
  accountId?: string;
}

const cache = new Map<string, MeetingContext>();

export function resolveMeetingToCrm(m: MeetingStarted): MeetingContext {
  const cached = cache.get(m.meetingId);
  if (cached) return cached;

  const emails = m.participants.map((p) => p.email).filter(Boolean) as string[];
  for (const email of emails) {
    const c = CrmStore.findContactByEmail(email);
    if (c) {
      const ctx = { meetingId: m.meetingId, contactId: c.id, accountId: c.accountId };
      cache.set(m.meetingId, ctx);
      return ctx;
    }
  }
  const ctx = { meetingId: m.meetingId };
  cache.set(m.meetingId, ctx);
  return ctx;
}

export function getMeetingContext(meetingId: string) {
  return cache.get(meetingId);
}

export function meetingsForContact(contactId: string): string[] {
  return [...cache.entries()].filter(([, v]) => v.contactId === contactId).map(([k]) => k);
}

export function clearMeetingContext(meetingId: string) {
  cache.delete(meetingId);
}
