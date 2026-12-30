# New Awakening — security audit and gated implementation

Status: draft; **do not merge or deploy this as a completed release**. No real profile has been read, reset, migrated, or written. No other repository was modified. Only synthetic fixtures are present in this public branch; actual weights, targets, journal text and financial information must be entered privately on the owner's device.

## Findings from source inspection

| Boundary | Original | Separate edition | Result |
|---|---|---|---|
| Repositories | `GoMeS-java/plan-quest` | `GoMeS-java/vkach-2` | Separate repositories; no shared live source update in this change |
| Web origin | GitHub Pages owner origin | Same GitHub Pages owner origin, different path | **Not a browser security boundary**: a script on the shared origin can read other same-origin storage |
| Local storage | `plan.*` | `vkach.personal.*`, account-specific namespace | Distinct keys reduce accidental collisions; not access control |
| Test profile | `plan.android-test.*` | Separate test namespace | Preview explicitly requires localhost, testMode, disabled cloud, empty clientId |
| PWA | Relative scope, implicit ID; `plan-shell-` prefix includes scope | Relative scope, explicit personal ID; `vkach-personal-shell-` prefix includes scope | Distinct identities/cache prefixes; leave unchanged |
| OAuth | Existing Google client, `drive.file` | Same client, origin restricted in config | A shared OAuth client is not edition isolation |
| Sheets | `plan-data`; original `findFile` can use cached ID/discover by name | `vkach-personal-data`, appProperties edition marker and ownership checks | Different names, but original needs positive owner/edition validation before any rewrite; shared client remains a risk |
| Firebase | No live `cloud` config committed; `vaults/$uid`, `subscriptions/$uid/$device` | No live `cloud` config committed; same paths/rules | Static rules deny other UIDs; no edition constraint. Cannot verify deployed project IDs, active config, or deployed rules from source alone |
| Backup | Original v2 hash, no edition marker requirement | v2 requires personal edition marker | Original can accept a foreign v2 archive if valid; legacy compatibility must be explicit, not implicit cross-edition import |
| Synchronization | LWW / discovery retention and cloud revisions | Separate code copies | No generation fence in existing original transport; old data may be reapplied after a plain reset |

### Release gate (unresolved)

1. Confirm the actually deployed URL and configuration of both applications, including exact production Firebase project/database IDs (or that Firebase is inactive), OAuth client IDs/authorized origins, and Drive app ownership. Do not send access tokens, secret keys or backups into GitHub.
2. A strict same-origin privacy boundary cannot be obtained by changing key prefixes. Provision a distinct HTTPS origin for **the original only**, while keeping the other edition untouched. Use a separate Google OAuth client and separate project/database or a server-enforced edition/owner boundary. Validate ownership and edition on every cloud read/write; no name-only discovery. Confirm PWA and storage migration for original with a user-controlled verified copy; no cross-edition import.
3. Test production-equivalent rules with synthetic owners and strangers, including cross-edition same-UID attempts and old-generation writes. Server must enforce the active epoch, immutable archive ownership, revision monotonicity and rejection of obsolete clients. Keep the existing transport disabled for reset until this is proven.
4. Confirm backup roundtrip on isolated synthetic data, then prepare original owner's verified export and a separate archive. A live reset is a separate, explicitly authorized operation; no reset on startup, on merge, on version change, or on calendar date alone. The calendar date merely gates the new story.
5. Never touch the other edition or its deployment, secrets, database, OAuth configuration, or data. No production cloud rules were deployed in this branch.

## Implemented in this draft

- `src/new-awakening.js`: pure domain reducers and runtime-supplied settings. Local calendar/weekly grouping, voluntary rituals, mode/readiness, 14-day reading gate, gym earliest date guard, one substantial change at a time, capped rewards, step proposals, descriptive nutrition bands (no reward for eating less), weight history/trend, actual meditation time and deduplicated receipts, books/page logs, private diary with timestamp/offset/timezone, draft/edit/delete/restore/search, weekly marks/goals and first seals. Timeline stores seal identifiers, not journal contents. The existing game's actual balance is not yet changed.
- `src/new-awakening-reset.js`: in-memory reset proposal only, explicit confirmation, canonical SHA-256 archive and verification, version/owner/epoch check and stale-generation rejection. It does not call existing production storage/cloud APIs. This is **not** a production backup or reset mechanism.
- `tests/new-awakening-preview.js`: explicit localhost-only harness panel inside the existing Android test shell. Uses test PlanDB transaction API. Not linked or shipped in `docs/`, not used by production build. Panels for Today, Diary, Meditation and Balance. The journal preview supports drafts and undo; it is not the final integrated UI.
- New tests use only synthetic data. Existing source and publication artifacts otherwise unchanged.

## Remaining integration checklist

- Complete production isolation gate before wiring any personal data or reset. Migrate original safely with owner confirmation; test true server access.
- Adapt the existing `pointsInfo`, `growthInfo`, chains/trials, room upgrades, ascension, achievements, Tree, chronicle, the actual store and forge. Remove all penalty paths and IRL store from active UI (currently unchanged); verify static and runtime regressions. Use capped receipt-based economy without rewarding weight/calorie restriction.
- Integrate the new rituals, step goals, home/gym logging and actual food/weight records in the existing game sections, and connect configurable weekly/long goals and finances without obligatory dates. Do not duplicate existing food/finance data.
- Integrate diary on the protected profile with per-entry merge, calendar/export, autosave and explicit private opening; integrate persistent timer, reading UI, adaptive readiness and opt-in notifications. Add all permanent seals and Tree/Chronicle integration. The prototype only covers some of these.
- Confirm app-level offline and storage quota behavior, mobile layouts, complete existing test matrix, and physical Android PWA. No screenshots of real user records.

## Test commands

```sh
npm run test:awakening
node tests/cloud-final.mjs
python build.py --test
npm run test:awakening-browser
npm run test:isolation
npm run test:cloud-rules
```

The browser test requires working Chromium; Firebase-rule tests require local emulators. Never point either at production services. A passing guard model is not proof of deployed isolation.

## Follow-up: integrated localhost laboratory

`npm run test:awakening-lab` builds an ignored `awakening-lab/` directory, using the existing Citadel PWA build and the explicit `tools/build_awakening_lab.py` adapter. It must only be served on a fresh isolated localhost port with synthetic data. It does not change `src/game.html`, `docs/`, the production manifest, the production configuration or either deployed application. Its local document store is `plan.awakening-lab.*`; OAuth and Firebase remain disabled. The original source and standard Android test continue to use their existing build path.

The laboratory now connects the persistent new profile to the actual rank and room-purchase transaction; a single shard wallet with monotonic capped day receipts and one-time seals replaces the legacy trial/penalty accounting in the laboratory. Spending reduces only wallet balance, not rank. The old IRL store is replaced with an in-game wallet view and direct shop purchase is blocked. Active legacy smoking and trial entry points are disabled in the laboratory. Today, weekly tasks, goals, diary, books, meditation, phase deferral, readiness, and seals render in the existing game panels. The timer survives reload in test PlanDB. The body section reads the existing weight and food records (no duplicate measurements), with optional informational parameters. New activity is projected onto the existing Tree renderer. The original finance screens remain available and no financial deadline is required for the new economy. This is a staging adapter, not production wiring. Legacy non-interactive materials and remaining room/NPC copy still require review before a release; the new seals are not yet part of every legacy display or persistent Tree receipt.

The existing Firebase Auth/Database **local emulator** suite passed with synthetic accounts: unauthenticated/foreign UID reads and writes denied, revision and history invariants, race and subscription checks. This does not prove live configuration or same-UID cross-edition isolation. The existing Android isolation suite passed six groups, including offline restore, scoped cache, mobile layout and preservation of original sentinel data.

## Follow-up: movement, finances and world history (laboratory)

- Home/gym sessions now retain actual duration, adapted exercise variant, optional sets/repetitions, subjective effort and optional notes. The user can choose up to two home-training weekdays; a hard session selects a lighter mode without removing earned progress. No automatic prescribed increase. Gym remains gated.
- Savings projection reads the existing `tx`, `items` and `jar` records without duplicating them; it excludes internal transfers, debt entries and pending payments from confirmed income. Optional savings goal has no deadline. Capital growth uses net positive deposit days. The original financial operations remain available.
- Tree evidence is monotonic for observed activity; recent activity is separate. Chronicle includes the first awakening, phases, seals, goal completion, room receipts and only the presence of a journal entry, not its contents, title or identifier. Existing historical visual frames remain available in the lab. Recovery seal requires a subsequent voluntary return and the reading seal requires a non-perfect sustained month. The old production ascension seal system has not yet been replaced.
- 18 domain cases, synthetic reset/backup checks and integrated Chromium mobile-sized offline test pass. The latter covers actual workout UI, finance projection and goal, journal privacy in the projected chronicle, previous room-wallet test, and unrelated storage sentinels. No live profile, cloud, production deployment or personal settings were accessed or changed.

## Follow-up: daily diary, seals and adaptive Tree ledger (laboratory)

- User requested diary as a daily obligation: one saved nonempty entry in the evening plan, auto-completion from the actual entry, one independent Shard receipt per local day (base practice cap unchanged), no reward for text length or edits, no deduction or catch-up after a missed day. Recovery mode makes the ritual optional. Deleting the only entry clears the visible completion but never revokes the already earned receipt; restoration/repeated entries do not mint more shards. The first entry also opens the existing one-time seal.
- Calendar uses the recorded local creation date; month/day filtering, chronological groups, optional mood, draft autosave and immutable creation time remain local. Chronicle has only a presence marker, never the entry, mood or title.
- New seal rows feed the existing collection and profile showcase in the lab. Hidden new seals are not listed before earning. The actual existing Tree renderer now reads an Awakening-specific persistent ledger based on appropriate branch evidence, not the legacy smoking/diet checks. Existing room visuals and world frames are retained. The test-only build also removes selected outdated NPC copy, hides the old smoking hourglass, and scopes hardcoded game-view preference keys.
- Independent, opt-in reminders in Today (foreground only); recovery suppresses them. No background Android notification or push service is claimed.
- 21 domain cases and reset integrity checks pass; the integrated mobile Chromium offline test includes the diary completion, date calendar and one-time receipt. No production code, data, cloud configuration, or second edition modified or deployed.

## Follow-up: everyday workflow and confirmed food estimates (laboratory)

- Readiness for new loads expires after seven days; a fresh voluntary check is required. Light/return modes reduce scheduled load without deleting records. Gym days are opt-in, up to two, only after activation; on overlapping weekdays gym replaces the home suggestion. Weekly workout count is based on distinct training days, not repeated receipts. Consolidation is a descriptive phase label, not a new obligation.
- Today projects actual food completion/entry presence, steps, meditation, reading and diary markers. Its common view uses relevant daily facts instead of serializing all journal content for every update. Meditation duration can be adjusted explicitly; the original target is kept for historical days.
- Books support an existing page offset, editing metadata, separate ongoing/completed groups, reading history, and confirmed completion for books of unknown length after an actual reading entry. Starting halfway through a book is not rewarded as reading.
- Personal weekly tasks support edit, archive and restore; long goals support edit/complete/archive/restore, while built-in weight, savings and activity cards read existing measurements and finances without adding a separate data ledger or deadlines.
- The lab food editor accepts a confirmed JSON array of portion-level estimates, validates numeric values and opens the original draft with approximate mode. Existing draft protection and explicit save remain authoritative; there is no remote API, auto-write or ChatGPT access to the database. Example schema (synthetic): `[{"name":"Fixture","grams":150,"kcal":100,"protein":8,"fat":4,"carbs":6}]`. Missing nutrient values may be null; gram weight is required. Values are for the whole portion.
- 26 domain cases and reset integrity checks passed; integrated mobile Chromium offline workflow includes custom weekly task edits/archive/restore, goal editing and food draft confirmation. Existing food and progression regression tests were also exercised. These changes remain strictly test-only; production deployment and real data migration still require the release gate above.

## Follow-up: gentle progression, room integration and isolated server-rule candidate

- Home exercise progress is suggested only after at least two distinct recent comfortable sessions for the same exercise, fresh readiness, an adaptation period and spacing from other significant changes. Exactly one exercise and one voluntary focus at a time; no automatic repetitions/sets, no extra points for accepting. Ease/defer remain available.
- Lab room workspace reads the same care rituals, weekly and daily tasks, finances, actual steps and new seals as Today; old smoking chart and streak-pressure copy disabled in this lab. Legacy daily action entry points no longer write old task records through the lab adapter.
- Local rehearsal uses only hardcoded synthetic fixture data to verify a digest, fresh empty profile, archive inspection and rejection of the old generation. It deliberately does not read or reset the active test profile, much less real saves. The pure model now rotates active and archive together and rejects conflicting equal-revision snapshots.
- Separate Firebase rules/config and a local emulator test under a demo project verify edition claim plus UID, immutable client archive/control, generation/revision fence and matching payload metadata. Ordinary browser sessions are read-only; a separate trusted writer claim is required. The tested gateway core verifies canonical digest and embedded original owner/epoch, then applies compare-and-swap through an injected transaction adapter. The existing deployed config and rules are unchanged. See `cloud/awakening-candidate/README.md` for the release gate and limitations; the actual trusted endpoint/adapter, claim issuance and exact real deployment audit remain mandatory.
- 27 domain tests and synthetic reset checks pass. Integrated Chromium mobile/offline test exercises the synthetic reset rehearsal and actual room ritual interaction. The candidate emulator tests use artificial users only. No live reset, publication, merge, or personal edition changes.

## Follow-up: isolated HTTP gateway and sync lifecycle

- Candidate-only HTTP handler derives the UID and edition from the verified bearer token, permits only the explicitly configured origin, validates canonical packets and document structure, and rejects stale revisions. No reset route exists. The database adapter uses an explicit Firebase project and atomic transaction; previous archives must be retained. No production config or client connection is changed.
- Sync protocol stages pending changes before transmission, supports offline retry and a lost acknowledgement without a duplicated commit, and quarantines conflicting snapshots instead of replaying them into the new generation. Current-generation history identity, document tombstones, earned receipts and journal creation time are protected against silent omission.
- In-memory, local RTDB REST/ETag, and Firebase Admin SDK (real emulator Auth ID tokens and atomic SDK transactions) lifecycle checks passed on artificial profiles; the separate rules test passes owner/edition access, epoch and revision fencing. The synthetic confirmed rotation preserves a verified archive and rejects stale writes. These checks are not a production audit. Remaining: actual PWA integration with private durable storage and cross-tab locking, complete legacy document schema validation, independent HTTPS origin, project and claim provisioning, live rule verification, and separate owner-approved reset.

## Follow-up: localhost PWA synchronization bridge

- The synthetic-only laboratory build includes a same-origin HTTP bridge when an explicit fixture identity is injected. No fixture identity is shipped in the build. Normal laboratory sessions and production remain disconnected. The existing PlanDB is read under its lock; only the lab-specific config path is translated into the candidate wire path. Exact first pairing prevents accidentally replacing a different initial snapshot.
- Owner-scoped IndexedDB persists the outbox and Web Locks coordinate separate tabs; /profile never goes through the lab Service Worker cache. The Balance panel exposes manual status and retry; no automatic sign-in or production connection. This milestone is upload-only and fail-closed: conflicting/local data are kept, but server restore/adoption into PlanDB is deliberately not yet exposed.
- Mobile-sized Chromium with synthetic data passed exact-pairing mismatch, actual offline diary entry and reload, lost acknowledgement, two-tab retry without duplicate snapshot commit, server generation rotation and untouched original/personal storage sentinels. The ordinary integrated laboratory regression and 27 domain tests also passed. No real account data read, reset, deployment or changes to the personal edition.

## Follow-up: persistent new-history rehearsal

- Added a separate, synthetic-only reset vault, with one atomic IndexedDB state holding the active pointer, immutable archives and pending confirmation. It is not the game PlanDB and has no access to the actual profile or remote reset route. Web Locks serialize changes across tabs; a failed write cannot switch the active pointer.
- Preparing a reset creates and verifies the checksum of both the old snapshot and proposed starter snapshot, restores the old snapshot into read-only inspection, and persists the confirmation plan without changing the active history. The explicit phrase and matching reviewed checksums are required. The completed archive remains inspectable after reload, and the old generation cannot be accepted into the new one.
- The starter-document builder fixes the new history date to 2 January 2027, gym eligibility not before 1 February, empty histories and earned progress, and the initial chronicle marker. Personal measurements and preferences are runtime parameters, never compiled into a public bundle. The localhost rehearsal supplies artificial values only; actual settings and owner identity still require private setup.
- Unit coverage includes damaged old/new snapshots, storage failure, wrong confirmation, concurrent confirmation, reload, empty history, date gating and archive inspection. The integrated browser test exercises the same explicit confirmation flow in the Balance panel, verifying active PlanDB is unchanged. No production reset, restore, cloud connection, release or change to the personal edition.

## Follow-up: old-mechanic entry points and world evidence

- The lab rank computation now exits before the legacy growth/penalty calculator, and profile totals use new logged steps, actual exercise sets/repetitions and care/activity days. The weekly pressure popup and legacy trial/Forge mutation entry points are disabled. The Forge opens the new weekly planner and goals; search results come from the new daily plan and custom weekly/long-term goals instead of old English, smoking and trial tasks. One Shard wallet is displayed, with total earned distinct from available.
- The generated realm discovery module recognizes Shard room purchases, uses new activity, reading/meditation, review and voluntary return evidence; no award for calorie restriction, consecutive perfection, legacy smoking or weight loss itself. Existing realm IDs, titles, visuals and reveal mechanism are preserved; retired conditions are reassigned for this laboratory. Existing Fate artifacts and Legends have adapted private evidence rules; only earned discoveries are shown. No additional currency or floor introduced.
- Localhost tutorial/weather/shell preferences use a distinct lab prefix; imports into the active lab game profile are blocked to prevent accidental old-generation restoration. Export and the separate persisted rehearsal remain available. No existing deployed config or shared source module changed; changes are generated by the lab builder only. Older collectible/cosmetic conditions that depend directly on legacy marks still need a separate migration to Awakening evidence before release.
- New world fixture proves old day/task/smoking records cannot mint the mapped world rewards, Shard room receipts grant the corresponding discovery, and repeated artifact reconciliation does not duplicate receipts. Existing 27 domain checks and integrated Chromium lab scenarios are retained.

## Follow-up: earned wardrobe and visual Awakening progression

- The original-only laboratory starts the existing pixel character in torn cloth and trousers, barefoot, with the wardrobe selection locked. The same renderer, animations and character identity are retained. The next four wardrobe tiers unlock existing clothes and new dark-fantasy variants through cumulative seals, distinct active days, voluntary phase progress and in-world discoveries, not elapsed calendar time alone. No weight threshold, compulsory perfect streak, additional currency or wardrobe purchase is used.
- Permanent, epoch-bound stage/item receipts protect earned cosmetics through recovery, pauses and reloads. A newly earned outfit is announced through the wardrobe and a narrative gift card in the existing rest room (not a new physical furnishing). The wardrobe and Chronicle expose earned stages; the mythic garment is hidden until earned. The first adaptation seal opens normal clothing. Higher-tier evidence thresholds are provisional balance choices, independently editable before release.
- The lab validates equipment selection inside its existing database transaction and resolves unavailable saved items back to starter clothes. The candidate gateway rejects locked outfits, removed or malformed wardrobe receipts and unearned promotions relative to submitted evidence. It is not authoritative event-by-event anti-cheat: other snapshot evidence still needs complete server-side validation before deployment.
- Passed wardrobe unit and gateway negative/positive tests, the integrated Chromium mobile test (locked starting outfit, earned clothing, gift, selection and recovery), and the synthetic offline PWA sync lifecycle including cross-tab retry and stale-epoch rejection. The work is confined to the laboratory and candidate gateway; live Original and Lisa's edition, actual account data, production deployment and reset remain untouched. Remaining gate: production isolation/claim audit, release wiring, full schema validation and explicit reset consent.
