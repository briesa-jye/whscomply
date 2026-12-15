# WHSCOMPLY for iPhone and iPad

A native shell around the live site (`https://whscomply-six.vercel.app`). Website changes reach the app
as soon as they are deployed; only changes in this folder need a new App Store release.

What the app adds: check-in and check-out inside a site boundary (only while the app is open), camera capture, Face ID lock (iOS Settings > WHSCOMPLY), Home Screen quick actions,
printing and export to the share sheet, an offline screen, and a consent prompt before anything goes to the AI.
It hides sign-up, pricing and billing, because Apple does not allow selling subscriptions this way.

Records are saved on the device. They do not sync with the website or another phone.

## Run it

1. Install Xcode 26 or later from the Mac App Store, into Applications, with the iOS platform.
2. `sudo xcode-select -s /Applications/Xcode.app`
3. `open WHSCOMPLY.xcodeproj`, pick an iPhone simulator and press Run.

## Before you submit

Apple is likely to reject the app as it stands. Fix these first:

- **It is a demo.** The site shows sample data and accepts any sign-in (guidelines 2.1 and 2.2). It needs real accounts.
- **Privacy and support pages.** Deploy the site, then give App Store Connect
  `https://whscomply-six.vercel.app/privacy` and `/support`. Both list `hello@whscomply.com`, so make sure
  that address receives mail. Have the policy checked before you rely on it.
- **Web wrappers** can be refused (guideline 4.2). The native features help but do not guarantee approval.
- **The domain.** `whscomply.com` did not resolve when this was built. If you switch to it, change
  `WHSCOMPLY/Config.swift` and `WKAppBoundDomains` in `Info.plist`.
- **Account deletion.** Once people can create accounts, they must be able to delete them in the app (5.1.1(v)).

## Submit

1. Join the Apple Developer Program (US$99 a year): https://developer.apple.com/programs/enroll/
   Enrolling as a company shows the company name on the store and needs a D-U-N-S number.
2. In Xcode: target WHSCOMPLY > Signing & Capabilities > choose your team. The bundle ID is `com.whscomply.app`.
3. In App Store Connect (https://appstoreconnect.apple.com) create a new app with that bundle ID.
4. In Xcode: choose "Any iOS Device", then Product > Archive > Distribute App > App Store Connect.
5. Try it through TestFlight on a real phone. Check the camera, Face ID, an export, printing and the AI prompt.
6. Fill in the listing: description, category (Business), privacy answers (user content and photos are sent
   for app functionality when AI is used), age rating, and screenshots for a 6.9" iPhone and a 13" iPad.
7. In the review notes, say how to sign in and list the native features above. Then submit.
