# Good first issues (drafts)

Eight small, scoped issues drawn from real gaps in the code. Each is meant to be
pasted into GitHub as its own issue with the **good first issue** label. None of
them needs an AWS account: the unit tests and `npm run dev:web` against any
deployed stack are enough, and most need only the tests.

Once they're filed, this file can be deleted.

---

## 1. Add a favicon and app icon to the web app

**Context.** `apps/web` has no icon. Every page load requests `/favicon.ico`
and gets a 404 (visible in the browser console), and the tab and home-screen
bookmark show a blank page icon. Students often add the join page to their
phone's home screen.

**Files.** `apps/web/index.html`, `apps/web/public/` (new icon files).

**What to do.** Add a simple SVG favicon (a plain "B" mark is fine) plus a
180×180 PNG `apple-touch-icon`, and link both from `index.html`.

**Acceptance criteria**
- [ ] No `/favicon.ico` 404 in the console on `/`, `/join/<code>` and `/present`
- [ ] The icon shows in the browser tab and as an iOS home-screen icon
- [ ] `npm run build:web` includes the icons in `apps/web/dist`

---

## 2. Give the Q&A moderation buttons meaningful accessible names

**Context.** On the presenter's Q&A list, every question has buttons labeled
just "Answered", "Hide" or "Restore". A screen reader user tabbing through the
list hears "Answered, button" repeatedly with no hint which question it acts on.

**Files.** `apps/web/src/components/Questions.tsx` (the `presenter` branch, around the
`moderateQuestion` calls).

**What to do.** Add an `aria-label` to each moderation button that includes the
action and a short excerpt of the question, e.g. "Mark answered: Is the midterm
open book?". Truncate long questions (about 60 characters).

**Acceptance criteria**
- [ ] Each moderation button has an `aria-label` naming the action and the question
- [ ] Visible button text is unchanged
- [ ] `npm run lint` and `npm run typecheck` pass

---

## 3. Keyboard support for the "New course / Use existing" tabs

**Context.** The presenter's course panel uses `role="tablist"` and
`role="tab"`, but doesn't implement the rest of the
[WAI-ARIA tabs pattern](https://www.w3.org/WAI/ARIA/apg/patterns/tabs/):
arrow keys don't move between tabs, both tabs are in the tab order, and the
forms aren't marked as tab panels.

**Files.** `apps/web/src/components/Course.tsx` (`CourseSetup`).

**What to do.**
- Left and Right arrow keys move focus and selection between the two tabs.
- Use a roving `tabIndex`: 0 on the selected tab, -1 on the other.
- Give each form `role="tabpanel"`, with `aria-labelledby` pointing at its tab and `aria-controls` on the tab pointing back.

**Acceptance criteria**
- [ ] Tab reaches the selected tab once; arrow keys switch tabs
- [ ] Tabs and panels are linked with `aria-controls` / `aria-labelledby`
- [ ] Mouse behavior is unchanged

---

## 4. Show feedback (and a fallback) when copying the course token

**Context.** After creating a course, the presenter sees the course token once,
with a "Copy" button. That button gives no feedback, and
`navigator.clipboard` is undefined on non-HTTPS origins (for example a LAN IP
during development), so the click can silently do nothing. The token can't be
recovered, so this matters. The join-link button in `Presenter.tsx` already
shows "Copied".

**Files.** `apps/web/src/components/Course.tsx` (the `created` view),
optionally a small shared helper next to it.

**What to do.** Show "Copied" for about 1.5 s after a successful copy. If the
clipboard API is missing or the copy fails, select the token text so the user
can copy it by hand, and say so.

**Acceptance criteria**
- [ ] A successful copy shows "Copied" briefly
- [ ] When the clipboard is unavailable, the token text is selected and a short hint is shown
- [ ] The join-link copy button keeps working as before

---

## 5. Unit tests for the web app's router and presenter storage

**Context.** `apps/web/src/state/` has reducer tests, but two small modules
with real logic have none.
- `lib/router.ts` `parseRoute`: trailing slashes, case, URL-encoded codes, and unknown paths.
- `lib/presenterStore.ts`: load and save when storage is empty, holds corrupt JSON, or throws (private browsing).

**Files.** New `apps/web/src/lib/router.test.ts` and
`apps/web/src/lib/presenterStore.test.ts`. The root Jest config already picks
them up. `presenterStore` takes the storage object as a parameter, so tests can
pass a fake.

**Acceptance criteria**
- [ ] `parseRoute` tests cover `/`, `/present`, `/present/`, `/join/k7mxqp` (uppercased), an encoded code, and an unknown path
- [ ] `presenterStore` tests cover a round trip, missing data, corrupt JSON, a `setItem` that throws, and removal when saving `{}`
- [ ] `npm test` passes

---

## 6. Auto-refresh the assistant insights panel

**Context.** The presenter's "Assistant insights" panel only updates when
"Refresh" is pressed. During a lecture the presenter wants it to stay roughly
current without clicking. The server has no push for insights; the client
sends `getAssistantInsights` on demand (see `docs/architecture.md`).

**Files.** `apps/web/src/components/Insights.tsx`.

**What to do.** While the panel is shown, the presenter is joined and the
session has a course, request insights on mount and then every 30 seconds.
Stop when any of those stops being true, and when the tab is hidden
(`document.visibilityState`). Keep the Refresh button.

**Acceptance criteria**
- [ ] Insights load without pressing Refresh, then refresh every 30 s
- [ ] No requests while the tab is hidden, or for a session without a course
- [ ] The interval is cleared on unmount (no requests after leaving `/present`)

---

## 7. Bump `@types/node` to match the Node 22 runtime

**Context.** The project runs on Node 22 everywhere: `engines`, `.nvmrc`, CI
and the Lambda runtime. But the root `devDependencies` still pin
`"@types/node": "^20.14.0"`, so TypeScript type-checks against Node 20 APIs and
can miss or wrongly flag Node 22 ones.

**Files.** `package.json`, `package-lock.json`.

**What to do.** Update to the latest `@types/node` 22.x
(`npm install -D @types/node@^22`), then fix any type errors that surface.

**Acceptance criteria**
- [ ] `@types/node` is `^22.x` in `package.json` and the lockfile
- [ ] `npm ci`, `npm run typecheck`, `npm test` and `npm run synth` pass

---

## 8. Update `docs/branching.md` for outside contributors

**Context.** `docs/branching.md` was written for the original two-person team:
"the other engineer reviews", "Engineer A owns realtime + infra, Engineer B
owns app + RAG". It doesn't mention forks, the DCO sign-off or CI requirements
for outside PRs, so it now disagrees with `CONTRIBUTING.md`.

**Files.** `docs/branching.md`. Leave the ADRs in `docs/adr/` as they are:
they're historical records.

**What to do.** Rewrite it for a fork-based flow: branch naming, small PRs,
required checks (CI + DCO), squash merges to `main`, and that `main` deploys
the maintainer's dev stack. Keep the note that changes to `packages/shared`
need a closer review. Link to `CONTRIBUTING.md` instead of repeating it.

**Acceptance criteria**
- [ ] No references to two engineers or Engineer A/B
- [ ] Consistent with `CONTRIBUTING.md` (fork → branch → PR, `git commit -s`, CI green)
- [ ] Still explains the `packages/shared` contract rule
