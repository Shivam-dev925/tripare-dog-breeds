# Verification report

The earlier Expo production export generated one Hermes main bundle per mobile platform. Android measured 2,846,840 bytes and iOS measured 2,859,839 bytes. These figures exclude native binaries and separately packaged assets.

The TypeScript compiler and nine Node tests passed. The tests use on-disk SQLite with a thin adapter and simulated API and file bindings. They exercise six pages and 283 synthetic breeds, manual pagination, cache reopening, filtering, refresh failures, rollback, corruption recovery, retry behavior and photo eviction.

Device launch time, frame rate, peak memory, visual screenshots and live API behavior remain unverified. Run a release build on a device with the catalog cached. Measure startup to the first interactive card, then tap Load more breeds until all pages are visible, scroll through the complete list and open the gallery. Record Instruments or Android Studio profiler memory and frame timings. Compare against 3 seconds, 60 fps and 150 MB. A successful bundle export does not establish those targets.
