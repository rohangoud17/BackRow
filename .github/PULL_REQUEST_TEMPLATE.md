## What & why

<!-- One or two sentences: what this changes and why. Link the issue it
     closes, e.g. "Closes #12". -->

## Contract impact

<!-- Does this touch packages/shared (message schemas, table keys, API
     surface)? That changes the contract between the browser and the
     backend, so it gets a closer review. -->

- [ ] Changes the `@backrow/shared` contract
- [ ] No contract change

## Checklist

- [ ] Tests added or updated for new logic (UI-only and docs changes excepted)
- [ ] `npm run lint`, `npm run typecheck` and `npm test` pass locally
- [ ] `npm run synth` passes (if `infra/` changed)
- [ ] Docs updated if setup, config or behavior changed
- [ ] Every commit is signed off (`git commit -s`, see [CONTRIBUTING.md](../CONTRIBUTING.md#sign-your-commits-dco))
- [ ] No secrets, `.env` files, stack URLs or account IDs in the diff

## Testing notes

<!-- How you verified it: unit tests only, manual steps against your own
     stack, screenshots for UI changes. -->
