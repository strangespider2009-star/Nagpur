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

## Rehearse a pickup with two browser profiles

Use the local instance above and two independent browser profiles. Several private windows can share one workspace. Use test addresses from `example.org` throughout.

1. In the **supplier** profile, import [stock.csv](../examples/stock.csv) following the [import guide](import.md). List the three rows in Hingna MIDC as Pilot Shop. Leave the browser open.
2. In the **factory** profile, post a request for four bearings in MIHAN. Enter `6205 2RS` as the part number. Under **My activity → My requests**, open the new request and look for Pilot Shop under **Possible stock matches**.
3. Open that match and choose **Request pickup**. Include a collection time and quantity in the message. The factory can still see its own reply before selection.
4. Switch to the supplier profile. In **My activity → My listings**, open the bearing. Check the factory’s message, select **Accept reply** and choose **Cancel** once. The listing should stay open. Repeat and choose **Confirm**.
5. Switch back to the factory. Under **My activity → Sent replies**, check that the selected buyer now sees the supplier contact. The whole bearing listing leaves public search, including the two surplus units. The valve and sensor remain available.
6. In the supplier profile choose **Complete handoff** and confirm. In the factory profile close the original request separately. Refresh both profiles and check the closed records in **My activity**.

If the second profile has stale data, bring the tab into focus or wait for the 20-second refresh interval. A selected stock listing and the original request have independent IDs. Completing the pickup leaves the request open until its owner closes it.
