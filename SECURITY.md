# Security reporting and deployment boundary

This repository is not a production financial-service security certification. Track unresolved security and environment-dependent release gates in `docs/IMPLEMENTATION-TRACKER.md`.

Do not post credentials, tokens, financial data, backups or exploitable vulnerability details in public issues. Once the owner creates the GitHub repository, enable private vulnerability reporting and use its **Security → Report a vulnerability** route. No reporting mailbox or response SLA is established by this file. If private reporting is unavailable, contact the repository owner through an established private channel before sharing details.

Rotate any exposed credentials at the provider immediately; removing a file from the latest commit does not remove it from Git history or action logs. Account access must use the user's verified session and publishable key, never a service-role/secret key in the app. Deployment tokens belong only in protected CI environment secrets and must be scoped to the intended account/resources.

The disposable verification runner's local admin key is test-process-only. Do not use production credentials/data with that tooling. Review dependency alerts, advisories, actual grants/RLS, deployment configuration, logging and backup/recovery before production acceptance. Dependabot configuration creates reviewable update proposals; it does not automatically approve or merge them.
