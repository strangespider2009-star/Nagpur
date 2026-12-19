# SpareGrid · Nagpur

SpareGrid is a working pilot for **The Missing Spare Part**. Maintenance teams search nearby inventory or post an urgent requirement. A dealer, repair shop or neighbouring factory can list surplus stock, respond privately and arrange a pickup.

![Exploded steel bearing](public/bearing.webp)

## Run locally

Use Node.js 22.18 or newer and npm. The server uses the built-in SQLite module.

```sh
npm ci
npm run dev
```

Open [localhost on port 3000](http://localhost:3000). Both the web UI and API run on the same port.

```sh
npm test
npm run build
npm start
```

The production build compiles the React interface with Vite after type checking. The Node server serves the built client, handles the exchange API and initializes SQLite automatically. A static file host alone won't run the shared exchange.

## Guides and checks

- [Supplier import guide](docs/import.md) includes CSV, spreadsheet and paper examples, plus help with line errors and repeated codes.
- [Release checks](docs/checks.md) cover cursor highlighting, reduced motion, mobile navigation, offline recovery and a two-profile pickup rehearsal.
- [Exchange API](docs/api.md) describes the feed, publication format, contact visibility and reservation rules.

To inspect a stock file locally before opening the website, run the preview from the repository root. It prints a JSON report and leaves the exchange untouched.

```sh
node scripts/review-stock.mjs examples/stock.csv
```

## Try a complete handoff

1. Open the app in two separate browser profiles, for example a normal window and a private window. Each receives a separate random workspace key.
2. As the factory, post a request for a part with its specification, quantity, area and urgency. Use a test email such as plant@example.org.
3. As the supplier, open **Request board**, select the request and choose **Offer this part**. Reply with availability, the pickup window and a different test email.
4. In the first window, open **My activity**. The feed refreshes every 20 seconds, on focus and on manual refresh. Choose the reply and confirm. The post leaves the open board and the selected supplier can see the factory’s contact.
5. Coordinate pickup outside the app. The owner can then mark the handoff complete. The same process works from a stock listing through **Request pickup**.

Open your own request in **My activity** to see possible nearby stock matches. The app compares normalized part numbers, checks available units, and ranks eligible listings by area. A name match is used when a code is missing. Confirm compatibility with the supplier.

Sample listings illustrate the interface and never accept replies. Hide them under **Filters** to see only user posts. Photos illustrate categories. Distances are rough area estimates used for sorting. Confirm stock, fit, condition, identity and the collection point directly with the other party.

## Stock import

Choose **List a part → Import stock**. Paste spreadsheet cells, upload CSV or enter one name per line. Quoted fields and tab-separated values are supported. Use up to 25 rows per batch. A header is optional. Review quantities and inferred categories before publishing.

```csv
name,code,quantity,details
Deep groove bearing,6205-2RS,6,Double seal
"Ball valve, brass",BV-25,2,1 inch
M18 proximity sensor,,1,
```

Missing quantities default to one and imported condition is unspecified. For records kept on paper, a descriptive name, quantity, area and business contact are enough to get started.

## Hosting

- Use a Node web service with a persistent writable disk. Run `npm ci && npm run build` during build and `npm start` for the service. Use HTTPS.
- Set `DB_PATH` to an absolute SQLite file on the persistent volume. The default is `data/sparegrid.sqlite`. The server honors `PORT` and `HOST`.
- Run one application instance per SQLite file. Back up the database with SQLite-aware tools. No API keys or external media services are required.
- This checkout is the portable Node edition. The private hosted edition uses the same React UI and exchange logic with managed SQL storage. The two deployments have separate data.

## Pilot boundaries

- The portable app uses a browser-held random key. Only its digest is stored on the server. Bookmarks and location preferences are device-local. Losing browser storage loses management access to guest posts.
- The API checks post ownership, keeps replies private to sender and recipient, and releases the owner's contact to the selected respondent. Stock and identities are self-reported. Confirmation reserves the entire post. List any remaining quantity separately.
- Start with a small group in Hingna MIDC and agree on a named inventory contact per business. Track time to first reply, request-to-close time, and actual successful pickups with the participants. Expand area by area once supply coverage improves.
- Before a public rollout, add verified business accounts, recovery, moderation, rate limiting, stock expiry, paginated results beyond the pilot feed of 1,000 posts, and a retention policy for contact data. There is no live GPS, payment processing, supplier integration or automated delivery.

## Project layout

- `src/Exchange.tsx` provides navigation, filtering, saved items, activity and pointer interactions.
- `src/Forms.tsx` provides listing, import, request and handoff dialogs.
- `src/model.ts` contains search normalization, CSV parsing, area estimates and labelled samples.
- `src/service.ts` provides validation, state changes and per-user response filtering.
- `database.mjs`, `schema.sql` and `server.mjs` provide the local SQL adapter and HTTP server.
- [Automated tests](tests/) exercise imports, search, suggestions, catalogue assets, SQLite transactions, exchange actions and the offline preview.

Inter is self-hosted under the [SIL Open Font License](public/inter-LICENSE.txt). Interface icons use Lucide. Product images are generated illustrations.
