# Exchange API

The Node server handles `/api/exchange` on the same origin as the website. The browser creates a random UUID per workspace and sends it in the `X-Workspace-Key` header on every call. Keep this key private. Guest access to earlier activity depends on the same key being available in that browser.

## Read the feed

A `GET` returns a JSON array of up to 1,000 posts, newest first. The feed includes open stock and requests, plus closed or matched records where the workspace owns the post or sent a reply. Sample entries are supplied separately by the client. Treat each response as private to that workspace.

A post has the item fields below plus `company`, `area`, `kind`, a server-generated `id`, a `mine` flag, `created`, `closed`, `accepted` and a filtered `replies` array. Times are Unix milliseconds. An open post has null values for both `closed` and `accepted`. Contact visibility depends on the caller.

## Publish a request or stock listing

Send JSON with `POST` and `Content-Type: application/json`. Here is a complete example for a local test instance.

```json
{
  "action": "publish",
  "kind": "request",
  "company": "Pilot Plant",
  "area": "MIHAN",
  "contact": "plant@example.org",
  "items": [
    {
      "name": "Deep groove bearing",
      "code": "6205-2RS",
      "quantity": 4,
      "category": "Bearings",
      "details": "25 × 52 × 15 mm",
      "condition": "Unspecified",
      "urgency": "Today"
    }
  ]
}
```

Use `stock` for available inventory. Supply all item fields, using empty strings for missing codes or details. Choose the exact area, category, condition and urgency values defined in [the shared model](../src/model.ts). Each item must have a whole quantity from 1 to 99,999. Company and item names accept 2 to 90 characters. Provide an email or phone number for the contact.

One publication accepts 1 to 25 items. Each gets its own post ID. A successful write returns `{"ok":true}`. Read the feed again for the resulting IDs and state. If the response is lost, refresh the feed before submitting again to avoid duplicates.
