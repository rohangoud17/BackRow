# Contributing to BackRow

Thanks for helping. This page covers everything you need to send a change;
the README has the deeper detail.

## Before you start

- **Look for an issue first.** Issues labeled
  [`good first issue`](https://github.com/rohangoud17/BackRow/labels/good%20first%20issue)
  are small, scoped and have acceptance criteria. For anything bigger, open an
  issue to agree on the approach before writing code.
- **Be kind.** Everyone here follows the [Code of Conduct](CODE_OF_CONDUCT.md).
- **Security problems go privately**, not in issues. See [SECURITY.md](.github/SECURITY.md).

## What you need

- **Node.js 22** (`.nvmrc` pins it; CI and the Lambdas run 22).
- **Your own AWS account**, only if your change needs a deployed stack.
  Contributors never get access to the maintainer's account or stacks. Most
  changes (UI, reducers, handlers, docs) need no AWS at all: the unit tests
  mock every AWS call.
- **AWS CLI v2 and CDK** (via `npx`, no global install) to deploy your own stack.

## Build and check

```bash
npm ci
npm run build
npm run lint
npm run typecheck
npm test          # unit tests for every package, no AWS needed
npm run synth     # CDK synth, no AWS credentials needed
```

CI runs exactly these. All of them must pass before a PR can merge.

## Running it against your own stack

Follow "First-time setup" in the [README](README.md#first-time-setup-new-developer)
to deploy `Backrow-dev` into **your** account (budget alarm first, then
`npm run deploy:dev`). Then point the web app at your stack's outputs:

```bash
aws cloudformation describe-stacks --stack-name Backrow-dev --query "Stacks[0].Outputs"
cp apps/web/.env.example apps/web/.env.local   # fill in HttpUrl and WebSocketUrl
npm run dev:web                                # http://localhost:5173
```

The course assistant also needs Bedrock model access in your account; see
[PHASE3.2-SETUP.md](PHASE3.2-SETUP.md).

## Making a change

1. **Fork** the repo and create a branch from `main` (`feat/…`, `fix/…`, `docs/…`).
2. **Keep it small and focused.** One change per PR is reviewed faster than five.
3. **Add tests for new logic.** Reducers, handlers and helpers all have unit
   tests next to them (`*.test.ts`); follow the nearest example. UI-only and
   docs changes don't need new tests.
4. **Sign off every commit** (see below).
5. **Open a PR** using the template. CI must be green, then a maintainer reviews.

Changes to `packages/shared` change the message contract between the browser
and the backend. Say so in the PR, and expect a closer review.

## Sign your commits (DCO)

BackRow uses the [Developer Certificate of Origin](https://developercertificate.org)
instead of a CLA. By signing off you certify that you wrote the change, or
otherwise have the right to submit it under the project's license
(Apache-2.0). Contributions are accepted under that same license.

Add the sign-off with `-s`:

```bash
git commit -s -m "fix(web): label the reaction buttons"
```

That appends `Signed-off-by: Your Name <you@example.com>`, matching your git
`user.name` and `user.email`. A DCO check runs on every PR. If you forgot:

```bash
git commit --amend -s --no-edit          # last commit
git rebase --signoff main                # every commit on your branch
git push --force-with-lease
```

## Never commit

- secrets of any kind: AWS keys, the creator key, course or presenter tokens
- `.env` files (only `.env.example` with placeholder values belongs in git)
- your stack's URLs, account ID or other identifiers
- `infra/cdk.out/`, `dist/` or other build output

`.gitignore` covers the usual files, but check `git diff --staged` before
committing. If you commit a secret by mistake, rotate it first, then tell the
maintainer through a private security advisory.

## Licensing

By contributing, you agree your contributions are licensed under the
[Apache License 2.0](LICENSE), the same as the rest of the project.
