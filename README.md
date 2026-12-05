# Backrow

[![License: Apache-2.0](https://img.shields.io/badge/License-Apache_2.0-blue.svg)](LICENSE)

Serverless real-time audience engagement platform on AWS — live polls, Q&A,
reactions, and a RAG course-assistant. API Gateway WebSockets + Lambda +
DynamoDB, with cost-first infrastructure (see `docs/adr/0001` and `0002`).

**Status: complete.** Phases 0–3 and the web app (3.5) are done: sessions,
join-by-code, live polls, Q&A and reactions; a RAG course assistant with
streamed, cited answers, an answer cache, presenter insights and cost caps; and
one web app for the audience and the presenter. Scale hardening (Phase 4) and a
real-user pilot (Phase 5) are future work. The assistant was verified live on
dev on 2026-11-30, including generated answers and the answer cache.

**Live demo:** https://backrow-b1s.pages.dev (open `/present` to run a session;
students join at `/join/<code>`)

**Demo video:** TODO

See `docs/roadmap.md` for the plan, `docs/architecture.md` for the message
contract and table design, and `PHASE3.1-SETUP.md` / `PHASE3.2-SETUP.md` for
courses and the assistant.

## Results

- **35 ms** message delivery between two clients, measured with clock-offset
  correction (Phase 1).
- **200-client load test**: 200/200 votes acknowledged, and **58x less
  fan-out** than relaying every event, from coalesced broadcasts (Phase 2).
- **Streamed, cited RAG answers** grounded in uploaded course material, sent
  only to the student who asked, with a two-tier answer cache, presenter
  insights that never identify a student, and per-course daily cost caps
  (Phase 3).
- **432** unit tests across **21** suites, plus a headless-browser
  run of the web app against dev (34 checks).

## Web app (`apps/web`)

One Vite + React app with four routes: `/` (join by code, or start
presenting), `/join/:code` (audience, built for phones), `/present`
(presenter console) and `/present/screen` (projector view, opened from the
console's "Open projector view"). Each route is its own lazy-loaded chunk.
Screenshots of every route, in both themes, on phone and desktop, are in
[docs/design/screens/](docs/design/screens/).

```bash
cp apps/web/.env.example apps/web/.env.local   # fill in HttpUrl and WebSocketUrl from the stack outputs
npm run dev:web                                # http://localhost:5173
npm run build:web                              # -> apps/web/dist
```

**Deploy to Cloudflare Pages** (free). Build with the real endpoints in
`.env.local` (or set `VITE_HTTP_URL` / `VITE_WS_URL` in the shell), then:

```bash
npm run build:web
npx wrangler pages deploy apps/web/dist --project-name backrow
```

`apps/web/public/_redirects` (`/* /index.html 200`) makes deep links such as
`/join/K7MXQP` work. The HTTP API and the docs bucket already allow any origin,
so the Pages domain needs no infra change.

**Presenter secrets.** The creator key, course token and presenter token are
kept in the browser tab's `sessionStorage` only. They survive a reload of that
tab (so the presenter can rejoin) but not closing it, aren't shared with other
tabs, and are never put in a URL, so they can't leak through history, referrers
or a copied join link. Only the join code goes in the link. A course token is
shown once when the course is created; save it to attach the course again
later.

**Projector view.** `/present/screen` joins as a read-only audience
connection, so it shows exactly what students see. It gets the session code
from the console tab over `BroadcastChannel` (the code only, never a token).
Opened by hand in a browser with no console, it asks for the code. The QR
code of the join link is generated in the browser (`uqr`); nothing is sent to
a QR service.

## Repo layout

```
backrow/
  infra/            # CDK app: WebSocket + HTTP API, Lambda, DynamoDB, SSM, S3, S3 Vectors
  packages/
    shared/         # message schemas, table keys, session codes, course contract
    client/         # browser WebSocket layer: heartbeat, reconnect, resync
    realtime/       # Lambda handlers: connect, disconnect, message, sessions;
                    #   poll, Q&A and reaction logic lives in realtime/src/lib
    rag/            # course + document handlers, extraction, chunking, embedding
  apps/
    web/            # React + Vite app: audience, presenter, projector (npm run dev:web)
    harness/        # dev harness for the two-tab demo (npm run harness)
  scripts/          # load test, smoke tests, RAG eval
  docs/             # roadmap, ADRs, architecture, branching
```

## First-time setup (new developer)

Each developer deploys Backrow into **their own AWS account**. Nobody shares
credentials, and nobody can clobber anyone else's stack. Everything here is
scale-to-zero, so a personal stack costs effectively nothing when idle.

You need Node.js 22 (`.nvmrc` pins the version) and your own AWS account.

**1. Install and configure the AWS CLI.**

```bash
aws --version          # need v2; install from https://aws.amazon.com/cli/ if missing
aws configure          # access key, secret, region us-east-1, output json
aws sts get-caller-identity   # copy the 12-digit Account value
```

Create the access key under IAM → Users → *your user* → Security credentials →
Create access key → "Command Line Interface (CLI)". Never share or commit it.

**2. Set a budget alarm before deploying anything.** Non-negotiable — it's the
tripwire that catches a mistake in a day instead of at month-end. In the
[Budgets console](https://console.aws.amazon.com/costmanagement/home#/budgets):
Create budget → Customize (advanced) → Cost budget → Monthly, Recurring,
Fixed, **$1** → alert threshold on **Actual** at 80% → your email.

Plain cost budgets and their alerts are free. Skip "budget actions".

If the Budgets console denies you access, sign in as the account root user and
enable **IAM user and role access to Billing information** in Account settings.

**3. Bootstrap your account.** Once per account and region, ever. Creates the
`CDKToolkit` stack (S3 assets bucket, ECR repo, deploy roles).

```bash
npx aws-cdk@2 bootstrap aws://<YOUR_ACCOUNT_ID>/us-east-1 --termination-protection
```

Verify:

```bash
aws cloudformation describe-stacks --stack-name CDKToolkit \
  --query "Stacks[0].StackStatus" --output text          # CREATE_COMPLETE
aws ssm get-parameter --name /cdk-bootstrap/hnb659fds/version \
  --query Parameter.Value --output text                  # 32 or higher
```

**4. Clone and deploy.**

```bash
git clone https://github.com/rohangoud17/BackRow.git
cd BackRow
npm install
npm run deploy:dev
```

On Windows PowerShell, set the region explicitly first with
`$env:AWS_REGION = "us-east-1"`; on macOS/Linux use `export AWS_REGION=us-east-1`.

Then run the smoke test below. If all of this worked without asking anyone a
question, the onboarding docs are doing their job — if it didn't, fix this
section rather than telling the next person what to do.

### Working in a shared account

If two developers ever do share one account, don't both deploy `dev` — you'll
fight over the same CloudFormation stack. Every resource name derives from the
`env` context value, so take a private stack instead:

```bash
cd infra
npx cdk deploy Backrow-<yourname> --context env=<yourname> --require-approval never
```

That yields `Backrow-<yourname>` with its own table, config parameter, and
endpoints. Reserve `dev` as the shared stack that CI deploys on merge to `main`.

## Dev loop

```bash
# 1. Install everything (npm workspaces — one install from the root)
npm install

# 2. Build, lint, typecheck, and run unit tests (what CI runs on every PR)
npm run build
npm run lint
npm run typecheck
npm test

# 3. Synthesize the CloudFormation without deploying (no AWS creds needed)
npm run synth

# 4. Deploy the dev stack (needs AWS creds; env name defaults to "dev")
npm run deploy:dev
```

`deploy:dev` prints outputs you'll need:

- `WebSocketUrl` — `wss://…` connect URL
- `HttpUrl` — HTTP API base; health check at `/health`
- `TableName`, `ConfigParamName`

### Smoke test after deploy

Health and config:

```bash
curl "<HttpUrl>/health"
# -> {"status":"ok","service":"backrow","environment":"dev","phase":3,"configOk":true}
```

**The Phase 1 milestone — two clients, one session.** Create a session, then
open two terminals and watch a message cross between them.

```bash
# 1. Create a session. Save the sessionCode; the presenterToken is shown once.
curl -X POST "<HttpUrl>/sessions"
# -> {"sessionCode":"KQ7MTX","state":"lobby","presenterToken":"…"}
```

```bash
# 2. Terminal A — audience member
npx wscat -c "<WebSocketUrl>"
> {"type":"join","sessionCode":"KQ7MTX","displayName":"A"}
< {"type":"joined","sessionCode":"KQ7MTX","state":"lobby","role":"audience","memberCount":1}
```

```bash
# 3. Terminal B — second audience member
npx wscat -c "<WebSocketUrl>"
> {"type":"join","sessionCode":"KQ7MTX","displayName":"B"}
< {"type":"joined",…,"memberCount":2}
```

Terminal A also receives `{"type":"presence","memberCount":2}` when B joins.
Now broadcast from B:

```bash
> {"type":"broadcast","text":"hello room"}
```

Terminal A receives:

```json
{"type":"message","sessionCode":"KQ7MTX","from":"…","fromRole":"audience","displayName":"B","text":"hello room","sentAt":1753…}
```

Senders never receive their own echo. Closing terminal B sends A a `presence`
update with the lower count.

Other things worth trying:

```bash
> {"type":"ping"}                                    # -> pong (the heartbeat)
> {"type":"broadcast","text":"x"}                    # before join -> NOT_JOINED
> {"type":"join","sessionCode":"XXXXXX"}             # -> SESSION_NOT_FOUND
> not json                                           # -> BAD_REQUEST, socket stays open
> {"type":"presenterJoin","sessionCode":"KQ7MTX","presenterToken":"<token>"}
```

See `docs/architecture.md` for the full message contract and table design.

### Browser harness (the two-tab demo)

`wscat` proves the protocol; the harness proves the *client layer* — heartbeat,
automatic reconnect, resync, and latency measurement.

```bash
npm run harness      # bundles @backrow/client, serves on http://localhost:5173
```

Open that URL in **two tabs**. In each: paste the `HttpUrl` and `WebSocketUrl`
from your deploy outputs, click **Create session** in the first tab, copy the
code into the second, then **Connect & join** in both. Type in one tab's
broadcast box and it appears in the other.

Four things worth watching:

- **Heartbeat RTT** — a true round trip on one clock. Always trustworthy.
- **Delivery (corrected)** — one-way. `sentAt` comes from the *server's* clock,
  so the raw subtraction includes your machine's clock offset from AWS, which
  is often over a second. The harness corrects it using an NTP-style estimate
  from the ping/pong and shows the raw value alongside so you can see the gap.
- **Reconnect** — turn wifi off for a few seconds. The state chip goes
  `reconnecting`, then `open`, and the client silently re-sends the join. No
  action needed from the page; membership is restored automatically.
- **Presence** — closing one tab drops the other's member count.

The harness bundle (`apps/harness/client.js`) is generated and gitignored.

### Load testing

The harness proves the features work. This proves the *architecture* works —
specifically the bet in ADR 0001 that a Lambda looping over the connection table
can fan out to a lecture hall, so we never pay for an always-on Redis.

```bash
node scripts/loadtest.mjs --ws wss://... --http https://... --clients 300 --duration 60

# or through npm, which needs the long flag names (see below)
npm run loadtest -- --wsUrl wss://... --httpUrl https://... --clients 300
```

`--ws` is npm's own shorthand for `--workspaces`, so `npm run loadtest -- --ws
...` never reaches the script — npm consumes the flag and tries to run
`loadtest` in every workspace. Use `--wsUrl`/`--httpUrl` under npm, or invoke
node directly.

It creates a session, ramps 300 real WebSocket clients in with jitter, has the
presenter open a poll, and has everyone vote and react like a room of students.
This costs real money against a real account — check your budget alarm first.

Two numbers carry the verdict. **Votes accepted** below the client count means
votes were lost, which is the only result that would send us back to the design.
**Reaction frames per second** should track the one-second broadcast window times
the room size, not the tap rate; if it tracks the tap rate, coalescing has
regressed and the fan-out cost is quadratic again.

Every simulated student gets its own `clientId`, generated directly rather than
read from storage. That matters: voter identity is a persisted browser id, so
clients sharing one would produce 1 vote and N-1 `ALREADY_VOTED` errors — a run
that measures nothing while looking like a bug.

### Client library

`packages/client` is the framework-agnostic WebSocket layer that the audience
and presenter React apps will both import, so reconnect logic lives in exactly
one place:

```ts
import { BackrowClient, createSession } from "@backrow/client";

const client = new BackrowClient({ url: WS_URL });
client.on("message", (m) => { /* typed ServerMessage */ });
client.on("latency", (ms) => { /* heartbeat RTT */ });
client.connect();
client.join("XT7A4G", "Rohan");   // replayed automatically on every reconnect
```

It handles all three API Gateway limits: heartbeat every 4.5 min (idle drop is
10), proactive socket rotation at 1h50m (hard cap is 2h), and join replay on
reconnect, since a new socket has no server-side session membership. Reconnect
backoff is jittered so a whole lecture hall recovering from a blip doesn't
retry in lockstep and hit the 500-connections-per-second account quota.

## Configuration & secrets

Non-secret app config is a JSON document in **SSM Parameter Store** at
`/backrow/<env>/config`. Secrets go in SSM `SecureString` — never in the repo.
`.env.example` documents local shell variables; copy it to `.env` (gitignored).

See `docs/adr/0001-phase0-decisions.md` for why, and the cost posture.

### The course creator key

Creating a course (`POST /courses`) requires the `x-creator-key` header to
match a SecureString you create by hand — CloudFormation can't create
SecureStrings, and a secret shouldn't live in a template. Until Cognito lands
in Phase 4, this key is what you hand a professor so they can set up a course.

```bash
# Create it once per environment (48 random bytes as hex).
aws ssm put-parameter --name /backrow/dev/course-creator-key --type SecureString \
  --value "$(openssl rand -hex 48)"

# Read it back when you need to hand it out.
aws ssm get-parameter --name /backrow/dev/course-creator-key --with-decryption \
  --query Parameter.Value --output text
```

Until it exists, `POST /courses` answers `503 NOT_CONFIGURED`. Keys shorter
than 32 characters are refused.

**Rotating it** (do this if the key leaks, or when a pilot ends):

```bash
aws ssm put-parameter --name /backrow/dev/course-creator-key --type SecureString \
  --value "$(openssl rand -hex 48)" --overwrite
```

No redeploy is needed. Each warm Lambda re-reads the key at most five minutes
after it last fetched it, so **the old key keeps working for up to five
minutes** after rotation. Courses already created are unaffected — they are
governed by their own course tokens, not the creator key.

**Each key can create at most 20 courses** (`MAX_COURSES_PER_CREATOR_KEY` in
`infra/lib/rag-construct.ts`), counted in DynamoDB under a hash of the key. That
bounds what a leaked key can do. Rotation starts a fresh count, which is the
intended way to grant more.

**Course tokens** are returned once by `POST /courses` and are stored only as a
SHA-256 hash, so a lost token can't be recovered — there is no reset endpoint
before Phase 4. Treat a lost token as a lost course and create a new one.

## Cost note

Everything deployed is scale-to-zero (API Gateway, Lambda, DynamoDB on-demand,
SSM, S3, S3 Vectors, SQS) — near-zero idle cost. There is no VPC, so no NAT
Gateway (~$32/month idle); a stack test asserts that. Ingesting a document costs
a fraction of a cent in Titan embeddings. **Set an AWS Budgets alarm before
deploying** (roadmap action #5) so a mistake pings you within a day.

The DynamoDB table, the documents bucket and the vector bucket are **retained**
when the stack is deleted, because they hold course material. Tearing down a dev
stack leaves them behind; delete them by hand if you mean to.

## CI

GitHub Actions (`.github/workflows/ci.yml`):

- On every PR and push: install, build, lint, typecheck, test, `cdk synth`.
- On merge to `main`: deploy the dev stack, using a GitHub OIDC role — no AWS
  credentials are stored in GitHub.

### One-time CI setup

`infra/lib/ci-stack.ts` defines the deploy identity. Deploy it once from your
own credentials — it is the trust anchor that lets CI deploy, so it can't be
deployed by CI:

```bash
npm run deploy:ci-role -- --context githubOwner=<owner> --context githubRepo=<repo>
```

Copy the `DeployRoleArn` output into GitHub under **Settings → Secrets and
variables → Actions → New repository secret**, named `AWS_DEPLOY_ROLE_ARN`.
Region defaults to `us-east-1`; override it with an `AWS_REGION` repository
variable if you deploy elsewhere.

If the account already has a GitHub OIDC provider (only one per issuer is
allowed per account), import it instead of creating a second:

```bash
aws iam list-open-id-connect-providers   # find the arn
npm run deploy:ci-role -- --context oidcProviderArn=<arn> \
  --context githubOwner=<owner> --context githubRepo=<repo>
```

**Immutable subject claims — read this before debugging a failure.** GitHub
repositories created after **2026-07-15** emit OIDC subject claims that embed
numeric owner and repo IDs:

```
repo:owner@150305286/repo@1317256096:environment:dev     <- new repos
repo:owner/repo:environment:dev                          <- older repos
```

A trust policy written for the old format silently fails to match, and STS
reports only `Not authorized to perform sts:AssumeRoleWithWebIdentity` — the
same message it gives for a missing role, a wrong ARN, or a bad audience. It
will not tell you the subject mismatched.

The stack pins both formats. If you fork or transfer this repo, pass your own
IDs:

```bash
gh api repos/<owner>/<repo> --jq '{owner: .owner.id, repo: .id}'
npm run deploy:ci-role -- --context githubOwnerId=<id> --context githubRepoId=<id>
```

To see the claim a run actually sends, decode the token inside a workflow step
(claims only, never the token itself):

```bash
TOKEN=$(curl -sLS -H "Authorization: bearer $ACTIONS_ID_TOKEN_REQUEST_TOKEN" \
  "$ACTIONS_ID_TOKEN_REQUEST_URL&audience=sts.amazonaws.com" | jq -r '.value')
payload=$(echo "$TOKEN" | cut -d. -f2 | tr '_-' '/+')
while [ $(( ${#payload} % 4 )) -ne 0 ]; do payload="${payload}="; done
echo "$payload" | base64 -d | jq '{sub, aud, repository}'
```

**How the trust works.** GitHub mints a short-lived OIDC token for the workflow
run; AWS verifies it against GitHub's public keys and issues temporary
credentials. Nothing long-lived is ever stored, and revoking CI access means
deleting one role. The trust policy is scoped to this repository's `dev`
environment and `main` branch specifically — a fork opening a pull request
cannot assume it. The numeric IDs are pinned rather than wildcarded, so a
renamed or re-registered account cannot inherit that trust.

The role itself holds no administrative permissions. Its only privilege is
assuming the CDK bootstrap roles, which already carry the deployment rights, so
widening what CI can do requires changing bootstrap rather than quietly editing
a policy.

## Contributing

Contributions are welcome. Read [CONTRIBUTING.md](CONTRIBUTING.md) for how to
build, test and send a PR. In short: fork, keep PRs small, add tests for new
logic, sign off every commit (`git commit -s`, the DCO), and use your own AWS
account if you need a deployed stack. Issues labeled
[`good first issue`](https://github.com/rohangoud17/BackRow/labels/good%20first%20issue)
are a good place to start.

Please follow the [Code of Conduct](CODE_OF_CONDUCT.md), and report security
problems privately as described in [SECURITY.md](.github/SECURITY.md).

Branching: trunk-based, PRs required, and `main` auto-deploys the maintainer's
dev stack (see `docs/branching.md`).

## License

[Apache License 2.0](LICENSE). Copyright 2026 Rohan Veeranki.
