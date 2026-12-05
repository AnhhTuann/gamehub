---
name: prisma-postgresql
description: Review GameHub schema, constraints and data-safe migrations.
---

# Prisma Postgresql

## Workflow

Inspect existing Cart uniqueness, FK indexes and Float values. Audit current rows before adding constraints. Require a reversible rollout and dedicated test DB.

## Verification checklist

- Validate, generate and verify backfill and rollback without destructive reset.
- Record blocked checks in the relevant milestone evidence.

[GameHub reference](../../../docs/DATABASE.md)
