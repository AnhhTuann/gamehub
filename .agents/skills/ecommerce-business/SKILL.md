---
name: ecommerce-business
description: Implement GameHub order pricing, cart invariants and stock.
---

# Ecommerce Business

## Workflow

Take prices from authoritative catalog. Validate quantity and SKU aggregation, reserve stock atomically and define order idempotency.

## Verification checklist

- Test duplicate submits, inventory contention and failed payment recovery.
- Record blocked checks in the relevant milestone evidence.

[GameHub reference](../../../docs/DATABASE.md)
