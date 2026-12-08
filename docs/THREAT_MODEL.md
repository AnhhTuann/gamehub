# Threat model V0.2.0D

```mermaid
flowchart LR
  Browser -->|TLS and opaque cookie| Proxy[TLS proxy and public frontend]
  Proxy -->|loopback, JSON and allowed Origin| API[GraphQL API]
  API -->|bounded Prisma pool| DB[(PostgreSQL)]
  DB --> Sessions[AuthSession digests and revocation trigger]
  Worker -->|expire and cleanup| DB
  Worker -->|local heartbeat| API
  Browser --> RAWG[RAWG metadata]
  Browser --> CheapShark[CheapShark external deals]
  CI -->|lockfile, SHA-pinned actions, synthetic data| API
  Desktop[Legacy WPF and WinForms] -. future API contract .-> API
  Payment[Future payment provider] -. disabled .-> API
  Keys[Future digital key inventory] -. disabled .-> DB
```

TLS terminates before the loopback API. Environment configuration and scheduler credentials are operator-controlled. Browser state and external metadata are untrusted. PostgreSQL is authoritative for identity, catalog, available stock, orders and idempotency. CI uses isolated synthetic accounts and disposable database services.

| Threat | Asset / surface | Severity | Control and verification | Residual risk |
|---|---|---|---|---|
| Broken access control and IDOR | User, Cart, Order, nested GraphQL | Critical | Central policy and owner predicates. Tests cover guests, two accounts, roles, disabled accounts, nested fields and stale tabs. Global administration remains blocked | Future administrative and desktop operations need their own policies |
| Takeover, brute force and enumeration | Login/register and password hashes | High | bcrypt and generic credential failures. Bounded per-IP budgets and concurrent registration test | Credential reuse, distributed attacks and lack of MFA or recovery provider |
| Session hijacking | Browser cookie and AuthSession | High | 256-bit opaque credential, HMAC digest, HttpOnly, Secure in staging/production, Strict SameSite, absolute expiry and revocation. Real session and cleanup tests | Compromised browser and trusted host, TLS and rotation are operational |
| CSRF | Login, logout, checkout and cart | High | JSON POST, explicit Origin allowlist, account binding, Apollo CSRF and credentialed CORS. Negative Origin and preflight tests | Same-origin compromise can act with an active session |
| XSS and malicious URLs | Titles, description, errors, images and deal links | High | React text rendering, no HTML injection sinks found, fixed HTTPS deal host and encoded deal ID, API CSP blocks documents. Source review and browser smoke | Frontend host CSP, external images and supply-chain behavior need staging validation |
| SQL injection | Catalog, authentication, ownership and jobs | Critical | Prisma parameterized client and tagged raw SQL. Literal email regression and source review | Future raw queries and privileged operator scripts |
| HTTP or GraphQL resource exhaustion | Sockets, parser, fragments, aliases and resolver fanout | High | Transport, body, token, traversal, depth, list cost, concurrency and rate budgets. Reject-before-DB tests | Edge-level distributed DoS, pressure from many identities and process restart of counters |
| Inventory exhaustion and reservation abuse | Available stock and pending orders | High | Account/stock locks, quota 3 pending and 50 units, checkout budget, expiry/cancel. Real contention and quota tests | Coordinated accounts can reserve multiple orders |
| Duplicates and races | Cart, orders, reservations | High | Optimistic cart update, unique idempotency, atomic stock decrement and release. Retry, deadlock and rollback integration | Ambiguous client disconnect after commit resolved by replay of the same key |
| Sensitive exposure | Public catalog, GraphQL errors, logs and artifacts | High | No PII from contributor, no auth digest in SDL, structured metadata only, build-only desktop artifacts. Search and regression tests | Historic credentials require owner rotation evidence |
| Dependency compromise | npm, NuGet and GitHub actions | High | npm audit threshold High, patched GraphQL Tools, package locks and SHA-pinned actions. Changed-line secret signatures | Signature scan is limited. Dependency advisories change over time |
| Spoofed proxy identity | IP budgets and TLS boundary | High | Forwarded headers ignored by default. Optional one-hop trust only for loopback and explicit topology. IPv4/IPv6 tests | If enabled, other processes that can reach the listener must be trusted |
| Scheduler loss | Orders, reservations and operational readiness | High | Bounded jobs, atomic heartbeat, stale checkout guard, tested replay, restart, backlog, DB failure and races | Host monitoring and shared heartbeat permissions must be provisioned |
| Backup/restore failure | Accounts, sessions, stock and history | High | Rehearsed V0.2.0C backup/restore. No V0.2.0D schema migration. Intended runtime role separate from schema owner | Validate staged restore, session rotation and inventory reconciliation on the chosen deployment |
| Future provider or key exposure | Payment events and activation credentials | Critical | Payment and fulfillment operations remain disabled. No card form or fake key generator in the active storefront | Provider verification and encrypted key delivery belong to V0.5.0 |

## V0.3.0C

Catalog nội bộ đọc PostgreSQL. CLI thu thập metadata qua staging và review với source policy riêng. [Acquisition](METADATA_ACQUISITION.md) · [Audit](audits/V0.3.0C_METADATA_ACQUISITION.md)
