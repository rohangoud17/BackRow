# Security policy

## Reporting a vulnerability

Please **don't open a public issue** for a security problem.

Report it privately through GitHub instead:

1. Go to the repository's **Security** tab.
2. Choose **Report a vulnerability**.
3. Describe the issue, how to reproduce it, and what an attacker could do with it.

This opens a private security advisory that only you and the maintainer can
see. You'll get an acknowledgement as soon as the maintainer sees it, and the
fix will be coordinated with you before anything is disclosed.

## Scope

In scope: the code in this repository, which includes the Lambda handlers, the
CDK infrastructure, the browser client and the web app. Examples:

- bypassing the presenter token, course token or creator key checks
- one student seeing another student's assistant answers or questions
- question or answer text reaching logs, queues or other places it shouldn't
- IAM permissions broader than the code needs

Out of scope: someone else's deployment of BackRow, and issues in AWS,
Cloudflare or third-party dependencies (report those upstream). Please don't
test against deployments you don't own.

## Supported versions

Only the latest commit on `main` is supported.
