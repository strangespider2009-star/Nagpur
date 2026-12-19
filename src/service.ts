import { z } from 'zod';
import { areas, categories, conditions, urgencies } from './model.ts';

type Param = string | number;
export type Query = [string, ...Param[]];
export interface Database {
  read<T>(query: Query): Promise<T[]>;
  write(queries: Query[]): Promise<number>;
}
type Row = {
  id: string;
  owner: string;
  kind: string;
  body: string;
  contact: string;
  created: number;
  closed: number | null;
  accepted: string | null;
};
type ReplyRow = Row & { post: string };
const label = z.string().trim().min(2).max(90);
const contact = z
  .string()
  .trim()
  .max(120)
  .refine(
    (v) => z.string().email().safeParse(v).success || /^\+?\d{7,15}$/.test(v.replace(/[ -]/g, '')),
  );
const item = z.object({
  name: label,
  code: z.string().trim().max(64),
  category: z.enum(categories),
  details: z.string().trim().max(500),
  quantity: z.number().int().min(1).max(99999),
  condition: z.enum(conditions),
  urgency: z.enum(urgencies),
});
const id = z.string().uuid();
const actions = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('publish'),
    kind: z.enum(['stock', 'request']),
    items: z.array(item).min(1).max(25),
    company: label,
    area: z.enum(areas),
    contact,
  }),
  z.object({
    action: z.literal('reply'),
    post: id,
    name: label,
    contact,
    message: z.string().trim().min(2).max(500),
  }),
  z.object({ action: z.literal('accept'), post: id, reply: id }),
  z.object({ action: z.literal('close'), post: id }),
]);
function json(data: unknown, status = 200) {
  return Response.json(data, { status, headers: { 'Cache-Control': 'private, no-store' } });
}
async function feed(db: Database, owner: string) {
  const [posts, replies] = await Promise.all([
    db.read<Row>([
      `SELECT * FROM posts WHERE (closed IS NULL AND accepted IS NULL)
      OR owner=? OR id IN (SELECT post FROM replies WHERE owner=?) ORDER BY created DESC LIMIT 1000`,
      owner,
      owner,
    ]),
    db.read<ReplyRow>([
      `SELECT r.* FROM replies r JOIN posts p ON p.id=r.post
      WHERE p.owner=? OR r.owner=? ORDER BY r.created DESC`,
      owner,
      owner,
    ]),
  ]);
  return posts.map((p) => {
    const mine = p.owner === owner;
    const visible = replies
      .filter((r) => r.post === p.id)
      .map((r) => ({
        ...JSON.parse(r.body),
        id: r.id,
        contact: r.contact,
        created: r.created,
      }));
    const selected = visible.some((r) => r.id === p.accepted);
    return {
      ...JSON.parse(p.body),
      id: p.id,
      kind: p.kind,
      created: p.created,
      closed: p.closed,
      mine,
      replies: visible,
      accepted: p.accepted,
      contact: mine || selected ? p.contact : undefined,
    };
  });
}

export async function exchange(req: Request, db: Database, signedInOwner?: string) {
  const token = req.headers.get('X-Workspace-Key') || '';
  if (!/^[0-9a-f-]{36}$/.test(token)) return json({ error: 'Missing workspace key.' }, 401);
  const digest = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(signedInOwner ? 'signed-in:' + signedInOwner : token),
  );
  const owner = Array.from(new Uint8Array(digest), (n) => n.toString(16).padStart(2, '0')).join('');
  if (req.method === 'GET') return json(await feed(db, owner));
  if (req.method !== 'POST') return json({ error: 'Unsupported method.' }, 405);
  const text = await req.text();
  if (text.length > 50000) return json({ error: 'Please import fewer rows.' }, 413);
  const parsed = actions.safeParse(
    await Promise.resolve()
      .then(() => JSON.parse(text))
      .catch(() => null),
  );
  if (!parsed.success) {
    const field = parsed.error.issues[0]?.path.at(-1);
    return json(
      {
        error:
          field === 'contact'
            ? 'Use a valid email or phone number.'
            : 'Check the ' + String(field || 'form') + ' and try again.',
      },
      400,
    );
  }
  const a = parsed.data;
  const now = Date.now();
  let changes: number;
  if (a.action === 'publish') {
    changes = await db.write(
      a.items.map((part) => [
        'INSERT INTO posts (id,owner,kind,body,contact,created) VALUES (?,?,?,?,?,?)',
        crypto.randomUUID(),
        owner,
        a.kind,
        JSON.stringify({ ...part, company: a.company, area: a.area }),
        a.contact,
        now,
      ]),
    );
  } else if (a.action === 'reply') {
    changes = await db.write([
      [
        `INSERT INTO replies (id,post,owner,body,contact,created)
       SELECT ?,id,?,?,?,? FROM posts WHERE id=? AND owner!=? AND closed IS NULL AND accepted IS NULL
       AND NOT EXISTS(SELECT 1 FROM replies WHERE post=? AND owner=?)`,
        crypto.randomUUID(),
        owner,
        JSON.stringify({ name: a.name, message: a.message }),
        a.contact,
        now,
        a.post,
        owner,
        a.post,
        owner,
      ],
    ]);
  } else if (a.action === 'accept') {
    changes = await db.write([
      [
        `UPDATE posts SET accepted=? WHERE id=? AND owner=? AND closed IS NULL AND accepted IS NULL
       AND EXISTS(SELECT 1 FROM replies WHERE post=? AND id=?)`,
        a.reply,
        a.post,
        owner,
        a.post,
        a.reply,
      ],
    ]);
  } else {
    changes = await db.write([
      ['UPDATE posts SET closed=? WHERE id=? AND owner=? AND closed IS NULL', now, a.post, owner],
    ]);
  }
  if (!changes)
    return json({ error: 'This action is no longer available. Refresh your activity.' }, 409);
  return json({ ok: true });
}
