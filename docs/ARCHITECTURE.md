# How the app works

When you open the app, it checks your phone for saved breeds first. If you’ve used the app before, you can start browsing even without internet. On a fresh install, you need a connection to download the first 48 breeds.

## What happens when you tap Load more breeds?

Say you see **48 of 283 breeds loaded**. Scrolling to the bottom brings you to the button. The app waits for you to tap it before loading the next page.

```mermaid
flowchart TD
  A[Tap Load more breeds] --> B{Is the next page saved?}
  B -->|Yes| C[Read it from the phone]
  B -->|No| D{Is there internet?}
  D -->|No| E[Keep the current list and show a message]
  D -->|Yes| F[Ask the Dog API for one page]
  F --> G{Did the page pass all checks?}
  G -->|Yes| H[Save the page in SQLite]
  G -->|No| E
  C --> I[Add the breeds to the list]
  H --> I
```

After the first tap, you’ll see **96 of 283 breeds loaded**. With 283 breeds, the first five pages have 48 breeds each and the last one has 43. The button disappears when you reach the end. The app gets the total from the Dog API, so it can change.

## What happens when you reopen the app?

If you saved 96 breeds yesterday, the app still opens with the first 48 today. Tap **Load more breeds** to see the next 48 from your phone, even in airplane mode. You’ll need internet for page three if you haven’t downloaded it yet.

Search and filters work on the breeds currently loaded. If a breed is on page two, you’ll need to load that page before it appears in your search results.

## Where does the data go?

SQLite is a small database on the phone. The app uses three tables in `tripare.db`.

| Table | What it keeps |
| --- | --- |
| `breeds` | Each breed’s ID, name, details and the time it was last updated |
| `sync_metadata` | When the first page was last updated and how many breeds the API reported |
| `image_cache` | Each photo’s web address, saved file name, size and when it was last used |

The photos themselves are files on the phone. The app saves small previews separately, so you can read about a breed while its photo is still downloading.

## What happens when you open a breed?

The list and details screens share the loaded breeds. When you tap a card, Expo Router opens the details screen using the breed’s ID. The screen can show the saved information straight away. If you’re online, it also asks the API for the latest details for that breed.

## When does the list update?

Pulling down on the list or getting back online refreshes the first page. The app also checks when it opens, when you return to it and every 15 minutes while it’s active. If the first page is missing or at least six hours old, the app tries to fetch it.

If the first page has the same breed IDs in the same order and the total hasn’t changed, the app keeps the later pages. If either changes, breeds may have moved between pages. The app then starts again with the new first page. You’ll need to tap **Load more breeds** to save the later pages again.

If a request or save fails, the app keeps the previously saved data and shows a message so you can retry.
