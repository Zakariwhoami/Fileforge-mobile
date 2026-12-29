# FileForge mobile

Offline file tools for Android and iPhone. No accounts, and files never leave the phone.

## Get the Android app (from Windows)

1. Create a new GitHub repository and push this folder to it.
2. Open the **Actions** tab and wait for "Build apps" to finish.
3. Download **FileForge-android**, unzip it, and open `app-debug.apk` on your phone.
   Allow installing from that source when Android asks.

This is a test build. Google Play needs a signed release bundle (`.aab`).

## iPhone

The workflow only checks that the iPhone app compiles. To run it on a phone or publish it you need
an Apple Developer account (paid, yearly) and either a Mac with Xcode or a cloud signing service.

## Work on it locally

Needs Node 24 or newer.

    npm install
    npm run dev      # screens in your browser
    npm test         # PDF logic
    npm run sync     # build and copy into android/ and ios/
    npx cap open android   # needs Android Studio

## Limits

- Up to 30 files and 200 MB in one go.
- Images over 16 million pixels are scaled down (the app says so).
- Not included yet: Word to PDF, Compress PDF, history.

## Third-party code

HEIC decoding uses `heic-to` (libheif), which is under the LGPL. Review its terms before publishing.
