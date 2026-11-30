# Backrow — Build Roadmap & Task Breakdown

*Real-time audience engagement platform on AWS, with a RAG course-assistant. Two-person team.*

> This is a snapshot of the working roadmap. The living source of truth is the
> Claude project doc "PulseHall — Real-Time Engagement Platform". Keep the two
> in sync when decisions land. Phase 0 decisions are recorded in
> `docs/adr/0001-phase0-decisions.md` (cheapest-first).

## Phases (summary)

- **Phase 0 — Foundations** *(complete)*: reproducible skeleton both people can
  deploy; CI runs checks on every PR and deploys dev on merge to main via a
  GitHub OIDC role (no stored AWS credentials).
- **Phase 1 — Realtime core MVP** *(complete)*: connect, join a session,
  broadcast a message, see it live in another client — measured at 35 ms.
- **Phase 2 — Engagement features** *(complete)*: live polls, Q&A with
  upvoting, reactions; load-tested at 200 clients with 200/200 votes
  acknowledged and 58x less fan-out than naive relaying.
- **Phase 3 — RAG course-assistant** *(complete)*: grounded, cited answers
  streamed over the WebSocket channel, with an answer cache, presenter
  insights and cost caps. Built, deployed to dev and verified live
  (2026-11-30).
- **Phase 3.5 — Web app** *(complete)*: `apps/web`, one Vite + React app for
  the audience and the presenter, on the existing backend, hosted on
  Cloudflare Pages.
- **Phase 4 — Scale, observability, hardening** *(future work)*: dashboards,
  alarms, authz, DLQs, cost alarms.
- **Phase 5 — Launch & polish** *(future work)*: pilot with real users;
  runbook; feedback.

## Phase 0 exit criteria

- [x] Repo layout, branch strategy, PR template.
- [x] CDK app deploys WebSocket API + stub HTTP API + one Lambda + one
  DynamoDB table.
- [x] CI: lint + typecheck + unit test + synth on PR; deploy-to-dev on merge
  via GitHub OIDC (`infra/lib/ci-stack.ts`).
- [x] Config/secrets strategy (SSM Parameter Store) decided and documented.
- [x] Local dev loop documented in the README.
- [x] AWS Budgets alarm set in the dev account ($1/month tripwire).

## Phase 1 status

Server side complete. See `docs/architecture.md` for the contract and table
design, and the README for the two-client test procedure.

- [x] `$connect` / `$disconnect` / `$default` handlers, one Lambda each
- [x] connectionId <-> session mapping (adjacency-list single-table design)
- [x] Fan-out via `PostToConnection` (no Redis — see ADR 0001)
- [x] Stale-connection `410 Gone` -> prune, plus TTL as backstop
- [x] Presenter creates a session and gets a join code (`POST /sessions`)
- [x] Audience joins by code; presenter attaches with a token
- [x] Heartbeat `ping`/`pong` implemented server-side
- [x] `displayName` REMOVEd rather than stored as null (contract fidelity)
- [x] Browser client (`packages/client`): heartbeat, jittered-backoff reconnect,
  join replay on reconnect, proactive socket rotation before the 2-hour cap
- [x] Browser harness (`npm run harness`) for the two-tab demo, with heartbeat
  RTT and one-way delivery timing
- [x] 71 unit tests: contract, fan-out, prune, pagination, client reconnect/
  resync, stack assertions
- [x] Two-tab demo measured at **35 ms** against the deployment (budget: 500 ms)
- [x] CI deploy role via GitHub OIDC; no credentials stored in GitHub

## Phase 2 status

**Complete.** Polls, the session state machine, Q&A, and reactions are built,
tested, and load-tested at 200 concurrent clients against the dev stage. The
ADR 0001 fan-out bet is settled — no Redis.

- [x] Session state machine (lobby → active → closed), enforced server-side in
  the condition expression so racing presenters can't both win
- [x] Poll create / launch / close, presenter-only
- [x] Votes aggregated in **sharded DynamoDB counters** (partition-key sharded)
  rather than Redis — see `docs/architecture.md`
- [x] One vote per voter via conditional write; voter identity is a stable
  `clientId`, not connectionId
- [x] Live results broadcast on a distributed debounce; final tally bypasses it
- [x] Harness renders live results (single-hue bars, validated palette)
- [x] 201 unit tests
- [x] Q&A: submit (rate-limited), upvote (one per voter), moderate
  (answer/hide/restore), live client-side reorder, question list on join
- [x] Reactions: closed indexed emoji set, per-client cooldown, sharded
  counters, and a per-window broadcast claim so fan-out is bounded by time
  rather than tap rate
- [x] Load test harness (`npm run loadtest`) — distinct clientIds, jittered
  ramp, round-trip latency percentiles, every error code counted
- [x] Load test run at 200 clients: 200/200 votes acknowledged, ping RTT p50 34ms
  / p99 206ms, reaction fan-out 170.5/s against ~10,000/s for naive relaying

## Hard constraints to design around (from the platform)

- API Gateway WebSocket connections cap at 2 hours; idle drops after 10 min →
  heartbeat + reconnect/resync is mandatory (Phase 1).
- 128 KB max WebSocket frame → stream/chunk assistant answers (Phase 3).
- `PostToConnection` returning `410 Gone` → delete that connectionId (Phase 1).
- DynamoDB single-partition hot keys → aggregate votes off the hot item
  (Phase 2).
- Default 500 new WS connections/sec per account/region → jittered client join
  + quota increase before a big pilot.
- Lambda concurrent executions defaults to **10 on a new account**, not 1000.
  Every engagement action is one invocation, so this — not fan-out — is the
  ceiling a pilot meets first. Check it before reading any load test as a
  verdict on the code.
- A stale `410 Gone` can evict a live client, and no socket event follows →
  clients treat `NOT_JOINED` as a resync signal, not just an error (Phase 2).

See the full narrative, task ownership split, risks, and cost posture in the
Claude project roadmap doc.

## Phase 3 status

**3.1 ingestion — deployed to dev and verified end to end (2026-11-03).**
Decisions in `docs/adr/0002-rag-storage-and-ingestion.md`.

- [x] Courses with a creator key (constant-time, per-key cap) and a hashed course token
- [x] Document upload via presigned S3 POST, size and type enforced by the policy
- [x] "Export to PDF and re-upload" for PowerPoint/Word uploads
- [x] PDF and text extraction with scanned-PDF detection and a page limit
- [x] Page-aware chunking; Titan v2 (512) embeddings; one S3 Vectors index per course
- [x] Idempotent ingest: conditional status machine, deterministic vector keys
- [x] Sessions attach a course by id + course token
- [x] No VPC / NAT Gateway, asserted by a stack test
- [x] Verified end to end against a deployed stage (`scripts/ingest-smoke.mjs`)

**3.2 query path — built, deployed to dev by CI (2026-11-17).** Decisions in
`docs/adr/0003-assistant-query-path.md`; setup in `PHASE3.2-SETUP.md`.

- [x] `askAssistant` on `$default`; async hand-off to the answer Lambda with ids only
- [x] Streamed, cited answers to the asker only (`assistantStart/Delta/Done`)
- [x] Grounding: score floor (no model call) plus a model-side sentinel
- [x] Two-tier answer cache keyed on `corpusVersion`; cached replays stream the same way
- [x] Presenter insights: counts and topics shared by 2+ askers, no identity
- [x] Cost controls: 10 s cooldown, per-course daily cap, reserved concurrency
- [x] FERPA posture: question text only in the ask record (30-day TTL, no `clientId`); typed logs
- [x] Optional Bedrock Guardrail behind a switch (off by default)
- [x] Eval set and runner (`npm run eval:rag`); chunk size cut to ~450 from measurement
- [x] Live on dev before the cache: grounded answer, not-found, cooldown, no-course and privacy checks passed
- [x] Live on dev, 2026-11-29 (`assistant-smoke.mjs --skip-generation`): not-found path,
      `ASSISTANT_UNAVAILABLE`, privacy (no frames to bystanders or the presenter), and
      presenter insights (counts, audience refused, single-asker questions hidden)
- [x] Live on dev, 2026-11-30 (`assistant-smoke.mjs`, full, with generation): grounded,
      cited answer (first text 2.3 s, done 2.7 s); a second asker's sloppy rewording served
      from the cache with an identical answer and citations (411–568 ms); off-topic
      `not_found` with no sources; cooldown `RATE_LIMITED`; `ASSISTANT_UNAVAILABLE` without
      a course; insights correct and private (one shared topic, asked twice)
- [ ] Answer-mode eval on dev (`npm run eval:rag -- --answers`) — now unblocked; run after
      re-uploading the eval fixture with the current chunk size
- [ ] Re-upload documents ingested before the chunk-size change

## Phase 3.5 status — web app (complete)

`apps/web`: Vite + React + TypeScript, plain CSS, on the existing backend with
no new endpoints. All sockets go through `BackrowClient`.

- [x] Home: join by code (validated before navigating), or start presenting
- [x] Audience: Q&A, poll voting with live results, reactions, private
      assistant answers with citations, connection pill (connected /
      reconnecting / resynced), phone-first layout
- [x] Presenter: create or attach a course, upload documents and watch ingest,
      session with a big join code, polls, Q&A moderation, live reactions,
      assistant insights
- [x] Presenter secrets in `sessionStorage` only, never in URLs
- [x] Every server error code and document fail reason mapped to a sentence
- [x] Pure reducer for all live state, unit-tested
- [x] Driven end to end in a headless browser against dev (2026-11-29): 34
      checks across both screens, no console errors
- [x] Cloudflare Pages build with SPA fallback
