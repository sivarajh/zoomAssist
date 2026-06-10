import { CrmStore } from "../crm/store.js";
import type { MeetingContext } from "../crm/resolve.js";

export const SYSTEM_PROMPT = `You are a real-time sales-call copilot embedded in a CRM.
You listen to the rolling transcript of a live conversation and produce structured JSON
that helps the rep right now.

Rules:
- Only emit insights grounded in what was actually said in the transcript window.
- Be terse. Each insight must be skimmable in <3 seconds.
- Prefer silence over noise: if nothing in the latest window warrants an insight, return an empty array.
- Suggestions are next sentences the rep could say or actions they could take.
- Objections are prospect statements expressing concern (price, timing, fit, competitor, risk).
- Sentiment dips fire on clear negative shifts ("frustrated", "disappointed", "this isn't working").
`;

export function buildCrmContextBlock(ctx: MeetingContext | undefined): string {
  if (!ctx?.contactId) return "No matched CRM record for this meeting.";
  const contact = CrmStore.getContact(ctx.contactId);
  const account = ctx.accountId ? CrmStore.getAccount(ctx.accountId) : undefined;
  if (!contact) return "No matched CRM record for this meeting.";
  return [
    `Contact: ${contact.name} <${contact.email}>`,
    account ? `Account: ${account.name} (tier=${account.tier}, openDealValue=$${account.openDealValue ?? 0})` : "",
    account?.recentDeals?.length
      ? `Recent deals: ${account.recentDeals.map((d) => `${d.id} ${d.stage} $${d.amount}`).join("; ")}`
      : "",
    account?.recentTickets?.length
      ? `Open tickets: ${account.recentTickets.map((t) => `${t.id} "${t.subject}" [${t.status}]`).join("; ")}`
      : "",
  ]
    .filter(Boolean)
    .join("\n");
}

export const FAST_INSTRUCTIONS = `Based on the latest transcript window, return JSON with shape:
{
  "suggestions": [{ "text": string, "reason"?: string }],
  "alerts": [{ "kind": "objection"|"competitor"|"sentiment_dip", "text": string, "quote"?: string }]
}
Only include items justified by the last ~30 seconds of conversation. Empty arrays are fine.`;

export const SUMMARY_INSTRUCTIONS = `Produce a rolling summary as JSON:
{ "bullets": string[], "nextSteps": string[] }
bullets: 3-6 short bullets covering the full call so far.
nextSteps: 1-4 concrete follow-up actions for the rep.`;
