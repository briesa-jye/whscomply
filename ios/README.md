# WHSCOMPLY for iPhone and iPad

A native shell around the live site (`https://www.whscomply.com.au`), matching the Android app in `../android`.
Website changes reach the app as soon as they are deployed; only changes in this folder need a new App Store release.

What the app adds: check-in and check-out inside a site boundary (only while the app is open), camera capture, Face ID
lock (iOS Settings > WHSCOMPLY), Home Screen quick actions, printing and export to the share sheet, an offline screen,
and a consent prompt before anything goes to the AI. It hides sign-up, pricing and billing, because Apple does not
allow selling subscriptions this way.

Signed-in companies' records are stored online and match the website.

## Run it

1. Install Xcode 26 or later from the Mac App Store, into Applications, with the iOS platform.
2. `sudo xcode-select -s /Applications/Xcode.app`
3. `open WHSCOMPLY.xcodeproj`, pick an iPhone simulator and press Run.

## Submit

The listing text, privacy answers, review notes and steps are in [../docs/APP_STORE.md](../docs/APP_STORE.md).
