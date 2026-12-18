import { useState, type FormEvent, type ReactNode } from 'react';
import { Check, MapPin, Package, Upload, Info, X } from 'lucide-react';
import {
  areas,
  categories,
  conditions,
  urgencies,
  parseStock,
  inferCategory,
  distance,
  picture,
  rangeLabel,
  type Post,
  type Area,
  type Item,
  type Category,
} from './model';

type Actions = { act: (body: object, message: string) => Promise<void>; busy: boolean; area: Area };
function Contact() {
  return (
    <label>
      Work email or phone
      <input name="contact" required maxLength={120} placeholder="For arranging pickup" />
    </label>
  );
}
function message(e: unknown) {
  return e instanceof Error ? e.message : 'Please try again.';
}
function values(e: FormEvent<HTMLFormElement>) {
  e.preventDefault();
  return Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
}
function options(options: readonly string[]) {
  return options.map((o) => <option key={o}>{o}</option>);
}
export function Publish({
  kind,
  area,
  initial,
  act,
  busy,
  template,
}: Actions & { template: Post | null; kind: Post['kind']; initial: string }) {
  const stock = kind === 'stock';
  const [multi, setMulti] = useState(false);
  const [csv, setCsv] = useState('');
  const [review, setReview] = useState<Item[]>([]);
  const [error, setError] = useState('');
  const [cat, setCat] = useState<Category | ''>(
    template?.category || (inferCategory(initial) === 'Other' ? '' : inferCategory(initial)),
  );
  const [name, setName] = useState(initial);
  const [manual, setManual] = useState(false);
  async function submit(e: FormEvent<HTMLFormElement>) {
    const v = values(e);
    const items = multi
      ? review
      : [
          {
            name: v.name,
            code: v.code,
            quantity: Number(v.quantity),
            details: v.details,
            category: v.category,
            condition: v.condition || 'Unspecified',
            urgency: v.urgency || 'Today',
          },
        ];
    setError('');
    try {
      await act(
        { action: 'publish', kind, items, company: v.company, area: v.area, contact: v.contact },
        stock ? (items.length === 1 ? 'Part listed' : items.length + ' parts listed') : 'Request posted',
      );
    } catch (e) {
      setError(message(e));
    }
  }
  function change(i: number, patch: Partial<Item>) {
    setReview(review.map((obj, index) => (index === i ? { ...obj, ...patch } : obj)));
  }
  return (
    <>
      {stock && (
        <div className="tabs">
          {['Single part', 'Import stock'].map((title, i) => (
            <button
              className={multi === !!i ? 'active' : ''}
              key={title}
              onClick={() => {
                setMulti(!!i);
                setError('');
              }}
            >
              {title}
            </button>
          ))}
        </div>
      )}
      <form className="fields" onSubmit={submit}>
        {multi ? (
          review.length ? (
            <>
              <div className="row">
                <strong>Review {review.length} rows</strong>
                <button type="button" className="link" onClick={() => setReview([])}>
                  Edit source
                </button>
              </div>
              <div className="review">
                {review.map((row, i) => (
                  <div key={i}>
                    <label>
                      Part name
                      <input
                        required
                        minLength={2}
                        maxLength={90}
                        value={row.name}
                        onChange={(e) => change(i, { name: e.target.value })}
                      />
                    </label>
                    <label>
                      Units
                      <input
                        required
                        type="number"
                        min={1}
                        max={99999}
                        value={row.quantity || ''}
                        onChange={(e) => change(i, { quantity: +e.target.value })}
                      />
                    </label>
                    <button
                      type="button"
                      className="icon"
                      aria-label={'Remove row ' + (i + 1)}
                      onClick={() => setReview(review.filter((_, n) => i !== n))}
                    >
                      <X size={17} />
                    </button>
                    <label>
                      Category
                      <select
                        value={row.category}
                        onChange={(e) => change(i, { category: e.target.value as Category })}
                      >
                        {options(categories)}
                      </select>
                    </label>
                    <label>
                      Part number
                      <input
                        maxLength={64}
                        value={row.code}
                        onChange={(e) => change(i, { code: e.target.value })}
                      />
                    </label>
                    {row.details && <p>{row.details}</p>}
                  </div>
                ))}
              </div>
            </>
          ) : (
            <>
              <p>
                Paste one part per line, paste spreadsheet cells, or choose a CSV. Use up to 25 rows in
                the order below. Missing quantities default to 1. Condition stays unspecified.
              </p>
              <label className="file">
                <Upload size={18} />
                Choose CSV or text file
                <input
                  type="file"
                  accept=".csv,.tsv,.txt"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    try {
                      if (f.size > 100000) throw Error('Choose a file under 100 KB.');
                      setCsv(await f.text());
                      setError('');
                    } catch (e) {
                      setError(message(e));
                    }
                  }}
                />
              </label>
              <label>
                Name, code, quantity, details
                <textarea
                  rows={5}
                  value={csv}
                  placeholder={'Ball bearing,6205-2RS,6,Sealed\nV-belt,AX-42,3\nM18 sensor'}
                  onChange={(e) => setCsv(e.target.value)}
                />
              </label>
              <button
                type="button"
                className="btn dark"
                onClick={() => {
                  try {
                    setReview(parseStock(csv));
                    setError('');
                  } catch (e) {
                    setError(message(e));
                  }
                }}
              >
                Review parts
              </button>
            </>
          )
        ) : (
          <>
            <label>
              Part name
              <input
                name="name"
                minLength={2}
                maxLength={90}
                required
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  const inferred = inferCategory(e.target.value);
                  if (!manual) setCat(inferred === 'Other' ? '' : inferred);
                }}
                placeholder="e.g. Deep groove ball bearing"
              />
            </label>
            <div className="pair">
              <label>
                Part number (optional)
                <input
                  name="code"
                  defaultValue={template?.code}
                  maxLength={64}
                  placeholder="e.g. 6205-2RS"
                />
              </label>
              <label>
                Quantity
                <input name="quantity" type="number" min={1} max={99999} defaultValue={1} required />
              </label>
            </div>
            <div className="pair">
              <label>
                Category
                <select
                  name="category"
                  required
                  value={cat}
                  onChange={(e) => {
                    setCat(e.target.value as Category);
                    setManual(true);
                  }}
                >
                  <option value="">Select category</option>
                  {options(categories)}
                </select>
              </label>
              {stock ? (
                <label>
                  Condition
                  <select name="condition" defaultValue="Unspecified">
                    {options(conditions)}
                  </select>
                </label>
              ) : (
                <label>
                  Needed by<select name="urgency">{options(urgencies)}</select>
                </label>
              )}
            </div>
            <label>
              Specifications (optional)
              <textarea
                name="details"
                defaultValue={template?.details}
                rows={2}
                maxLength={500}
                placeholder="Dimensions, voltage, brand or collection notes"
              />
            </label>
          </>
        )}
        {(!multi || review.length > 0) && (
          <>
            <div className="pair">
              <label>
                Company
                <input
                  name="company"
                  minLength={2}
                  required
                  maxLength={90}
                  placeholder="Business name"
                />
              </label>
              <label>
                Industrial area
                <select name="area" defaultValue={area}>
                  {options(areas)}
                </select>
              </label>
            </div>
            <Contact />
            <p className="hint">
              Your contact is shared only with the reply you accept. Manage this post from this browser
              in My activity.
            </p>
          </>
        )}
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        {(!multi || review.length > 0) && (
          <button className="btn primary" disabled={busy}>
            {busy
              ? 'Publishing…'
              : !stock
                ? 'Post request'
                : multi
                  ? 'List ' + review.length + ' parts'
                  : 'List part'}
          </button>
        )}
      </form>
    </>
  );
}

export function Detail({
  p,
  area,
  act,
  busy,
  save,
  request,
  matches,
  open,
}: Actions & {
  p: Post;
  matches: Post[];
  open: (p: Post) => void;
  save: ReactNode;
  request: () => void;
}) {
  const [error, setError] = useState('');
  const [respond, setRespond] = useState(false);
  const [confirm, setConfirm] = useState('');
  const stock = p.kind === 'stock';
  const chosen = p.mine ? p.replies.find((r) => r.id === p.accepted) : undefined;
  const photo = picture(p.category);
  async function submit(body: object, msg: string) {
    setError('');
    try {
      await act(body, msg);
    } catch (e) {
      setError(message(e));
    }
  }
  return (
    <div className="details">
      <div className="part-head">
        {photo ? <img src={photo} alt="" /> : <Package />}
        <div>
          <span className="code">{p.code || p.category}</span>
          <h3>{p.name}</h3>
          <p>{p.company}</p>
        </div>
        {save}
      </div>
      <p className="inline">
        <MapPin size={17} />
        {p.area} · {rangeLabel(distance(area, p))} from {area}
      </p>
      <dl>
        <div>
          <dt>{stock ? 'Stock' : 'Needed'}</dt>
          <dd>
            {p.quantity} {p.quantity === 1 ? 'unit' : 'units'}
          </dd>
        </div>
        <div>
          <dt>{stock ? 'Condition' : 'Urgency'}</dt>
          <dd>{stock ? p.condition : p.urgency}</dd>
        </div>
        <div>
          <dt>Category</dt>
          <dd>{p.category}</dd>
        </div>
      </dl>
      {p.details && <p>{p.details}</p>}
      {p.demo ? (
        <>
          <p className="notice">
            <Info size={18} />
            Sample {stock ? 'stock' : 'request'} for demonstration. No supplier is connected to this
            listing.
          </p>
          <button className="btn dark" onClick={request}>
            Request this part
          </button>
        </>
      ) : (
        <>
          <p className="hint">
            Illustrative photo. Confirm part number, fit and condition before arranging pickup.
          </p>
          {p.closed ? (
            <div className="notice">Closed · {new Date(p.closed).toLocaleDateString('en-IN')}</div>
          ) : p.accepted ? (
            <div className="notice">
              {chosen || p.contact ? (
                <div>
                  <strong>Matched · Arrange pickup</strong>
                  <br />
                  Contact {chosen?.name || p.company} at {chosen?.contact || p.contact}
                </div>
              ) : (
                'Another reply was selected.'
              )}
            </div>
          ) : null}
          {matches.length > 0 && (
            <div className="suggestions">
              <h3>Possible stock matches</h3>
              <p className="hint">
                Check specifications before arranging pickup. Close the original request once you source
                the part.
              </p>
              {matches.slice(0, 4).map((item) => (
                <button key={item.id} onClick={() => open(item)}>
                  <strong>
                    {item.code || item.name} · {item.quantity} units
                  </strong>
                  <span>
                    {item.company} · {rangeLabel(distance(p.area, item))}
                  </span>
                </button>
              ))}
            </div>
          )}
          {p.mine ? (
            <>
              <h3>Replies ({p.replies.length})</h3>
              {!p.replies.length && <p>New replies will appear here automatically.</p>}
              {p.replies.map((r) => (
                <div className="reply" key={r.id}>
                  <strong>{r.name}</strong>
                  <p>{r.message}</p>
                  <p>{r.contact}</p>
                  {!p.closed && !p.accepted && (
                    <button className="link" onClick={() => setConfirm(r.id)}>
                      Accept reply
                    </button>
                  )}
                  {p.accepted === r.id && (
                    <span className="inline">
                      <Check size={16} />
                      Accepted
                    </span>
                  )}
                </div>
              ))}
              {!p.closed &&
                (confirm ? (
                  <div className="confirm">
                    <p>
                      {confirm === 'close'
                        ? 'Close this post and remove it from search? This cannot be undone.'
                        : 'Share your contact with ' +
                          p.replies.find((r) => r.id === confirm)?.name +
                          ' and reserve this post? The post will leave search.'}
                    </p>
                    <div className="actions">
                      <button className="btn outline" onClick={() => setConfirm('')}>
                        Cancel
                      </button>
                      <button
                        disabled={busy}
                        className="btn dark"
                        onClick={() =>
                          confirm === 'close'
                            ? submit({ action: 'close', post: p.id }, 'Post closed')
                            : submit({ action: 'accept', post: p.id, reply: confirm }, 'Reply accepted')
                        }
                      >
                        Confirm
                      </button>
                    </div>
                  </div>
                ) : (
                  <button className="btn outline" onClick={() => setConfirm('close')}>
                    {p.accepted ? 'Complete handoff' : 'Close post'}
                  </button>
                ))}
            </>
          ) : p.replies.length ? (
            <div className="reply">
              <strong>Your reply</strong>
              <p>{p.replies[0].message}</p>
              {!p.accepted && !p.closed && <p>Waiting for the owner to confirm.</p>}
            </div>
          ) : (
            !p.closed &&
            !p.accepted &&
            (respond ? (
              <form
                className="fields"
                onSubmit={(e) => submit({ action: 'reply', post: p.id, ...values(e) }, 'Reply sent')}
              >
                <label>
                  Your company
                  <input name="name" minLength={2} maxLength={90} required />
                </label>
                <Contact />
                <label>
                  Message
                  <textarea
                    name="message"
                    rows={3}
                    minLength={2}
                    maxLength={500}
                    required
                    placeholder={
                      stock
                        ? 'Quantity needed and pickup time'
                        : 'Confirm quantity, part number and availability'
                    }
                  />
                </label>
                <p className="hint">
                  Your message and contact details will go to {p.company}. Check My activity in this
                  browser for confirmation.
                </p>
                <button className="btn primary" disabled={busy}>
                  Send reply
                </button>
              </form>
            ) : (
              <button className="btn primary" onClick={() => setRespond(true)}>
                {stock ? 'Request pickup' : 'Offer this part'}
              </button>
            ))
          )}
        </>
      )}
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
    </div>
  );
}
