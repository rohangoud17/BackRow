# UI redesign plan (apps/web)

Status: **approved; sessions 1–8 done; PR open for review.** See [Decisions](#decisions) and the [Session checklist](#session-checklist).

## Scope and rules

- **References.** The design files are in [docs/design/](design/): Main, Audience, Presenter and Projector. Match their layout, copy, flows, interactions, motion and the dark "mission control" theme.
- **Data.** All live data comes from `BackrowClient` and the existing HTTP helpers. Nothing is simulated, and no sample data ships.
- **Backend.** No backend or infra changes and no new endpoints. When a design feature needs data the backend doesn't send, the UI degrades and the feature is listed under [Backend gaps](#backend-gaps).
- **Secrets.** Presenter secrets (creator key, course token, presenter token) stay in `sessionStorage` only, as today. They never appear in a URL. No stack URLs are committed.
- **Accessibility.**
  - Every animation and transition is off under `prefers-reduced-motion: reduce`.
  - WCAG 2.2 AA in both the dark and light themes: contrast, focus visible, targets ≥ 24×24 (the design uses 44), keyboard operable, live regions for streamed or changing text.
- **Assets.** No third-party logos, fonts or assets beyond the open-licensed font named under [Dependencies](#new-dependencies). Icons are hand-drawn inline SVG paths, as in the designs.

## Routes

| Path | Screen | Notes |
|---|---|---|
| `/` | Home | Code entry and the "I'm presenting" link. |
| `/join/:code` | Audience | Checks the session with `GET /sessions/:code` before connecting, as today. |
| `/present` | Presenter console | Three steps: Course material, then Session, then Live. |
| `/present/screen` | Projector | Opened from the console. Gets the session code from the console tab (see [Projector](#projector-handshake)). |
| `/dev/styleguide` | Style guide | **Dev builds only.** The route exists only when `import.meta.env.DEV` is true, and the screen is a lazy `import()` behind that check, so the production bundle has no route and no code for it. |
| anything else | Not found | |

The router stays the small hand-rolled one in `lib/router.ts`; it gains two route kinds. The Pages `_redirects` SPA fallback already covers the new paths.

## Component tree

```
main.tsx
└─ <ThemeProvider>            theme: dark (default) | light, saved in localStorage
   └─ <ToastProvider>         one polite live region, queue in toastReducer
      └─ <App> (route switch)
         ├─ <HomeScreen>
         │   ├─ <Starfield>        two parallax layers + ambient chips (decorative, aria-hidden)
         │   ├─ <BurstLayer>       click bursts (decorative)
         │   ├─ <CodeBoxes>        six boxes over one real <input>, lock animation
         │   └─ <JoinButton>       disabled until 6 chars; runs lookupSession
         ├─ <AudienceScreen code>
         │   ├─ <SessionGate>      checking / not found / ended screens
         │   ├─ <AudienceHeader>   title, theme toggle, connected pill
         │   ├─ <TabPanel "qa">    <QuestionComposer> <SortToggle> <QuestionCard>*
         │   ├─ <TabPanel "poll">  <PollCard mode="vote">
         │   ├─ <TabPanel "ai">    <AssistantThread mode="audience">
         │   ├─ <ReactionFloats>   decorative, from room.bursts
         │   ├─ <ReactionDock>     buttons for the reaction set
         │   └─ <TabBar>           Questions / Poll / Ask AI, with badges
         ├─ <PresenterScreen>
         │   ├─ <ConsoleHeader>    logo mark, <StepNav>, theme toggle, "Open projector view"
         │   ├─ <CourseStep>       create course (creator key) or attach existing (id + token),
         │   │                     <DropZone>, <DocumentRow>*, token-shown-once panel
         │   ├─ <SessionStep>      summary + "Create session and go live"
         │   ├─ <LiveStep>
         │   │   ├─ <ConfusedAlert>      derived from reaction rate (role="alert")
         │   │   ├─ <JoinCard>           code, copy link, Start / End session
         │   │   ├─ <ReactionRates>      last-5-minute bars
         │   │   ├─ <ModerationList>     <ModeratedQuestion>*
         │   │   ├─ <PollControl>        composer (draft) / bars / launch / close / new
         │   │   └─ <InsightsCard>       counts + "Confusing right now" topics
         │   └─ <AssistantPanel>   collapsible aside; <AssistantThread mode="presenter">
         ├─ <ProjectorScreen>
         │   ├─ <JoinBlock>        host, code, <QrCode>, connected count, reaction totals
         │   ├─ <TopQuestions>     top 4, accent border on #1
         │   ├─ <PollBars>         large bars
         │   ├─ <ViewSwitch>       Questions / Poll / Auto, theme toggle
         │   └─ <ReactionFloats size="lg">
         └─ <StyleguideScreen>     DEV only: tokens, type, every primitive in both themes
```

Shared primitives (`components/ui/`): `Button` (primary, outline, ghost, danger), `IconButton`, `Chip` / `Tag` (accent, green, orange, neutral), `Card`, `Field` (label + input + hint + error), `Pill` (live dot), `Icon` (path registry), `ThemeToggle`, `Toast`, `Dots` (thinking), `Caret` (streaming), `Bar` (animated meter), `VisuallyHidden`.

Screen-agnostic pieces reused by several screens: `QuestionCard`, `PollCard`, `AssistantThread`, `ReactionFloats`, `CodeBoxes`.

## State ownership

| State | Owner | Notes |
|---|---|---|
| Live session data: connection, members, questions, upvoted, poll, results, myVote, reaction totals and bursts, assistant asks, insights, notices, fatal | **`roomReducer`** (existing, `state/room.ts`) | Unchanged contract. Gains only what is derived from server frames. |
| Animation hints: which question is new, whose count just changed | **`state/activity.ts`** (new, pure) | Diffs the previous and next `questions`/`results` to get `fresh` and `bumped` ids, so cards can slide in and counts can pop. Hints expire after one animation; under reduced motion they are simply not used. |
| Reaction rates: last 60 s / last 5 min | **`state/reactionWindow.ts`** (new, pure) | Keeps timestamped **totals** snapshots and returns per-reaction differences over a window. Uses totals, not the capped animation deltas, so counts are exact from the moment the tab opened. |
| Toasts | **`toastReducer`** (new, pure) in `ToastProvider` | Queue of {id, text}; one shown at a time. |
| Theme | `ThemeProvider` | `localStorage["backrow.theme"]`. Not a secret. Projector keeps its own value. |
| Presenter secrets | `lib/presenterStore.ts` (existing) | `sessionStorage` only. No change in behavior. |
| Presenter step | **`state/presenterFlow.ts`** (new, pure) | `course → session → live`, derived from the secrets (no session ⇒ not live), plus "skip course". The step buttons may go back only where that's safe: Course is locked once a session uses it. |
| Audience UI: tab, sort, drafts, unseen counts | Audience screen `useReducer` (`state/audienceUi.ts`, pure) | Unseen questions since the Questions tab was last open; "New" poll badge until the Poll tab is viewed. |
| Projector view: mode (qa / poll), auto-rotate | Projector screen `useState` | Auto alternates every 8 s; any manual pick turns auto off, as in the design. |
| Session gate | `state/gate.ts` (existing) | Unchanged. |

Every new state module is pure and unit-tested without React, like `room.ts`.

## Token file layout

All plain CSS, as today. `styles.css` is replaced by:

```
src/styles/
  tokens.css      color tokens for .br-dark / .br-light (the design's exact variables),
                  plus spacing, type scale, radius (2px), z-index, motion durations/easings
  fonts.css       @font-face (self-hosted, see Dependencies)
  base.css        reset, body, focus-visible ring, visually-hidden, the global
                  prefers-reduced-motion rule
  motion.css      the keyframes (drift, rise, caret, lock, pulse, sweep, floatUp,
                  slideIn, pop, toast, dots, blink, grow, slideLeft)
  ui.css          primitives
  home.css  audience.css  presenter.css  projector.css  styleguide.css
src/theme/
  reactions.ts    label, icon path and color per reaction index (see gap 2)
  icons.ts        named SVG path strings
```

Inline styles from the mockups become classes. The few values computed at runtime (bar widths, burst positions, parallax offsets) use CSS custom properties set from React (`style={{"--w": "42%"}}`).

## New dependencies

| Package | Purpose | License | Size | Status |
|---|---|---|---|---|
| `uqr` 0.1.3 | QR code on the projector (renders to an SVG path; no canvas, zero dependencies) | MIT | 79 KB unpacked; **3.8 KB gzipped** in the bundle (`encode` only, measured in session 8; budget ≤ 8 KB), in the projector's lazy chunk only | **In use** (session 8) |
| `@fontsource/barlow` + `@fontsource/barlow-condensed` 5.3.0 | Self-hosted Barlow, as used in the designs; no request to Google Fonts | OFL-1.1 (open font, not a company asset) | ~1.6 MB unpacked each; only latin-subset woff2 for weights 400–700 is imported, about 7 files of ~15–25 KB, loaded on demand | **Needs your OK** |

Alternatives considered:
- **QR:** `qrcode` (MIT) has three runtime dependencies and was built for Node. `qrcode-generator` (MIT) is 555 KB unpacked. `lean-qr` (MIT, 69 KB) is a fine fallback if `uqr` disappoints.
- **Fonts:** if you'd rather add only the QR library, I'd use a system stack (`"Barlow", "Arial Narrow", system-ui, sans-serif`). Headings would lose the condensed look on most machines.

No other runtime dependencies: no router, state, animation or CSS libraries.

## Backend gaps

Features the designs show that the current backend can't support. Each degrades as described, and nothing is faked.

1. **Session title and course name.** The audience header shows "CS 483 · Algorithms / Dynamic programming", and the presenter's Session step has a "Session title" field.
   - Today `GET /sessions/:code` returns only `state` and `assistant`, and `POST /sessions` takes no title.
   - *Degrade:* the audience header shows "Live session" and the code. The Session title field is dropped. The course name still shows on the presenter console, which already knows it.
2. **Reaction set.** The designs show five labelled reactions: Got it, Love it, Confused, Too fast, Interesting. The backend has six fixed indices: 👍 ❤️ 😂 😮 🎉 🤔. The index is identity and the list is append-only.
   - *Degrade:* show the six real reactions in the design's style (line icon + label + color): 👍 Got it, ❤️ Love it, 😂 Funny, 😮 Interesting, 🎉 Nice one, 🤔 Confused.
   - There is no "Too fast". The labels and icons are a proposal; tell me if you want different ones.
3. **"Students here".** `memberCount` counts every connection, including the presenter's and the projector's, with no role breakdown.
   - *Degrade:* say "connected", not "students".
   - *Session 8:* the projector says "N connected" for the same reason.
4. **"N students tapped Confused in the last minute".** Reactions are taps (up to two per second per person), not people, and are counted only as totals.
   - *Degrade:* the alert counts taps in the last minute from totals deltas, with copy like "12 Confused taps in the last minute".
   - The alert threshold is a client constant, tuned in session 7.
   - "Most asked about X" appears only when the insights topics list is not empty.
5. **Changing a poll vote.** The server rejects a second vote (`ALREADY_VOTED`).
   - *Degrade:* the copy becomes "Your vote is in", and options lock after voting.
6. **"Your question" badge.** Question frames don't echo the asker's `requestId` and carry no owner marker, so the client can't know which questions are yours.
   - *Degrade:* no badge. Matching on text was rejected because it could mislabel someone else's identical question.
7. **Citation quotes.** `AssistantSource` has `title` and `page` only, with no passage text.
   - *Degrade:* chips read "[1] Lecture 04 · p. 3". Expanding a chip shows the document title and page, without a quote.
8. **"Helpful?" rating.** There is no endpoint. *Degrade:* omitted.
9. **Suggested questions.** There's no source for audience suggestions.
   - *Degrade:* the audience gets a row labelled "Try asking" with three generic starter prompts that work for any course ("What are the main ideas covered so far?"). They are never presented as what the class is asking. (Changed in session 5, when the side panel's spec asked for suggested prompts; kept by decision 8.)
   - The presenter panel shows the current insights topics as one-tap prompts, but only when they exist.
10. **Pause and resume.** The lifecycle is lobby → active → closed, one way.
    - *Degrade:* "Start session" (lobby → active).
    - "End session" (→ closed) asks for confirmation and says it can't be undone.
    - There is no "Session is live again".
11. **Presenter test questions.** Asks from the presenter's assistant panel count toward the course's daily limit (200) and appear in insights.
    - *Degrade:* the panel note says so.
12. **Live insights.** Insights are pull-only (`getAssistantInsights`).
    - *Degrade:* refresh every 30 s while the Live step is visible (Page Visibility API), plus a manual refresh.
    - *Cost (checked in session 7):* each refresh is one DynamoDB query over the session's asks (capped at `MAX_INSIGHT_ASKS`), plus small reads for topic labels, and no AI. At one every 30 s that's about 120 an hour per open console, and nothing while the tab is hidden.
13. **"Paused. Students see Session ended."** This follows from gap 10: once ended, students see "Session ended", and that is final.
14. **Taking back an upvote.** The design's upvote toggles, but the server has no way to remove an upvote, and a repeat is `ALREADY_UPVOTED`. Found in session 4.
    - *Degrade:* once you upvote, the button stays pressed. It is still focusable, but pressing it again does nothing.
15. **Empty question list on join.** The server skips the `questionList` frame when a session has no visible questions (and skips the reaction and poll snapshots when they're empty). So the client can't tell "empty" from "not arrived yet". Found in session 5.
    - *Degrade:* 1.5 s after joining with no list, the list counts as loaded (`questionsSettled`).
    - Every full list bumps `questionsEpoch`, and views treat it as a baseline: a list that arrives late never animates or counts as new.
    - *Cost:* after a reconnect, questions posted during the drop count as seen rather than new.
    - Always sending the list, even when empty, would remove the timer. That's a backend change, for later.
16. **A document stuck in "uploading".** If the browser's POST to S3 fails after the server has presigned it, the document record stays `uploading`. The server refuses to delete it (`DOCUMENT_BUSY`), and no ingest ever moves it on. Found in session 6.
    - *Degrade:* the upload row shows the failure, and the document row stays "Uploading…" with no delete button.
    - While it exists, the console keeps re-listing documents every 3 s on the Course step. That's one cheap GET each time, with no AI involved.
    - The fix would be an expiry on `uploading` records, or letting them be deleted. That's a backend change, for later.
    - *Mitigated in session 7 (decision 12):* such a document shows as "Upload interrupted. Re-upload the file." in a muted row once it has been uploading for over 2 minutes, or at once if its S3 upload failed in this tab. It no longer keeps the polling going.
17. **Live results and reactions are leading-edge throttled.** A vote, or a reaction tap, broadcasts only if it wins its window's claim (500 ms for poll results, 1 s for reactions). Others in the same window are written but not broadcast. So the last votes or taps of a burst don't show until the next one arrives, or until the poll closes (the final tally is always sent). Found in session 7, when two votes cast within half a second showed as one.
    - *Degrade:* none possible on the client without a way to ask for the current tally. Live bars and reaction counts can lag a burst; the closed poll's numbers are exact.
    - Also fixed on the client: results frames can arrive out of order with no timestamp. Votes only ever add, so the room reducer keeps the per-option maximum, and a stale "open" frame can't reopen a closed poll.
    - A trailing broadcast (one more send at the end of a busy window) would fix it. That's a backend change, for later.
    - Session 8: the same shows on the projector (two reactions in one second showed as one), so dev checks space reactions by more than 1 s as well as votes.

Not gaps, only mappings:
- The design's "Access code" field is the creator key, used when creating a course. Attaching an existing course asks for its "Course ID" and "Course token" by those names (session 6).
- A document's "Ready · 18 pages" comes from `DocumentSummary.pages`.
- "Answered in class" comes from the question state `answered`.
- The presenter's "Answered" toggle back is `restore`.

## Projector handshake

`/present/screen` must not carry the presenter token. It joins as an **audience** connection, read-only: it never posts, votes or reacts. It therefore sees exactly what students see: hidden questions stay hidden, and poll results arrive as broadcast.

It needs the session code, which is public because it's on the screen anyway:

1. The console's "Open projector view" calls `window.open("/present/screen")`.
2. The console tab answers on `BroadcastChannel("backrow.projector")` with `{sessionCode}` only, never a token.
3. If the projector is opened by hand and no console answers within 1 s, it shows a code entry box. It then runs the same `checkSession` gate as the audience.

## Motion and accessibility notes

- **Reduced motion.**
  - One global rule turns animations and transitions off.
  - Components that remove elements on `animationend` (bursts, floats, toasts) also use a timer, so nothing gets stuck when no animation runs.
  - Parallax is off.
  - Ambient chips are hidden rather than frozen.
- **Contrast.** The design's light and dark token values are checked by a unit test that computes WCAG contrast for every text/background pair actually used (session 2), and again by hand in session 8.
  - Known risks to check: `--t3` on `--nsoft`, orange badges in light mode, reaction colors on dark chips.
- **Hidden code input (Home).** The six boxes are `aria-hidden`. The real `<input>` keeps its label and the `code-hint` description, and it shows focus on the active box (as the design does).
- **Tabs (Audience).** The design uses `aria-current`; this becomes a proper `tablist` with `aria-selected`. Badges get text such as "3 new".
- **Live regions.**
  - Streamed answers are `aria-live="polite"`, updated per sentence rather than per delta, so screen readers aren't flooded.
  - Toasts use one polite region.
  - The confused alert is `role="alert"`.
- **Decorative home-page chips.** The ambient question chips ("Is this on the exam?") are illustration, are `aria-hidden`, and never claim to be live. Say so if you'd rather drop them.

## Session checklist

Each session ends with lint, typecheck, test and `build:web` green, a `git commit -s`, and a short report.

- [x] **1. Plan.** This document. Design files moved to `docs/design/`.
- [x] **2. Foundations.**
  - Token files, fonts (once approved), base, motion, `ThemeProvider` and toggle, `ToastProvider`.
  - The `ui/` primitives and the icon registry.
  - Router: `/present/screen`, plus `/dev/styleguide` (dev only, verified absent from the production build).
  - Style guide screen.
  - Contrast unit test.
  - `uqr` installed. Its bundle size is measured in session 8, when the QR code is built (until something imports it, it isn't in the bundle).
- [x] **3. Home.**
  - Code boxes with the lock animation, parallax starfield, ambient chips, click bursts, join gate (`lookupSession`), error states.
  - Tests for code cleaning and the gate flow.
  - *Differences from the mockup, and why:*
    - Typing a look-alike character (O/0, I/1/L, S/5, B/8, Z/2) shows a hint rather than being dropped silently, since codes never use them.
    - Empty boxes use `--line3`, not `--line2`, so the control's border meets 3:1.
    - On screens narrower than 520px, the drifting chips are hidden: they covered the footer and ran off the right edge.
    - The join button stays a real (disabled) button rather than a placeholder span.
- [x] **4. Audience: Questions, Poll, reactions.**
  - Header, tab bar with badges, composer with character count, Top/Newest sort, question cards (slide-in, count pop, "Answered in class", age).
  - Poll voting card, reaction dock and floats, toasts.
  - Gate, not-found and ended screens.
  - `activity.ts` and `audienceUi.ts` with tests.
  - *Differences from the mockup, and why:*
    - The Ask AI tab shows the pre-redesign assistant until session 5.
    - The server doesn't confirm a posted question to its sender. So "Posted anonymously" waits 1.2 s, and is dropped if a Q&A error (such as the 10-second rate limit) arrives first. In that case the draft is put back so the text isn't lost.
    - The character limit is the server's 500, not the mockup's 200.
    - The header shows "Live session" and the code (gap 1), and "N connected" (gap 3). Only connection changes are announced, not every change in the count.
    - Upvotes are one-way (gap 14). Votes lock once accepted, and "Vote counted" appears only after `voteAccepted` (gap 5).
    - On screens wider than 640px the screen stays a centered column.
    - The tabs are a real tablist: arrow keys, Home and End, one tab stop, and badge text for screen readers.
  - *Also fixed:* the pre-redesign stylesheet now loads before `ui.css`. Its `.card`, `.pill` and `.tag` had been overriding the primitives since session 2, which showed as title-cased tags and white focus rings instead of `--focus`.
  - *Bundle* (production build; one bundle for the whole app, so this is what a student downloads before fonts): JS 101.3 KB gzipped, up from 97.7 KB after session 3; CSS 7.1 KB gzipped, up from 5.9 KB. The audience screen's own code, measured separately with React and `@backrow/*` external (it includes the shared `ui/` primitives and the old assistant), is 27.1 KB minified, 9.9 KB gzipped. `audience.css` is 2.5 KB gzipped.
- [x] **5. Audience: Ask AI.**
  - `AssistantThread` with thinking dots, streaming caret, citation chips, not-found and failure states, timeout, and the no-course empty state.
  - Shared with the presenter panel. Tests for the thread view model.
  - *Built:*
    - The shared `AssistantThread`: privacy note, a thread with "Searching the course material", a streaming caret and styled `[n]` markers.
    - Citation chips with document and page only. Expanding a chip shows the full title and page, never a quote.
    - Notes for cut-short, lost-delta and cached answers.
    - Not-found and refused replies look like notices; failures look like errors, with "Ask again".
    - A composer that says why it's blocked.
    - Generic starter prompts (gap 9).
    - A polite live region that reads whole sentences only.
    - An Ask AI tab badge for answers that finish while you're on another tab.
    - Desktop (≥ 1024px): two columns, with the poll (only while one exists) and questions on the left and the assistant panel on the right. No tab bar there, and everything on screen counts as seen.
    - The old `components/Assistant.tsx` is removed.
  - *Fixed:*
    - Badges and new-question animation in sessions that start empty (gap 15). Session 4's test had a seed question, which hid this.
    - A class name collision: `.aud-left` was both the character counter and the new column. The counter is now `.aud-chars`.
  - *Verified on dev (headless Edge, 31 checks):*
    - No course: unavailable in both layouts.
    - An off-topic question gets the not-found reply, which needs no model call.
    - A second ask within 10 s is rate limited, and "Ask again" refills the question.
    - Badge and layout switching.
    - An answer with a citation chip, at phone and desktop width.
  - *Bedrock use:* the on-topic question ("What is memoization?") was answered once, in the first run. That run can't tell whether it was generated or served from the cache. Every later run was a cache hit ("served from a saved answer"). Off-topic asks cost one embedding each and no generation. About 10 asks of the course's 200 per day were used.
  - *Bundle:* JS 103.5 KB gzipped (101.3 KB after session 4); CSS 7.8 KB gzipped (7.1 KB). The audience screen's own code is 33.1 KB minified, 11.9 KB gzipped, with React and `@backrow/*` external. `assistant.css` is 1.4 KB gzipped.
- [x] **6. Presenter setup.**
  - Step nav, the Course step (create or attach, drop zone and browse, document rows with status and fail reasons, delete, the "token shown once" panel), the Session step, and "Create session and go live".
  - `presenterFlow.ts` with tests.
  - *Built:*
    - A step nav (Course material → Session → Live) with numbered dots, ✓ for steps behind you, `aria-current="step"`. Live stays disabled until a session exists. The console opens on Live when this tab already has a session.
    - **Course step.** New course (Course name, "Access code") or existing course (Course ID, Course token, checked against the server before anything is stored). After creating, a "Save your course token" panel shows the ID and token once, with copy buttons.
    - A drop zone with a keyboard-reachable "browse" button and multi-file picking. Files are checked in the browser first with the server's own rules (`classifyUpload`, the size limits, empty files), so a .pptx gets "Export to PDF" without a request.
    - Uploads go one at a time in drop order. Each has a progress bar from XHR upload events, since fetch reports no progress.
    - Document rows: "Ready · N pages", "Uploading…" or "Processing…" with dots, and "Failed" with the human reason from `FAIL_REASON_TEXT`. The list re-polls every 3 s while anything is in flight (`useCourseDocs`) and stops once all rows have settled.
    - Delete through a confirmation dialog. `ConfirmDialog` is a new primitive on native `<dialog>`: the page behind is inert, Escape cancels, and focus starts on Cancel.
    - The security note: the access code and course token are forgotten when the tab closes, and are never put in a link.
    - **Session step.** Names the course and its count of ready documents, warns when none are ready yet, and offers "Create session". There's no title field (gap 1).
    - **Live join card.** "Join at <host>", the 56px code, Copy link (toast), and Start session. End session asks first and says it's final. A status line shows "Not started / Live · N connected / Ended", and "Start a new session" appears once the session has ended. The live panels below it are still the pre-redesign ones until session 7.
    - Once a session exists, the course can't be swapped, though documents can still be added or deleted.
    - `presenterFlow.ts` (steps, marks, lock, summaries, lifecycle button, status line) and `uploads.ts` (validation, upload queue, document labels), with 28 tests. The old `components/Course.tsx` is removed.
    - Error text says "access code" instead of "creator key".
  - *Departures from the mockup:*
    - The button reads "Create session", not "Create session and go live". Sessions start in the lobby, and the presenter starts them from the join card.
    - No "Open projector view" link yet: the projector is a placeholder until session 8.
    - The drop zone also takes .txt and .md, which the backend accepts, and its hint says so.
    - "Continue without course material" when no course is attached, since the step is optional.
  - *Fixed:* reloading the console after ending a session sat on "Connecting…". The server refuses the presenter's rejoin with `SESSION_CLOSED` and sends no state back. It now reads "Ended" and offers a new session.
  - *Found:* gap 16 (a document stuck in "uploading").
  - *Verified on dev (headless Edge, 39 checks, run in both themes, AI-free):*
    - Creating a course with a wrong access code is rejected (`INVALID_CREATOR_KEY`), so no course was created.
    - Attaching with a wrong token is rejected. Attaching the existing dev course by ID and token works.
    - A .pptx is refused in the browser. A fake PDF and a whitespace-only .txt upload with progress, show Uploading… or Processing…, then fail with "This file isn't a valid PDF." and "No text could be found in this file.". Both fail before any embedding call.
    - Delete: Escape cancels, Delete removes. The run then checks that the course is back to exactly its original documents, and it deletes any `e2e-` leftovers in a finally block.
    - Create session, big code, copy link (clipboard read back), Start, course locked, End (Cancel keeps it live, confirm ends it), reload, and start a new session.
    - Secrets are in sessionStorage only, never in the URL, localStorage or cookies. No horizontal overflow at 390px.
  - *Bundle:* JS 107.2 KB gzipped (103.5 KB after session 5); CSS 9.0 KB gzipped (7.8 KB). The audience screen's own code is unchanged at 11.9 KB gzipped. The presenter screen's own code is 13.7 KB gzipped, with React and `@backrow/*` external.
- [x] **7. Presenter live console.**
  - Join card restyle only (built in session 6), reaction rates over 5 min, moderation list (answer/restore, hide/restore, NEW tag, dimmed hidden questions).
  - Poll control (draft composer → launch → close → new), insights card with auto-refresh, confused alert, collapsible assistant panel, toasts.
  - `reactionWindow.ts` with tests.
  - *Built first:* the gap 16 mitigation (decision 12): `isInterrupted` and `needsPolling` in `uploads.ts`, the muted "Upload interrupted. Re-upload the file." row, and immediate marking when this tab's S3 POST fails.
  - *Built:*
    - **Layout.** Three columns that wrap: join card and reactions; questions; poll and insights. The course assistant is a sticky right-side panel. Below 1100px everything stacks.
    - **Reactions, last 5 min.** One bar per reaction (icon, label, color), sized against the busiest, with a count that pops when it rises. The server sends only running totals, so `reactionWindow.ts` samples them and subtracts. The totals the console first sees (the join snapshot, or zeros if none comes within 1.5 s) are the baseline, so taps from before the console opened never count.
    - **Confusion alert.** `confusion.ts`: it fires at 5 "Confused" taps within 60 s (`CONFUSED_ALERT_TAPS`, `CONFUSED_WINDOW_MS`) and stays quiet for 5 minutes after firing (`CONFUSED_REARM_MS`), dismissed or not. The copy says taps, not students (gap 4). "Most asked about" appears only when insights have a shared topic.
    - **Questions.** Ordered open → answered → hidden, by votes within each. A question that arrives while the console is open slides in with a NEW tag for a minute. Snapshots (opening, reconnecting) never count as new. Counts tick when they change. "Mark answered" toggles to a pressed "Answered" and back (restore). Hide/Restore, with hidden questions dimmed and struck through.
    - **Poll.** A composer (question, 2–6 options, a duplicate check), then DRAFT → Launch, OPEN with live bars (the leader in the primary color) → Close, CLOSED → New poll.
    - **Insights.** Asked, answered and not-in-material tiles, plus in-progress and failed counts when there are any, and the shared topics. It refreshes on join, then every 30 s while the tab is visible (gap 12), with a manual Refresh.
    - **Course assistant panel.** The session 5 `AssistantThread`, now with a presenter wording (`who="presenter"`, including gap 11's note about the daily limit), the course name and ready-document count, and insight topics as prompts only when they exist (gap 9). It collapses to a vertical "Course assistant" tab, and that choice is kept in sessionStorage.
    - **Toasts** only for transitions the server confirmed: a moderation toast waits for the question to come back in its new state, and session and poll toasts fire on the state frames. A reload's snapshot never toasts.
    - **Keyboard shortcuts** (`shortcuts.ts`): S start, E end (asks first), C copy link, P launch or close the poll, J/K move through questions, M answer or undo, H hide or restore, A toggle the assistant, / ask, R refresh insights, ? help. Shortcuts are off while typing, inside a dialog, and with Ctrl, Alt or ⌘. The "?" dialog and a header button list them.
    - The legacy `Questions`, `Poll`, `Reactions`, `Insights` and `common` components are removed, and **`styles.css` is deleted**. `.center` moved to `ui.css`.
    - Tests: `reactionWindow`, `confusion`, `moderation`, `shortcuts`, the gap 16 additions to `uploads`, and two new room tests (47 new in all; 336 web tests).
  - *Departures from the mockup:*
    - No "New chat" button in the assistant header: the thread is the room's ask list, and clearing it would need a new room action for a cosmetic gain.
    - Reactions show all six backend reactions (decision 2), not the mockup's five.
    - Topics read "Asked by several students" with an ask count, not "Confusing right now" with a student count (gap 4: counts are asks).
    - Answered questions sink below open ones. In the mockup they stay in vote order.
    - A keyboard button in the header opens the shortcuts help. The mockup has no shortcuts.
  - *Fixed:*
    - **Poll results frames out of order** made a bar shrink (gap 17). They are now monotonic.
    - **The reaction window took its baseline on join**, before the snapshot arrived, so a reload counted every earlier tap as new and re-fired the alert. The first sample is now a real totals frame or the settle timer.
  - *Found:* gap 17 (leading-edge throttled results and reactions).
  - *Verified on dev (headless Edge):*
    - **Live console, 51 checks:** opening on Live; insights auto-load; presenter assistant wording and subtitle; no prompt row without topics; "?" help, with shortcuts off in the dialog and while typing; S starts (toast after the server confirms); two student sockets ask, so NEW tags show; an upvote reorders and ticks; Mark answered reaches students, toggles back; Hide dims and sorts last; Restore; J/M/H by keyboard; draft → P launches → live 50/50 bars → Close → final tally → New poll/Cancel; 6 Confused taps fire the alert, dismissing holds it through 6 more; / focuses the assistant; R refreshes insights; collapse is kept across reload; A reopens; a reload doesn't mark questions NEW or re-alert; no overflow at 1024px or 390px; E asks, then ends.
    - **Gap 16, 6 checks:** the documents API was mocked over CDP, so no stuck document was created on dev. A 3-minute-old upload is muted with the re-upload text and no delete button, and causes no polling. An upload whose S3 POST fails is interrupted at once.
    - **Re-runs:** the session 6 setup check (39, in both themes) and the session 4 audience check (41). Both scripts now space their votes across a results window (gap 17).
    - **AI use:** one ask, "What is memoization?", in the first run: an exact-cache hit ("Served from a saved answer"), which is one DynamoDB read and no Bedrock call. Every later run skipped it. Nothing else touched the assistant.
  - *Bundle:* JS 111.8 KB gzipped (107.2 KB after session 6); CSS 8.7 KB gzipped, down from 9.0 KB with `styles.css` gone. The audience screen's own code is 12.3 KB gzipped (11.9 KB; the thread gained the presenter wording and options). The presenter screen's own code is 21.6 KB gzipped (13.7 KB), with React and `@backrow/*` external. `live.css` is 2.3 KB gzipped.
- [x] **8. Projector and polish.**
  - Projector (`/present/screen`, lazy-loaded):
    - Handshake over `BroadcastChannel("backrow.projector")`. The console answers a hello with `{type, sessionCode}`, built field by field, and announces a new code when the presenter starts another session. If nothing answers within 1 s, a typed-code box appears. Either way the code goes through the same `checkSession` gate as the audience.
    - Huge join code, "Join at <host>", and a real QR of the join link: `uqr` in the browser, black on white with a 4-module white quiet zone in both themes. A unit test paints the rendered SVG path back to pixels and decodes it with `jsqr` (dev dependency, Apache-2.0); the browser check decodes the on-screen QR too. `uqr` costs 3.8 KB gzipped.
    - "N connected", six reaction totals, capped rising bubbles (12 at once, removed on a timer, none under reduced motion), top 4 open questions with FLIP re-sort, slide-in, count pop and a NEW tag, live poll bars with the leader highlighted.
    - Questions / Poll / Auto. Auto alternates every 8 s and pauses while the pointer or focus is on the content. With no live poll it stays on Questions. Any manual pick turns it off.
    - Its own theme toggle (`backrow.theme.projector`), a fullscreen button, and a cursor and toolbar that hide after 2.5 s still (keyboard focus brings the toolbar back).
  - "Open projector view" in the console header (`window.open(..., "noopener")`).
  - Polish:
    - Every screen is its own lazy chunk; an error boundary per screen, keyed by route.
    - WCAG 2.1.4 shortcuts switch (decision 14). The browser check also found the help's own switch let shortcuts fire while focused; fixed and tested.
    - Reaction buttons' accessible name now contains the visible count (2.5.3). The join codes spell themselves out with hidden text instead of `aria-label` on a span. The live console gets a hidden `<h1>`, and the reaction dock and projector toolbar are landmarks.
    - Meta description, `robots.txt` and an SVG favicon.
  - Results:
    - axe 4.14 on 9 route states × 2 themes × phone and desktop: 0 violations of any impact.
    - Lighthouse 12.8 mobile on `/join/:code`: performance 96–97, accessibility 100, best practices 100, SEO 100 (3 standalone runs). Before the route split it was 81 / 100 / 96 / 82.
    - Screenshots: [docs/design/screens/](design/screens/).
  - Departures, for approval:
    1. "N connected", not "students here" (gap 3: the count includes the presenter and the projector).
    2. All six reactions (gap 2), as on the other screens.
    3. Only open questions make the top 4; answered ones leave the screen.
    4. Auto stays on Questions while there's no live poll, rather than showing an empty poll view.
    5. The toolbar hides with the idle cursor.
    6. The projector keeps the (public) session code in its own tab's `sessionStorage` so a reload works without the console.
    7. Every route is lazy-loaded, not only the projector. That's where the Lighthouse gain came from.

## Decisions

Settled on 2026-12-04. Future sessions should not ask about these again.

1. **Fonts.** Barlow and Barlow Condensed are self-hosted via `@fontsource` (OFL-1.1). Approved as built: latin subset, only the weights the screens use.
2. **Reactions.** The six backend reactions use the labels Got it, Love it, Funny, Interesting, Nice one and Confused. They are drawn as stroke icons, not emoji. Approved as built. The backend indices and their order are unchanged.
3. **Home drifting chips.** Kept. They are decorative, `aria-hidden`, generic example questions that never claim to be live, and they are off under `prefers-reduced-motion`.
4. **`uqr` size check.** Moved to session 8, where the QR code is built.
5. **Home departures from the mockup** (approved 2026-12-04, after session 3):
   - A look-alike character (O/0, I/1/L, S/5, B/8, Z/2) shows a hint instead of being dropped silently.
   - Empty code boxes use `--line3` borders, for 3:1 contrast.
   - Drifting chips are hidden on screens narrower than 520px.
   - The join button is a real disabled button, not a placeholder span.
6. **Audience departures from the mockup** (approved 2026-12-04, after session 4):
   - "Posted anonymously" waits 1.2 s and is dropped on a Q&A error, which puts the draft back.
   - Upvotes are one-way (gap 14).
   - The question limit is the server's 500 characters.
   - The audience screen is a 640px centered column (until session 5's desktop layout).
7. **Audience desktop layout** (asked for 2026-12-04, built in session 5):
   - At ≥ 1024px the audience screen is two columns: Questions and Poll on the left, the course assistant as a right-side panel (header, streamed answers, citations, suggested prompts).
   - Below 1024px it stays the Ask AI tab.
8. **Audience suggested prompts** (approved 2026-12-04, after session 5): keep the three generic starters in a row labelled "Try asking" (gap 9).
9. **Empty question list** (accepted 2026-12-04): gap 15's settle timer and snapshot baselines, including the reconnect trade-off.
10. **Presenter scope moved into session 6** (asked for 2026-12-04): session create with the big join code, copy link, and Start/End (End asks for confirmation, since it's final). These were planned for session 7's join card.
11. **Presenter setup departures** (approved 2026-12-04, after session 6): "Create session" rather than "Create session and go live"; no "Open projector view" link until session 8; the drop zone also takes .txt and .md; "Continue without course material" when no course is attached.
12. **Gap 16, frontend mitigation** (asked for 2026-12-04, built at the start of session 7):
    - A document that has been "uploading" for more than 2 minutes shows as "Upload interrupted. Re-upload the file." in a muted style.
    - A document whose S3 upload failed in this tab is marked interrupted at once.
    - Interrupted documents don't keep the 3 s polling going, so polling stops when only they remain.
    - Gap 16 stays open for the backend fix (letting stuck uploads be deleted or expire).
13. **Presenter live departures** (approved 2026-12-04, after session 7): no "New chat" button; all six reactions; "Asked by several students" with ask counts; answered questions sink below open ones; a keyboard-shortcuts button in the header.
14. **Shortcuts can be turned off** (asked for 2026-12-04, WCAG 2.1.4): a "Keyboard shortcuts" switch in the "?" dialog, on by default and saved in localStorage (`backrow.shortcuts`, read and written in try/catch). When it's off, no single-key shortcut fires, "?" included; the header button still opens the dialog.
