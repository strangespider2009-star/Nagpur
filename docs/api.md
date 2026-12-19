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

## Reply, reserve and complete

Use the IDs from the current feed. All three operations use the same JSON endpoint.

| Action | Other required fields | Effect |
| --- | --- | --- |
| `reply` | `post`, `name`, `contact`, `message` | Another workspace can reply once per open post. The message must be 2 to 500 characters. |
| `accept` | `post`, `reply` | The owner chooses a reply to that post. The whole listing leaves public search and `accepted` holds the selected reply ID. |
| `close` | `post` | The owner can withdraw an open post or finish a reservation. The server records the closure time. |

### Visibility by role

| Caller | Visible replies | Owner contact |
| --- | --- | --- |
| Post owner | All replies to this post, with contacts | Visible |
| Selected respondent | Own reply | Visible after selection |
| Other respondent | Own reply | Hidden |
| Visitor with no reply | None | Hidden |

A respondent can still see their activity when someone else is selected. Check whether `accepted` equals the ID of that respondent’s reply before showing a successful reservation. Closing a post keeps its selection history. The feed still has a 1,000-post limit.

## Handle failed writes

| Status | Next step |
| --- | --- |
| 400 | Display the validation message and let the user correct the field. |
| 401 | Check that the current browser workspace key is available. A new key starts a separate workspace. |
| 405 | Use GET for the feed or POST for an action. |
| 409 | Refresh the feed and check the current post, reply and ownership. A competing action may already have succeeded. |
| 413 | Reduce the batch size. The HTTP server limits the body to 150,000 bytes. The exchange checks a second limit of 50,000 UTF-16 code units. |

Exchange errors normally contain an `error` field. The HTTP size limit can yield an empty response, so check the status before parsing JSON.
