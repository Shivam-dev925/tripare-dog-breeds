# Performance checks

## Device checks

The developer reported that the app became usable in under 3 seconds with saved data and used less than 150 MB of memory. The exact readings, build details and profiler screenshots were not recorded here.

Scrolling still needs a frame trace. A steady 120 on the device display alone cannot confirm how many frames the app rendered.

## Bundle sizes

Local Expo production exports produced one Hermes main bundle per platform.

| Platform | Main bundle |
| --- | ---: |
| Android | 2,847,837 bytes |
| iOS | 2,860,820 bytes |

These figures exclude native code and separately packaged assets. They do not measure the installed app size or runtime memory.

## How to repeat the checks

1. Record the phone model, OS, build and commit. Use a release build. Save the pages, then close the app without deleting its data.
2. Start timing at launch and stop when a tap on a breed opens its details. Repeat three times and report each result.
3. Load all six pages. Record a system trace while scrolling the full list in both directions for 30 seconds. Inspect frame timing and missed frames during movement.
4. Record memory during the same route, then open and close the gallery. Record the peak and the measurement method. Save the frame and memory screenshots separately.

The Maestro flows capture app screens. They do not measure frame rate, launch time or memory.


## Android test evidence

The latest local Expo Go run completed both online flows. [Five screenshots](screenshots/) show the first page, filtered results, overview, traits and gallery. The pagination test checked that scrolling left the count at 48 until a tap raised it to 96. The offline restart scenario runs separately on a standalone APK in GitHub Actions.

The workflow collects Android activity startup output, frame statistics during pagination and a memory snapshot after scrolling. These emulator readings help investigate regressions. They cannot establish time to first interaction, sustained FPS or peak memory on a physical phone.
