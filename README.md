# Tripare Dog Breed Explorer

Browse downloaded breeds, search alternate names, combine filters and open details without a connection. The first launch requires internet. Group features are intentionally omitted.

## Quick start

Use Node 22.15+ with npm and a configured iOS simulator or Android emulator.

```sh
npm ci
cp .env.example .env
npm test
npm run typecheck
npm run ios
# or npm run android
```

The project uses Expo SDK 58. The local npm configuration uses legacy peer resolution for the existing React and optional web dependency versions. No API key is required. The test runner uses Node SQLite, which may print an experimental warning.

## Architecture

The provider opens SQLite and reads saved data before checking whether the catalog needs a refresh. Context and a reducer maintain a map of breeds by ID. The list and detail routes share the same catalog. Search, trait thresholds and multi-select filters run locally.

Launch shows up to 48 breeds. Scroll to the footer and tap **Load more breeds** to append one page. Each tap reads SQLite first and downloads and saves only a missing page. Search and filters cover the pages currently displayed. Refresh checks page one. Thumbnails download separately. Higher-resolution photos download on demand with fallback to smaller local copies.

```mermaid
flowchart TD
  A[Startup] --> B[(SQLite)]
  B --> C[Catalog provider]
  C --> D[Search and FlashList]
  C --> E[Breed details]
  F[Reconnect or refresh] --> G[Fetch one page]
  D -->|Load more| K{Saved page?}
  K -->|Yes| C
  K -->|No, online| G
  G --> H{Valid page?}
  H -->|Yes| B
  H -->|No| I[Keep saved records]
  E --> J[Local photo files]
  D --> J
```

See [architecture](docs/ARCHITECTURE.md), [decisions](docs/DECISIONS.md) and [measurements](docs/PERFORMANCE.md).

## Offline verification

1. Launch online and verify the list stops at 48. Tap Load more breeds once and verify 96. Wait separately for Saving previews to finish.
2. Search by alternate name, combine filters, open a breed, swipe through photos and enlarge one.
3. Switch to airplane mode. Reopen the same breed and another breed. Previously saved photos should display. A photo that was never downloaded may have only a thumbnail or placeholder.
4. Force-close and relaunch a standalone build in airplane mode. A Metro development session may still require a connection to the bundler. Verify the first 48 appear. Tap Load more breeds to reveal the next saved 48. Verify the list stops at the last saved page.
5. Restore connectivity and watch the refresh indicator. Pull down to refresh. Interrupt a later refresh and check that the saved pages remain.
6. Test a fresh installation offline. It should show a connection prompt until connectivity returns.

No device screenshots or runtime performance numbers are claimed in this source release.
