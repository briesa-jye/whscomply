# App Store submission (iPhone and iPad)

## Listing

- **Name:** WHSCOMPLY
- **Subtitle:** Site safety records on site
- **Bundle ID:** com.whscomply.app
- **Category:** Business (second: Productivity)
- **Price:** Free. Accounts are set up outside the app.
- **Privacy policy URL:** https://www.whscomply.com.au/privacy
- **Support URL:** https://www.whscomply.com.au/support
- **Keywords:** WHS,OHS,SWMS,safety,construction,site diary,induction,incident,hazard,toolbox,check in,builder

**Promotional text**

Check in on site, take photos as evidence and record incidents, hazards and defects from your phone.

**Description**

WHSCOMPLY keeps a building company's safety records in one place, for Australian sites.

On site:
- Check in and out inside the site boundary
- Add photos to notes, incidents, hazards, defects and checks
- Report an incident, a near miss or a hazard
- Keep the site diary and log defects
- Run toolbox talks and prestart meetings

In the office:
- SWMS and signatures
- Worker tickets, inductions and subcontractor insurances, with expiry dates
- Corrective actions, inspections and registers
- AI tools that fill in a report from your description, for you to check before saving

You need a WHSCOMPLY account. Workers and subcontractors sign in with the invitation from their builder.

## App Privacy answers

Tracking: none. Everything below is used for app functionality and linked to the person:
name, email address, phone number, precise location, photos, health (injury details in incident records),
user ID, other user content. These match `ios/WHSCOMPLY/PrivacyInfo.xcprivacy`.

## Age rating

No restricted content. No public user-generated content, gambling or web browsing.

## Review notes (paste into App Store Connect)

> WHSCOMPLY is for building companies and their workers to meet Australian work health and safety duties.
> Sign in with the demo account below. It holds made-up sample data.
> Native features: camera capture for evidence photos, site check-in by location (only while the app is open),
> Face ID lock (iOS Settings > WHSCOMPLY > Require Face ID), Home Screen quick actions (hold the app icon),
> printing and export to the share sheet, and a consent prompt before anything is sent to the AI provider (Anthropic).
> The app sells nothing. To ask for an account to be deleted, open the account menu and choose delete account.
>
> Demo email: (enter the sample company login)
> Demo password: (enter it in App Store Connect only, never in this repository)

## Steps

1. Join the Apple Developer Program (US$99 a year): https://developer.apple.com/programs/enroll/
   Enrolling as a company shows the company name in the store and needs a D-U-N-S number.
2. In Xcode > Settings > Accounts, sign in with that Apple ID. Open `ios/WHSCOMPLY.xcodeproj`, select the
   WHSCOMPLY target > Signing & Capabilities, and choose the team.
3. In App Store Connect (https://appstoreconnect.apple.com), create the app with the bundle ID above.
4. In Xcode choose "Any iOS Device", then Product > Archive > Distribute App > App Store Connect.
5. Install through TestFlight on a real iPhone. Check sign-in, camera, check-in, Face ID, an export, printing and
   the AI consent prompt.
6. Add screenshots (6.9" iPhone and 13" iPad), paste the text above and submit.

## Risks at review

- Apple can refuse apps that mostly show a website (guideline 4.2). The native features above help.
- Account deletion (5.1.1(v)) is a request that a person completes. If Apple asks for deletion without that step,
  it has to be built.
