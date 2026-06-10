# Live Meeting Intelligence in CRM

End-to-end demo: a custom CRM UI surfaces a **live transcript, AI suggestions, objection alerts, and a rolling summary** while a Zoom meeting is in progress. The Zoom layer is **mocked** in v1 (scripted conversation replay over HTTP) and swaps to real **Zoom RTMS + Deepgram** later via two adapter classes — no consumer code changes.

## What's here

```
hacker_news/
├── server/      # Node/TS — ingest + insight-worker + crm-api in one process
│   ├── src/
│   │   ├── sources/    MeetingSource interface, MockZoomSource (v1), ZoomRtmsSource (v2 stub)
│   │   ├── stt/        Transcriber interface, MockTranscriber, DeepgramTranscriber (v2 stub)
│   │   ├── crm/        in-memory CRM + meeting→record resolver
│   │   ├── insights/   Claude (claude-sonnet-4-6) worker w/ prompt caching
│   │   ├── routes/     /api/contacts, /api/meetings/:id/stream (SSE)
│   │   ├── bus.ts      in-memory EventBus (Redis-swappable)
│   │   └── index.ts    wiring
│   └── fixtures/sample-call.json
└── web/         # React + Vite CRM UI
    └── src/
        ├── App.tsx
        ├── components/LiveMeetingPanel.tsx
        └── hooks/useMeetingStream.ts   # SSE consumer
```

## Run it

```bash
cp .env.example .env                  # add ANTHROPIC_API_KEY for insights
npm install                           # workspaces install
npm run dev:server                    # http://localhost:4000
npm run dev:web                       # http://localhost:5173
```

In the UI:
1. Pick a contact (e.g. *Jane Doe @ Acme*).
2. Click **Start mock Zoom meeting**.
3. Watch the right panel: transcript lines stream in every few seconds. Suggestions/alerts appear from Claude within ~5–10 s; the summary populates after ~60 s.
4. Inject extra utterances ad-hoc:
   ```bash
   curl -X POST http://localhost:4000/mock/zoom/meetings/<id>/utterance \
     -H 'content-type: application/json' \
     -d '{"speaker":"Jane Doe","text":"This is too expensive for what we get."}'
   ```
5. Click **End meeting** to stop.

Without `ANTHROPIC_API_KEY` you'll still see transcript streaming — only the AI insights are skipped.

## Swapping mock → real Zoom (later)

1. Implement `server/src/sources/ZoomRtmsSource.ts` (Zoom webhooks + RTMS WS) and `server/src/stt/DeepgramTranscriber.ts` against the existing interfaces.
2. Create a Zoom Server-to-Server OAuth app (`meeting:read`, `rtms:read`, `meeting.rtms_started/stopped` webhooks).
3. Set `MEETING_SOURCE=zoom`, `TRANSCRIBER=deepgram`. Nothing else changes — same SSE topics, same React panel.

## Deviations from the plan

- For v1 simplicity the three logical services (`ingest`, `insight-worker`, `crm-api`) run in **one Node process**; internal module layout matches the plan.
- An **in-memory `Bus`** (`server/src/bus.ts`) replaces Redis. The interface is the same shape — swap implementation to add Redis Streams + pub/sub.
