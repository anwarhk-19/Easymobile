# Bhatkal Mobile Hub: Android app

A Capacitor app that opens the website (https://easymobile.devpulsetech.com) in a native shell,
with the black & gold icon, splash screen and an offline page (`www/offline.html`).

## Getting an APK (no Android Studio needed)

1. GitHub → **Actions → Android APK → Run workflow** (it also runs on every push to `master` that changes `mobile/`).
2. When it finishes, open the run and download **bhatkal-mobile-hub-apk** under *Artifacts* (a zip with the `.apk`).
3. Website → **Admin → Android app** → upload the `.apk` with its version. Customers download it from `/app`.

Without signing secrets the build is **debug-signed**: fine for testing. For a real release, add a signing
key once (keep a backup — updates must be signed with the same key):

```bash
keytool -genkeypair -v -keystore release.keystore -alias bmh -keyalg RSA -keysize 2048 -validity 10000
base64 -w0 release.keystore   # copy the output
```

GitHub → Settings → Secrets and variables → Actions → add `ANDROID_KEYSTORE_BASE64` (that output),
`ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS` (`bmh`) and `ANDROID_KEY_PASSWORD`.
Never commit the keystore.

## Local build (needs Android SDK + Java 21)

```bash
npm ci
npm run apk:debug    # android/app/build/outputs/apk/debug/app-debug.apk
```

To point the app at another site, change `server.url` in `capacitor.config.json` and run `npx cap sync android`.
