---
name: state-management
description: Resolve GameHub Zustand, Context and Apollo ownership.
---

# State Management

## Workflow

Trace Cart page separately from CartDrawer and Checkout. Trace auth UI separately from Apollo token. Define one owner before consolidating and migrate storage keys deliberately.

## Verification checklist

- Add an item, change quantity, reload and sign out. Verify every consumer sees the intended state.
- Record blocked checks in the relevant milestone evidence.

[GameHub reference](../../../docs/TECHNICAL_DEBT.md)
