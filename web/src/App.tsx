import { useEffect, useState } from "react";
import { Button, Card, H1, H3, Text, StackLayout, FlexLayout, FlexItem, Pill, Divider } from "@salt-ds/core";
import { useMeetingStream } from "./hooks/useMeetingStream.js";
import { LiveMeetingPanel } from "./components/LiveMeetingPanel.js";

interface Contact { id: string; name: string; email: string; accountId: string; }
interface Account { id: string; name: string; tier: string; openDealValue?: number; recentDeals?: { id: string; stage: string; amount: number }[]; recentTickets?: { id: string; subject: string; status: string }[]; }

export function App() {
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<{ contact: Contact; account: Account } | null>(null);
  const [activeMeetingId, setActiveMeetingId] = useState<string | null>(null);

  useEffect(() => { fetch("/api/contacts").then((r) => r.json()).then(setContacts); }, []);
  useEffect(() => {
    if (!selectedId) return;
    fetch(`/api/contacts/${selectedId}`).then((r) => r.json()).then(setDetail);
  }, [selectedId]);

  useEffect(() => {
    if (!selectedId) { setActiveMeetingId(null); return; }
    let stop = false;
    const tick = async () => {
      const r = await fetch(`/api/contacts/${selectedId}/active-meeting`);
      const { meetingId } = await r.json();
      if (!stop) setActiveMeetingId(meetingId);
    };
    tick();
    const iv = setInterval(tick, 2000);
    return () => { stop = true; clearInterval(iv); };
  }, [selectedId]);

  const stream = useMeetingStream(activeMeetingId);

  async function startMockMeeting() {
    if (!detail) return;
    await fetch("/mock/zoom/meetings/start", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        meetingId: `mtg_${Date.now()}`,
        topic: `Call with ${detail.contact.name}`,
        hostEmail: "rep@ourco.test",
        participants: [
          { name: "Sam Rep", email: "rep@ourco.test", role: "rep" },
          { name: detail.contact.name, email: detail.contact.email, role: "prospect" },
        ],
      }),
    });
  }

  async function stopMockMeeting() {
    if (!activeMeetingId) return;
    await fetch(`/mock/zoom/meetings/${activeMeetingId}/stop`, { method: "POST" });
  }

  return (
    <div className="app">
      <aside className="sidebar">
        <Text styleAs="label" color="secondary">CONTACTS</Text>
        <StackLayout gap={0.5} style={{ marginTop: "var(--salt-spacing-150)" }}>
          {contacts.map((c) => (
            <div
              key={c.id}
              className={`contact-row ${c.id === selectedId ? "active" : ""}`}
              onClick={() => setSelectedId(c.id)}
            >
              <Text>{c.name}</Text>
              <Text styleAs="label" color="secondary">{c.email}</Text>
            </div>
          ))}
        </StackLayout>
      </aside>

      <main className="main">
        {!detail && <Text color="secondary">Select a contact.</Text>}
        {detail && (
          <StackLayout gap={2}>
            <div>
              <H1>{detail.contact.name}</H1>
              <Text color="secondary">
                {detail.contact.email} · {detail.account?.name} · {detail.account?.tier}
              </Text>
            </div>

            <FlexLayout gap={1}>
              {!activeMeetingId
                ? <Button sentiment="accented" appearance="solid" onClick={startMockMeeting}>Start mock Zoom meeting</Button>
                : <Button sentiment="neutral" appearance="bordered" onClick={stopMockMeeting}>End meeting</Button>}
            </FlexLayout>

            <Card>
              <StackLayout gap={1}>
                <H3>Account</H3>
                <Text>Open deal value: ${detail.account?.openDealValue ?? 0}</Text>
                {!!detail.account?.recentDeals?.length && (
                  <>
                    <Divider variant="secondary" />
                    <Text styleAs="label" color="secondary">RECENT DEALS</Text>
                    <StackLayout gap={0.5}>
                      {detail.account.recentDeals.map((d) => (
                        <FlexLayout key={d.id} gap={1} align="center">
                          <Pill>{d.stage}</Pill>
                          <FlexItem grow={1}><Text>${d.amount.toLocaleString()}</Text></FlexItem>
                        </FlexLayout>
                      ))}
                    </StackLayout>
                  </>
                )}
              </StackLayout>
            </Card>

            {!!detail.account?.recentTickets?.length && (
              <Card>
                <StackLayout gap={1}>
                  <H3>Open Tickets</H3>
                  {detail.account.recentTickets.map((t) => (
                    <FlexLayout key={t.id} gap={1} align="center">
                      <FlexItem grow={1}><Text>{t.subject}</Text></FlexItem>
                      <Pill>{t.status}</Pill>
                    </FlexLayout>
                  ))}
                </StackLayout>
              </Card>
            )}
          </StackLayout>
        )}
      </main>

      {activeMeetingId
        ? <LiveMeetingPanel state={stream} meetingId={activeMeetingId} />
        : (
          <div className="panel empty">
            <Text color="secondary">No live meeting. Start one to see live insights here.</Text>
          </div>
        )}
    </div>
  );
}
