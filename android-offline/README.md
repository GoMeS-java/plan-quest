# Вкач — отдельная офлайн-проверка Android

This Android **preview** is for invented data and device verification only. It is not the final new history. It is a distinct application (`ru.gomes.vkach.awakening.preview`) with a bundled WebView and independent OS-private storage. There is no INTERNET permission, no Google/Firebase connection, no service-worker update, no import of either older edition, no active reset and no old profile migration. The existing deployments, their PWA IDs, storage and databases remain untouched.

The preview starts a disposable test story on the device's current date (so it can be rehearsed before 2 January), with a 6000-step editable/lowerable starting reference and no bundled personal body/food settings. The actual history's 2 January 2027 start, explicit approval and durable signing will be a separate release. The prologue can be opened in Хранитель Равновесия. The personal diary, ordinary game state and backup export use the local app sandbox. For full backup or diary export, choose a local Downloads folder in the Android file picker; JSON copies are not encrypted. Preview import is disabled deliberately.

## Build and verification

Use Android SDK platform 35, build-tools 35.0.0, JDK 17, Python with Pillow, `zip`, `keytool` and Bash. From repository root:

```sh
bash android-offline/build-preview.sh
node tests/awakening-offline-preview.mjs
npm ci
npx playwright install chromium
node tests/awakening-offline-preview-browser.mjs
```

GitHub Actions workflow `Awakening Android offline preview` builds an APK artifact and verifies the asset boundary; the web runtime test uses Chromium and a mocked native file picker. No APK is pushed to Pages or a release. The APK is signed with an ephemeral preview key generated on every build, **not an update-compatible signature**. Do not enter real records or uninstall another app. A new APK built with another key cannot update the preview in place; keep the preview separate and only delete its disposable data if desired. A stable production key must remain under the user's control, not in Git or a shared artifact.

Physical Android acceptance: install this distinct preview, start while airplane mode is enabled, verify screen rendering on the phone, save a synthetic diary entry, repeat after force-stop/relaunch, play/skip prologue and repair scene, export and inspect a synthetic JSON file. Also test system Back, keyboard, screen rotation, audio when backgrounded, and verify that the original and separate personal app remain installed and untouched. No real data before this passes and stable signing/backup restoration policy is implemented.
