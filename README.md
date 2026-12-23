# Tripare Dog Breed Explorer

Browse dog breeds, compare traits and save the breeds you’ve opened for your next visit. The app uses React Native, TypeScript and Expo SDK 58. It gets breed information from the [Dog API](https://dogapi.dog/docs/api-v2) without an API key.

## Quick start

Use Node.js 22.15 or later, npm and a phone with a compatible Expo Go version or a configured simulator.

```sh
npm install
cp .env.example .env
npm run android
# On macOS with the iOS simulator
npm run ios
```

For a physical phone, you can also run `npm start` and scan the QR code in Expo Go. Connect to the internet for the first download.

## Try the app

1. Search for **Akita** or another name. Open a card to see its lifespan, weight, height and origin.
2. Switch to **Traits** to compare scores. In **Gallery**, swipe between photos or tap one to enlarge it. Credits appear with the photo.
3. Go back and combine filters. For example, select **Small** and **Medium** under size, then choose a coat length.
4. Scroll to **Load more breeds**. Each tap adds one page of up to 48 breeds. With 283 breeds, the last page adds 43.

## Android screenshots

These screens came from the Android Maestro run in Expo Go. The list starts with 48 of 283 breeds. Selecting **Small** narrows the first page to eight matches.

| Breed list | Small breeds | Akita overview |
| --- | --- | --- |
| <img src="docs/screenshots/breed-list.png" alt="First 48 breeds with thumbnails" width="230"> | <img src="docs/screenshots/filtered-list.png" alt="Small breed filter showing eight results" width="230"> | <img src="docs/screenshots/overview.png" alt="Akita photo, description and weight ranges" width="230"> |

| Traits | Gallery |
| --- | --- |
| <img src="docs/screenshots/traits.png" alt="Akita trait scores and temperament" width="230"> | <img src="docs/screenshots/gallery.png" alt="Akita gallery with photo credit and license links" width="230"> |

## Run the Android pipeline

Open [GitHub Actions](https://github.com/Shivam-dev925/tripare-dog-breeds/actions/workflows/android.yml), choose **Run workflow**, select **main** and start the run. The [workflow](.github/workflows/android.yml) runs only when you start it manually. It needs no signing secrets.

1. Install the locked dependencies, check TypeScript, run the SQLite tests and validate the Maestro files.
2. Export the iOS JavaScript bundle and build a standalone Android APK for ARM64 phones and x86_64 emulators.
3. Install the APK on an Android 15 emulator. Check search, filters, breed details, photos and loading a second page.
4. Close the app, disconnect the emulator and reopen it. Check the offline message, saved details and the second page from SQLite.

Download **android-results** from the run for screenshots, JUnit reports, bundle sizes and Android diagnostics. If a test fails, the run keeps the available results for debugging. A passing run also provides **tripare-apk** with the APK and a SHA-256 checksum. Both artifacts expire after 14 days. The APK uses Expo’s development signing key for testing. The workflow does not publish to an app store or change the repository.

## How it works

I use React Context and a reducer so the home and detail screens can share breeds by ID. FlashList reuses cards during scrolling. Each card shows a thumbnail and a short summary. The full traits, origin and image credits stay on the detail screen.

SQLite keeps the data on the phone. The app opens with the first page, even if you saved more pages earlier. Each tap checks the phone before making a request. If a download fails, the previous pages stay available. The app saves small previews separately and fetches larger images when you open them.

```mermaid
flowchart TD
  A[Load more breeds] --> B{Page saved?}
  B -->|Yes| C[(SQLite)]
  B -->|No| D[Request one Dog API page]
  D --> E{Valid response?}
  E -->|Yes| C
  E -->|No| F[Keep saved breeds and show retry message]
  C --> G[Shared breed list]
  G --> H[Search and filters]
  G --> I[Breed details]
```

**Offline limits** — Search and filters use the pages currently loaded. Open all six pages online to save the full list. Pulling down or reconnecting refreshes page one. Later pages stay saved unless the first page’s IDs or order change, or the total changes. A photo you haven’t opened may only have a small preview. This version uses a light theme and does not group breeds.

See [Architecture](docs/ARCHITECTURE.md) and [Why I made these choices](docs/DECISIONS.md).

## Tests

```sh
npm run typecheck
npm test
```

All nine Node tests and both online Maestro flows passed locally. The standalone offline flow still needs a device run.

The Node tests use a temporary SQLite database and simulated API responses. They check pagination, duplicate requests, offline reopening, failed writes, filtering, retries and photo storage.

### Android E2E tests with Maestro

Install the [Maestro mobile CLI](https://docs.maestro.dev/maestro-cli/how-to-install-maestro-cli) and Android platform tools. Connect one unlocked Android phone over USB and check that `adb devices` shows it as authorized. Open Tripare in Expo Go, dismiss any developer overlays and start at the top of the first page with no search or filters. The tests use the live catalog and expect Akita, its photos and the Small size option on page one.

```sh
maestro check-syntax .maestro/*.yaml
bash .maestro/run.sh online
```

The [discovery flow](.maestro/discover.yaml) checks filters, empty results, search, details, traits and the photo viewer. The [pagination flow](.maestro/pagination.yaml) checks that scrolling stops at 48 and one tap increases the count to 96. The runner prints the folder containing the screenshots. Check the images for notifications before sharing them.

For the [offline flow](.maestro/offline.yaml), leave the loaded app open, return to the list, clear the search and disconnect Wi-Fi and mobile data on the test phone. Keep USB connected. Restore connectivity after the test.

```sh
bash .maestro/run.sh offline
```

This checks an open session. To verify persistence separately, use a standalone build, load two pages, close the app and reopen it offline. Check that the first page appears and another tap restores the second page without internet.

## Performance

| Check | Result |
| --- | --- |
| Cached startup | Under 3 seconds in a manual device check |
| Memory | Under 150 MB in a manual device check |
| Scrolling | 60 FPS target, frame trace pending |
| Android Hermes bundle | 2,847,837 bytes |
| iOS Hermes bundle | 2,860,820 bytes |

The sizes are from local Expo production exports. The [performance report](docs/PERFORMANCE.md) explains what was measured and which profiler captures are still missing.
