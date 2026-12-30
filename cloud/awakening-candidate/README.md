# Original Awakening: isolated server-rule candidate (not a deployment)

This is a non-production candidate for the original edition only. The existing `firebase.json`, `cloud/database.rules.json`, Google configuration, original publication and the personal edition must remain untouched. Do not copy these rules over either live database. No client or service account credentials are present.

## Local verification

From the repository root:

```sh
npm run test:awakening-candidate-rules
```

The command explicitly uses `firebase.awakening-candidate.json`, the demo project `demo-vkach-awakening-candidate` and loopback ports 19199/19100. If a proxy interferes with local emulator access, bypass it for localhost. Firebase Tools may need its emulator binaries downloaded first.

The test issues **emulator-only** tokens; these tokens are not valid in production. It uses synthetic owner/stranger IDs and also tests a token for the exact same UID but a different edition claim. No real account data is read.

## Proposed data boundary

- `awakeningOriginal/$uid/control`: server-owned generation pointer. The client can read only its own original-edition pointer; it cannot change it.
- `awakeningOriginal/$uid/active`: a trusted writer with the server-assigned `original-awakening` and `gatewayWriter` claims can update a pre-provisioned active record only at the current epoch and next revision. The payload must identify the same epoch and owner. Ordinary browser sessions are read-only even with the original-edition claim. Creation, deletion, old epochs, foreign users, same-UID wrong-edition sessions and mismatched payload metadata are denied. Never issue the writer claim/token to a browser.
- `awakeningOriginal/$uid/archives`: read-only to the authorized owner; clients cannot write, delete or move archives. Default access is denied outside this namespace.

A generation change is a privileged atomic transaction that preserves the previous head as an immutable archive and switches control and active together. The pure reset model demonstrates archive hashing, verification, refusal of conflicting revisions and inspection copies. The framework-independent `gateway.mjs` core validates the canonical digest and the embedded owner/edition/epoch, then uses an injected atomic transaction to reject stale revisions and preserve archives. Ordinary browser direct writes are denied. The candidate now provides an HTTP handler (`http.mjs`), an explicitly configured Firebase Admin authentication and atomic-transaction adapter (`storage.mjs`), a structural document validator, and a generation-aware client protocol (`sync-client.mjs`). A synthetic-only localhost laboratory PWA bridge now exists; no transport is installed into the actual production PWA; no standalone production listener, credential/claim provisioning, or deployment is included. Structural validation is not comprehensive validation of every legacy game document or reward field. Rules alone validate envelope metadata, not the opaque body digest. Do not enable transport based only on this candidate; the host must never trust user-supplied principal fields or hand a writer credential to a browser.

## Remaining release gate

1. Confirm production URLs, project IDs, database instances, OAuth identities and actual deployed access policy with the owner, without putting secrets or records in GitHub.
2. Provision a distinct HTTPS origin, independent Firebase project/database and independent OAuth client for the original only. Restrict allowed origins. Do not modify the personal app, its OAuth client, storage or PWA.
3. Wire the candidate gateway and sync client to the independently provisioned staging infrastructure, verify actual PWA document shapes and durable owner-scoped storage with cross-tab exclusive locking, and verify runtime edition/owner/epoch, canonical hash, replay protection, backup/archive integrity, and restore-to-inspection only. Assign the edition claim from a trusted backend, never from client input. Repeat rules and cross-edition tests in the isolated staging environment and verify the actual deployed rules independently.
4. Capture the original owner's verified export to a separate private location, test restoration without replacing the active profile, and perform a synthetic complete reset. The user must confirm the actual reset separately. A merge, install, upgrade or calendar date alone must never trigger it.
5. Preflight the Android PWA on its distinct origin, including offline restart, service worker scope, legacy cache preservation, stale clients, quota/failure handling, and privacy. Only publish after approval. Keep the prior edition's deployment unchanged.


## Synthetic sync lifecycle

```sh
npm run test:awakening
npm run test:awakening-sync-emulator
# Admin SDK must be installed locally (cloud/functions or a separately installed package root).
# AWAKENING_ADMIN_PACKAGE_ROOT=/path/to/local/package/root
npm run test:awakening-sync-admin
```

All commands are emulator-only or in-memory; neither emulator command uses the existing Firebase configuration. The REST-backed harness injects fixture identities and uses ETag compare-and-swap against the local demo database. The Admin mode uses actual emulator-issued Firebase ID tokens, verifies project audience and issuer, and exercises the SDK adapter. Only test code can rotate a synthetic epoch; the HTTP handler offers only GET and PUT /profile and never exposes reset or archive import. The client persists a pending snapshot before sending, compares the returned canonical body, handles duplicate delivery/lost acknowledgements, quarantines old local/pending data after explicit conflict confirmation and does not replay into the new epoch. The host still needs to implement durable private owner-scoped storage, locking and token acquisition. Do not copy staging data or tokens into production.


## Localhost PWA bridge

```sh
npm run test:awakening-pwa-sync
```

This builds the ignored laboratory and launches a local test HTTP server plus mobile-sized Chromium. The harness injects a random synthetic session token and owner on its private loopback origin, and provisions a fixture snapshot in memory. A normal laboratory build without this explicit fixture has no sync control or connection. The bridge takes a locked PlanDB snapshot, maps the single lab config record to the wire path and requires exact equality for first pairing. Owner-scoped IndexedDB commits the outbox before sending, and Web Locks serialize across tabs. The Service Worker bypasses /profile; no profile response enters Cache Storage. The test verifies a real diary record saved offline, reload, pending persistence, lost acknowledgement, concurrent tabs, unchanged unrelated storage and rejection after a synthetic generation rotation.

This bridge is manual, upload-only and fail-closed. It does not import server snapshots into the active PlanDB, automatically merge conflicting revisions, reset the active profile, or acquire a production identity. Later remote adoption must verify a separate backup and compare-and-swap local storage under lock. A production integration still requires the separate infrastructure and access-policy gate.

### Private record validation

`profile-schema.mjs` validates the current schema-1 profile against reducer ranges and internal references, journal timestamp coherence, capped earned-day receipts, weight and finance shapes, and food rows through the existing reader. The room-purchase check validates canonical keys, exact original rank/price rules, sequential improvements and earned balance. The gateway preserves previously paid rooms, phases and activity receipts. The HTTP read additionally verifies returned owner/edition/epoch. Unknown legacy world and config payloads still require validation/migration; these checks do not prove that self-reported activities actually happened and do not authorize deployment.

Run `node tests/awakening-profile-schema.mjs` for the synthetic positive/negative fixtures. It does not connect to any Firebase project.

### Revised laboratory balance

The domain model now supplies the single room-offer and rank contract for the generated UI and gateway. New repairs use the updated prices (14/30 for starter rooms; scaled by the room's existing opening rank) and spaced rank requirements. An already paid historical 5/12-shard receipt is accepted at its original price; a new write cannot use that historical price, and an existing receipt cannot be repriced. The original deployed source is not changed. Run `node tests/new-awakening-balance.mjs` for the synthetic seven-month scenarios.

## Offline topology preflight before production integration

The candidate is intentionally blocked from live use. The owner/operator can validate declared non-secret topology metadata locally, without connecting to either application:

```sh
node tools/check_awakening_topology.mjs /private/path/awakening-topology.local.json
```

The local JSON must contain exactly three records: `legacyOriginal`, `personal`, and `candidate`; in each record supply `appUrl`, `projectId`, `databaseUrl`, and `oauthClientId`. Use only public configuration identifiers observed in the actual deployment and administrative consoles. **Do not include OAuth secrets, API tokens, passwords, database dumps, account IDs, backups, or personal records. Do not commit the filled file.** The personal edition is inspected read-only only if the owner has authorized access to its configuration; do not modify it. If identifiers are unknown, leave the gate blocked.

The checker rejects shared web origins even if paths differ, reused legacy or personal Firebase projects/instances (including regional host aliases), reused OAuth clients, non-HTTPS/credential-bearing URLs, demo projects and incomplete/unknown metadata fields. It prints only reason codes, never the input identifiers. A `declared-topology-distinct` result means the **declared** identifiers do not overlap; it cannot prove the live configuration, access rules, identity claims, cloud permissions, backup/restore or user consent. Both `liveIsolationVerified` and `authorizationGranted` are always false. Deployment and profile reset remain a separate operator/user decision, never triggered by this command or by GitHub Actions.

The owner must independently verify the new origin and its actual configured Firebase/OAuth resources, perform synthetic owner/stranger/same-UID wrong-edition denial tests in the isolated staging environment, and verify an owner-controlled archival restore before separately authorizing any production reset. Keep all existing deployments intact until those checks pass.
