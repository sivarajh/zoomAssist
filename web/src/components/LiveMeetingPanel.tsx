import { Banner, BannerContent, Button, Card, Divider, FlexLayout, H3, Link, Pill, StackLayout, Text } from "@salt-ds/core";
import type { MeetingStreamState } from "../hooks/useMeetingStream.js";

export function LiveMeetingPanel({ state, meetingId }: { state: MeetingStreamState; meetingId: string }) {
  const recent = state.transcript.slice(-4);
  return (
    <div className="panel">
      <FlexLayout align="center" gap={1.5}>
        <Pill className="live-pill">● LIVE</Pill>
        <Text color="secondary">Meeting {meetingId}</Text>
        <div style={{ marginLeft: "auto", maxWidth: 360 }}>
          <Banner status="info">
            <BannerContent>AI assistant is listening to this call.</BannerContent>
          </Banner>
        </div>
      </FlexLayout>

      <Card>
        <StackLayout gap={1}>
          <H3>Now</H3>
          {recent.length === 0 && <Text color="secondary">Waiting for first utterance…</Text>}
          {recent.map((u, i) => (
            <div key={i}>
              <Text styleAs="label" color="primary">{u.speaker}</Text>
              <Text>{u.text}</Text>
              {i < recent.length - 1 && <Divider variant="secondary" />}
            </div>
          ))}
        </StackLayout>
      </Card>

      <div className="panel-row">
        <Card>
          <StackLayout gap={1}>
            <H3>Suggestions</H3>
            {state.suggestions.length === 0 && <Text color="secondary">No suggestions yet.</Text>}
            {state.suggestions.map((s, i) => (
              <div key={i} className="insight-item suggestion-item">
                <FlexLayout justify="space-between" gap={1} align="start">
                  <Text>{s.text}</Text>
                  <Button appearance="transparent" sentiment="neutral" onClick={() => navigator.clipboard.writeText(s.text)}>copy</Button>
                </FlexLayout>
                {s.reason && <Text styleAs="label" color="secondary">{s.reason}</Text>}
              </div>
            ))}
          </StackLayout>
        </Card>

        <Card>
          <StackLayout gap={1}>
            <H3>Alerts</H3>
            {state.alerts.length === 0 && <Text color="secondary">No alerts.</Text>}
            {state.alerts.map((a, i) => (
              <div key={i} className="insight-item alert-item">
                <Pill>{a.kind.replace("_", " ").toUpperCase()}</Pill>
                <Text>{a.text}</Text>
                {a.quote && <Text styleAs="label" color="secondary">“{a.quote}”</Text>}
              </div>
            ))}
          </StackLayout>
        </Card>

        <Card>
          <StackLayout gap={1}>
            <H3>External Research</H3>
            {state.research.length === 0 && <Text color="secondary">Looking up named entities & topics…</Text>}
            {state.research.map((r, i) => (
              <div key={i} className="insight-item research-item">
                <Text styleAs="label" color="primary">{r.topic.toUpperCase()}</Text>
                <Text styleAs="label" color="secondary">{r.question}</Text>
                <Text>{r.answer}</Text>
                {r.citations.length > 0 && (
                  <StackLayout gap={0.25}>
                    {r.citations.map((c, j) => (
                      <Link key={j} href={c.url} target="_blank" rel="noopener noreferrer">
                        [{j + 1}] {c.title}
                      </Link>
                    ))}
                  </StackLayout>
                )}
              </div>
            ))}
          </StackLayout>
        </Card>

        <Card>
          <StackLayout gap={1}>
            <H3>Rolling Summary</H3>
            {!state.summary && <Text color="secondary">Summary appears after ~60 seconds.</Text>}
            {state.summary && (
              <>
                <StackLayout gap={0.5}>
                  {state.summary.bullets.map((b, i) => <Text key={i}>• {b}</Text>)}
                </StackLayout>
                {state.summary.nextSteps.length > 0 && (
                  <>
                    <Divider variant="secondary" />
                    <Text styleAs="label" color="secondary">NEXT STEPS</Text>
                    <StackLayout gap={0.5}>
                      {state.summary.nextSteps.map((b, i) => <Text key={i}>• {b}</Text>)}
                    </StackLayout>
                  </>
                )}
              </>
            )}
          </StackLayout>
        </Card>
      </div>
    </div>
  );
}
