# Why I built the app this way

## Why load 48 breeds at a time?

I wanted someone to be able to open the app, look at a few dogs and leave without downloading all 283 breeds. The app loads one page at a time. Scrolling to the bottom brings up **Load more breeds**, and tapping it loads the next page.

The trade-off is that only pages you’ve saved are available offline. To browse all 283 breeds without internet, you need to load all six pages while you’re online.

## Why SQLite?

I wanted people to keep browsing after closing the app or losing their connection. SQLite lets me save a page on the phone and read it again later. I can also look up a single breed by its ID.

I save each page in one step. If the phone runs out of space halfway through a save, SQLite cancels the whole step. You keep the pages you already had and can retry the one that failed.

## Why React Context and useReducer?

The home screen and the breed details screen need the same information. I keep one shared list of loaded breeds in memory using React Context. Each breed has a unique ID, so the details screen can find it quickly.

I use `useReducer` to handle changes like adding a page, showing a loading message or reporting an error. For these two screens, React’s built-in tools were enough.

## Why FlashList?

A list of 283 names would be fairly small. Here, each breed also comes with traits, coat details, origin and links to several photos. Showing all of that on every card would give the phone more work to do while you scroll.

FlashList reuses cards as they move off screen. I keep each card simple with a small photo, name, lifespan and short description. You can open the details screen for the rest.

## How did I choose the filters?

I run search and filters on the phone so they work offline. Search waits a quarter of a second after you stop typing, then checks both the breed name and its other names.

If you choose **Small** and **Medium**, either size qualifies. If you also select **Short coat**, the dog must have a short coat and fit one of those two sizes.

I use the average of the available minimum and maximum adult weights for males and females to estimate size.

| Size | Average adult weight |
| --- | --- |
| Small | Under 10 kg |
| Medium | 10 kg to under 25 kg |
| Large | 25 kg to under 45 kg |
| Giant | 45 kg and above |

If a breed has no weight information, I leave its size blank. The **Score 4+** filter helps find breeds rated at least 4 out of 5 for getting along with children, dogs or strangers. Exercise is shown in minutes per day, with a full bar at 180 minutes.

This version skips breed groups. You can filter by size, coat, hypoallergenic status, temperament and social traits.

## Why save small photos first?

Each breed can have several photos. Saving every large photo would use more mobile data and phone storage, so I save small previews first and load larger photos when you open them.

I set aside 24 MiB of storage for previews and 64 MiB for larger photos. When either fills up, the app removes the photos you haven’t viewed for the longest time. Offline, you may see a smaller saved image or a placeholder.

## What if the connection drops or the API sends bad data?

For a timeout or a temporary server error, the app retries up to three times, waiting a little longer each time. Repeated taps during a download share the same request.

I check the page number, the number of breeds and the breed IDs before accepting a page. A missing optional detail, like coat length, can stay blank. A missing name or ID makes the page unreliable, so the app keeps the previously saved data and lets you try again.
