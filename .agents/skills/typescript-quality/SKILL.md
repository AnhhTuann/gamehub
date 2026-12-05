---
name: typescript-quality
description: Type-check GameHub frontend data boundaries and API DTOs.
---

# Typescript Quality

## Workflow

Distinguish RAWG IDs from Prisma IDs. Validate parsed external JSON and narrow unknown before use. Keep currency representation explicit.

## Verification checklist

- Run npm run lint and production build. Verify GraphQL nullable fields.
- Record blocked checks in the relevant milestone evidence.

[GameHub reference](../../../docs/API.md)
