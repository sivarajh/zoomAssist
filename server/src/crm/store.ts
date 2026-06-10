import type { Contact, Account } from "../types.js";

const accounts: Record<string, Account> = {
  acc_acme: {
    id: "acc_acme",
    name: "Acme Corp",
    tier: "Enterprise",
    openDealValue: 120000,
    recentDeals: [
      { id: "deal_1", stage: "Negotiation", amount: 120000 },
      { id: "deal_0", stage: "Closed Won", amount: 45000 },
    ],
    recentTickets: [
      { id: "tkt_22", subject: "SSO setup follow-up", status: "open" },
    ],
  },
  acc_globex: {
    id: "acc_globex",
    name: "Globex",
    tier: "Mid-Market",
    openDealValue: 30000,
    recentDeals: [{ id: "deal_g1", stage: "Discovery", amount: 30000 }],
    recentTickets: [],
  },
};

const contacts: Record<string, Contact> = {
  c_jane: { id: "c_jane", name: "Jane Doe", email: "jane@acme.test", accountId: "acc_acme" },
  c_raj: { id: "c_raj", name: "Raj Patel", email: "raj@globex.test", accountId: "acc_globex" },
};

export const CrmStore = {
  getContact: (id: string) => contacts[id],
  findContactByEmail: (email: string) =>
    Object.values(contacts).find((c) => c.email.toLowerCase() === email.toLowerCase()),
  getAccount: (id: string) => accounts[id],
  listContacts: () => Object.values(contacts),
};
