---
name: devops-deployment
description: Prepare reproducible GameHub local and staging infrastructure.
---

# Devops Deployment

## Workflow

Check ports and volume ownership before Compose. Scope env to each app and prevent deployment during audit. Plan migrations and recovery before staging.

## Verification checklist

- Confirm health, env redaction, rollback and isolation between environments.
- Record blocked checks in the relevant milestone evidence.

[GameHub reference](../../../docs/DEPLOYMENT.md)
