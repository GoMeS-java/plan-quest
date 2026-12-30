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

A generation change is a privileged atomic transaction that preserves the previous head as an immutable archive and switches control and active together. The pure reset model demonstrates archive hashing, verification, refusal of conflicting revisions and inspection copies. The framework-independent `gateway.mjs` core validates the canonical digest and the embedded owner/edition/epoch, then uses an injected atomic transaction to reject stale revisions and preserve archives. Ordinary browser direct writes are denied. The trusted network endpoint, verified authentication adapter, service credential/claim issuance, document-schema validation and actual database transaction adapter are **not implemented or deployed** here. Rules alone validate envelope metadata, not the opaque body digest. Do not enable transport based only on this candidate; the host must never trust user-supplied principal fields or hand a writer credential to a browser.

## Remaining release gate

1. Confirm production URLs, project IDs, database instances, OAuth identities and actual deployed access policy with the owner, without putting secrets or records in GitHub.
2. Provision a distinct HTTPS origin, independent Firebase project/database and independent OAuth client for the original only. Restrict allowed origins. Do not modify the personal app, its OAuth client, storage or PWA.
3. Integrate the tested gateway core with a production authentication and atomic database adapter, and verify runtime edition/owner/epoch, canonical hash, replay protection, backup/archive integrity, and restore-to-inspection only. Assign the edition claim from a trusted backend, never from client input. Repeat rules and cross-edition tests in the isolated staging environment and verify the actual deployed rules independently.
4. Capture the original owner's verified export to a separate private location, test restoration without replacing the active profile, and perform a synthetic complete reset. The user must confirm the actual reset separately. A merge, install, upgrade or calendar date alone must never trigger it.
5. Preflight the Android PWA on its distinct origin, including offline restart, service worker scope, legacy cache preservation, stale clients, quota/failure handling, and privacy. Only publish after approval. Keep the prior edition's deployment unchanged.
