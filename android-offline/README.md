# Вкач — отдельная офлайн-проверка Android

This Android **preview** is for invented data and device verification only. It is not the final new history. It is a distinct application (`ru.gomes.vkach.awakening.preview7`) with a bundled WebView and independent OS-private storage. There is no INTERNET permission, no Google/Firebase connection, no service-worker update, no import of either older edition, no active reset and no old profile migration. The existing deployments, their PWA IDs, storage and databases remain untouched.

The preview starts a disposable test story on the device's current date (so it can be rehearsed before 2 January), with a 6000-step editable/lowerable starting reference and no bundled personal body/food settings. The actual history's 2 January 2027 start, explicit approval and durable signing will be a separate release. Preview 3 plays its own prologue on first launch (once per preview installation, after finish or intentional skip). Replay is available in Хранитель Равновесия. The bottom dock has a separate notebook; entry numbers are chronological records, including deleted records, rather than calendar days. Optional filters and export are in History. The hourglass is visually removed. Restored the original interactive in-engine prologue and event scenes (no MP4), including their original captions, scene controls, event-specific game assets and optional sound effects. Daily micro-moments use the original compact feedback. Removed identical decorative sconces from all ten rooms; ambient room lighting and painted scenery remain. The personal diary, ordinary game state and backup export use the local app sandbox. For full backup or diary export, choose a local Downloads folder in the Android file picker; JSON copies are not encrypted. Preview import is disabled deliberately.

## Build and verification

Use Android SDK platform 35, build-tools 35.0.0, JDK 17, Python with Pillow, Node.js, `zip`, `keytool` and Bash. From repository root:

```sh
bash android-offline/build-preview.sh
node tests/awakening-offline-preview.mjs
npm ci
npx playwright install chromium
node tests/awakening-offline-preview-browser.mjs
```

GitHub Actions workflow `Awakening Android offline preview` builds an APK artifact and verifies the asset boundary; the web runtime test uses Chromium and a mocked native file picker. No APK is pushed to Pages or a release. The APK is signed with an ephemeral preview key generated on every build, **not an update-compatible signature**. Do not enter real records or uninstall another app. Preview 3 uses a different package from Previews 1 and 2, so it can be installed alongside it without deleting anything. Future builds of the same preview package still require compatible signing to update. A stable production key must remain under the user's control, not in Git or a shared artifact.

Physical Android acceptance: install this distinct preview, start while airplane mode is enabled, verify screen rendering on the phone, save a synthetic diary entry, repeat after force-stop/relaunch, play/skip prologue and repair scene, export and inspect a synthetic JSON file. Also test system Back, keyboard, screen rotation, audio when backgrounded, and verify that the original and separate personal app remain installed and untouched. No real data before this passes and stable signing/backup restoration policy is implemented.

Preview 7 adds a local guided starter session, per-exercise feedback, optional
automatic progression (one small physical increase per 14 days; initial
14-day adaptation; distinct actual days; lower on repeated difficulty),
walking and meditation feedback, and automatic baseline/rolling weight
projection. Actual steps and weight still require manual measurement. No
automatic calorie restriction, medical inference, new phase activation or
cloud integration. The developer's local test profile contains no private
weight target. Manual controls remain available; the guided plan is optional.

## Permanent offline release
Set `VKACH_RELEASE=1 VKACH_VERSION_CODE=20000 VKACH_VERSION_NAME=2.0.0` for the
first permanent Android release. The application ID is
`ru.gomes.vkach.awakening.release`; retain it, the native origin and the storage
namespace for subsequent builds. Increase versionCode for each update. The
workflow emits an aligned **unsigned** APK and SDK signing utility; sign
outside GitHub with the owner's durable private key. Never commit/upload the
key or password to the repository or workflow. Verify the signing certificate
matches the initial release on future updates. The permanent release starts
on January 2, 2027, and does not import preview/other edition records.
Cloud synchronization and local backup import remain disabled until a
safe restore workflow is implemented; export remains private and available.
