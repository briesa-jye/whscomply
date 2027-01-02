# WHSCOMPLY for Android

A native shell around the live site (`https://www.whscomply.com.au`), the same approach as the iPhone app in `../ios`.
Website changes reach the app as soon as they are deployed; only changes in this folder need a new Play Store release.

Kotlin, Android 11 (API 30) and up, no Compose. Package `com.whscomply.app`.

What the app adds, matching iOS: check-in and check-out inside a site boundary (location, only while the app is open),
camera capture and file picking, a screen-lock gate (fingerprint, face or screen lock) with the recent-apps preview hidden,
launcher shortcuts (report an incident, site diary entry, site photos, app settings), printing, export to the share sheet,
an offline screen, pull to refresh, and a consent prompt before anything goes to the AI.
It hides sign-up, pricing and billing, because Google Play requires Play Billing for in-app subscriptions.

Not done yet: dictation (the site's speech input does not run inside Android's WebView), and Play Store signing.

Records are saved on the device. They do not sync with the website or another phone.

## Run it

1. Install Android Studio (Ladybug or later). It brings the JDK and the Android SDK.
2. Open this `android` folder. Let Gradle sync.
3. Pick an emulator or a phone with USB debugging and press Run.

From a terminal: `./gradlew assembleDebug` (after Android Studio has created the wrapper), APK in `app/build/outputs/apk/debug/`.

## Where things are

- `Config.kt`: the site address, the blocked pages, and the two privacy settings. Change the address here if the domain changes.
- `Bridge.kt`: the script added to every page (print, exports, AI consent, hides billing).
- `MainActivity.kt`: the web view, permissions, camera and files, lock, offline screen.
- `Exports.kt`: saves an export and opens the share sheet.
- `SettingsActivity.kt`: "Require screen lock" and "Allow AI features" (hold the app icon > App settings).

## Before you submit

- **It is a demo.** The site shows sample data and accepts any sign-in. Google Play expects real accounts.
- **Privacy policy.** Play requires a public URL: `https://www.whscomply.com.au/privacy`. Fill in the Data safety form
  (photos, location and AI content are sent for app functionality).
- **Web wrappers** can be refused as minimum functionality. The native features above help.
- **Signing.** `./gradlew bundleRelease` signs with the upload key named in `~/.whscomply-android/keystore.properties`
  (outside git; back that folder up). Without it the release is left unsigned. Enrol in Play App Signing.
- **Account deletion.** Give Play the URL `https://www.whscomply.com.au/delete-account`. Requests arrive in admin
  Enquiries and by email, and a person deletes the account.
- **Developer account.** Google Play Console, one-off US$25: https://play.google.com/console/signup
