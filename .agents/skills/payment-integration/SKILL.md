---
name: payment-integration
description: Design GameHub provider confirmation and refunds.
---

# Payment Integration

## Workflow

Keep orders pending until provider verification verifies amount, currency and reference. Use sandbox, signed events and an idempotent event ledger.

## Verification checklist

- Exercise repeated and out-of-order events, mismatch, failure and refund.
- Record blocked checks in the relevant milestone evidence.

[GameHub reference](../../../docs/SECURITY.md)
