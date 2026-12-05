---
name: authentication-rbac
description: Implement GameHub sessions, ownership and Customer/Admin/Staff/Warehouse permissions.
---

# Authentication Rbac

## Workflow

Centralize authenticated identity and check isActive and permissions server-side. Define field-level privacy for User and Game.addedBy.

## Verification checklist

- Test guest, owner, other customer, disabled identity and relevant operator roles.
- Record blocked checks in the relevant milestone evidence.

[GameHub reference](../../../docs/SECURITY.md)
