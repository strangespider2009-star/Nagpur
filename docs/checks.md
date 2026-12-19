# Check a SpareGrid release

Run `npm test` and `npm run build` from the project root. The automated tests use isolated SQLite stores. To review the production bundle on your own machine, start a local instance with an empty, temporary database.

```sh
HOST=127.0.0.1 DB_PATH=:memory: npm start
```

The command uses POSIX shell syntax. Open [localhost](http://localhost:3000). Stopping the process resets the test listings. Keep the browser profiles open through the entire exercise.

## Pointer, keyboard and touch

| Check | Expected result |
| --- | --- |
| Move a mouse across the desktop hero, then into the results. | The highlight follows the pointer within the hero and fades on exit. The bearing shifts slightly and the search field stays still. |
| Activate the 6205-2RS callout. Open a result and dismiss it. | The search targets the bearing code. The detail sheet opens above the page. The page can scroll again after dismissal. |
| Navigate with Tab and Shift+Tab. Open Filters with Enter, then press Escape. | The current control has a visible focus indicator. Focus stays inside the open dialog and Escape dismisses it. |
| Turn on reduced motion in the operating system or browser emulator and reload. | The bearing stays still, results appear immediately and the dialog has no entrance animation. |
| At a narrow phone width, open Menu, change location, search and save an item. | Every action works by touch. Open Saved parts from Menu and confirm that the item is present. |
| Reload the same profile, then open a second profile. | The first keeps its area and saved IDs when local storage is enabled. The second has independent settings. |

## Search and recovery

1. On a fresh test database, use **Filters → Hide sample listings → Apply filters**. The stock search should show an empty state. Clear the filters to see the illustrated examples again.
2. Set a minimum quantity greater than the available units for a specific item. Check that it drops out of the results and returns when you reset the filters.
3. With the page already open, use the browser’s offline mode and switch focus away and back. Look for the connection warning. Restore connectivity and select **Retry**. The warning should clear after a successful feed refresh.

When reporting a problem, record the screen size, input method, motion preference and steps that reproduce it. Use sample contacts and leave browser keys out of screenshots.
