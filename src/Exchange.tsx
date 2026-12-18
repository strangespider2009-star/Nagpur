'use client';
import {
  useState,
  useRef,
  useEffect,
  useCallback,
  type FormEvent,
  type PointerEvent,
  type ReactNode,
} from 'react';
import {
  Plus,
  Search,
  MapPin,
  ChevronDown,
  Bookmark,
  SlidersHorizontal,
  X,
  Check,
  Menu,
  Clock3,
  Package,
  Warehouse,
  ArrowDownWideNarrow,
  RotateCw,
  Radio,
  CircleHelp,
  Box,
  ListFilter,
  Layers3,
} from 'lucide-react';
import {
  areas,
  categories,
  conditions,
  samples,
  match,
  suggestions,
  distance,
  picture,
  since,
  rangeLabel,
  type Area,
  type Post,
  type Category,
} from './model';
import { Publish, Detail } from './Forms';

type Page = 'find' | 'requests' | 'activity' | 'saved';
type Panel = 'location' | 'stock' | 'request' | 'filters' | 'help' | 'menu' | Post | null;
const pages = {
  find: 'Find parts',
  requests: 'Request board',
  activity: 'My activity',
  saved: 'Saved parts',
};
const defaults = { km: 'Any distance', condition: 'All conditions', live: false, quantity: 1 };
const sorts = ['Nearest first', 'Newest first', 'Most stock'];
const examples = ['6205-2RS', 'Proximity sensor', 'V-belt', 'Ball valve'];

function local<T>(key: string, fallback: T) {
  try {
    return JSON.parse(localStorage.getItem('sg.' + key) || 'null') ?? fallback;
  } catch {
    return fallback;
  }
}
function persist(key: string, value: unknown) {
  try {
    localStorage.setItem('sg.' + key, JSON.stringify(value));
  } catch {
    /* Private browser storage may be blocked. */
  }
}
let ephemeral = '';
function workspace() {
  if (!ephemeral) {
    ephemeral = local('workspace', '') || crypto.randomUUID();
    persist('workspace', ephemeral);
  }
  return ephemeral;
}
async function api(body?: object) {
  const res = await fetch('/api/exchange', {
    method: body ? 'POST' : 'GET',
    cache: 'no-store',
    headers: { 'X-Workspace-Key': workspace(), 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  const value = (await res.json().catch(() => null)) as Post[] | { error?: string } | null;
  if (!res.ok || !value)
    throw Error(
      (value && 'error' in value ? value.error : undefined) || 'Network unavailable. Please try again.',
    );
  return Array.isArray(value) ? value : [];
}
function highlight(e: PointerEvent<HTMLElement>) {
  if (e.pointerType !== 'mouse') return;
  const el = e.currentTarget;
  const b = el.getBoundingClientRect();
  el.style.setProperty('--mx', e.clientX - b.left + 'px');
  el.style.setProperty('--my', e.clientY - b.top + 'px');
  el.style.setProperty('--dx', ((e.clientX - b.left) / b.width - 0.5) * 18 + 'px');
  el.style.setProperty('--dy', ((e.clientY - b.top) / b.height - 0.5) * 12 + 'px');
}
function Modal({ title, close, children }: { title: string; close: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    document.body.style.overflow = 'hidden';
    return () => {
      dialog.close();
      document.body.style.overflow = '';
    };
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div className="sheet">
        <div className="dialog-title">
          <h2>{title}</h2>
          <button className="icon" onClick={close} aria-label="Close">
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
function Brand() {
  return (
    <span className="brand">
      <img src="/favicon.svg" width="38" height="38" alt="" />
      SpareGrid
    </span>
  );
}

export default function Exchange() {
  const [page, setPage] = useState<Page>('find');
  const [panel, setPanel] = useState<Panel>(null);
  const [template, setTemplate] = useState<Post | null>(null);
  const [area, setArea] = useState<Area>(areas[0]);
  const [saved, setSaved] = useState<string[]>([]);
  const [posts, setPosts] = useState<Post[]>([]);
  const [query, setQuery] = useState('');
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<Category | 'All categories'>('All categories');
  const [sort, setSort] = useState(sorts[0]);
  const [filters, setFilters] = useState(defaults);
  const [draft, setDraft] = useState(defaults);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState('');
  const [offline, setOffline] = useState(false);
  const [time, setTime] = useState(0);
  const [tab, setTab] = useState('All activity');
  const [limit, setLimit] = useState(8);
  const results = useRef<HTMLElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const seq = useRef(0);

  const refresh = useCallback(async () => {
    const id = ++seq.current;
    try {
      const data = await api();
      if (id === seq.current) {
        setPosts(data);
        setOffline(false);
      }
    } catch {
      if (id === seq.current) setOffline(true);
    }
    setTime(Date.now());
  }, []);
  useEffect(() => {
    const where = local('area', areas[0]);
    if (areas.includes(where)) setArea(where);
    setSaved(local('saved', []));
    const navigate = () => {
      const key = location.hash.slice(1);
      setPage(Object.hasOwn(pages, key) ? (key as Page) : 'find');
      setPanel(null);
      setQuery('');
      setSearch('');
      setLimit(8);
      setFilters(defaults);
      setCategory('All categories');
      setTab('All activity');
      window.scrollTo({ top: 0, behavior: 'instant' });
    };
    navigate();
    refresh();
    const tick = window.setInterval(() => {
      if (!document.hidden) refresh();
    }, 20000);
    window.addEventListener('hashchange', navigate);
    window.addEventListener('focus', refresh);
    return () => {
      clearInterval(tick);
      window.removeEventListener('hashchange', navigate);
      window.removeEventListener('focus', refresh);
    };
  }, [refresh]);
  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(''), 3200);
    return () => clearTimeout(id);
  }, [toast]);
  function reset() {
    setQuery('');
    setSearch('');
    setCategory('All categories');
    setLimit(8);
    setFilters(defaults);
    setSort(sorts[0]);
    setTab('All activity');
  }
  function requestPart(part: Post | null = null) {
    setTemplate(part);
    setPanel('request');
  }
  function go(dest: Page) {
    setPanel(null);
    reset();
    if (page === dest) window.scrollTo(0, 0);
    location.hash = dest;
  }
  async function act(body: object, message: string) {
    if (busy) return;
    setBusy(true);
    try {
      await api(body);
      await refresh();
      setPanel(null);
      setToast(message);
      go('activity');
    } finally {
      setBusy(false);
    }
  }
  function bookmark(id: string) {
    const next = saved.includes(id) ? saved.filter((v) => v !== id) : [...saved, id];
    setSaved(next);
    persist('saved', next);
    if (!panel) setToast(next.includes(id) ? 'Part saved' : 'Removed from saved parts');
  }
  function find(value: string) {
    setLimit(8);
    setQuery(value.trim());
    setSearch(value.trim());
    requestAnimationFrame(() => results.current?.scrollIntoView({ block: 'start' }));
  }
  const findPage = page === 'find';
  const board = page === 'requests';
  const activity = page === 'activity';
  const data = [...posts, ...samples];
  const selected =
    panel && typeof panel === 'object' ? (data.find((p) => p.id === panel.id) ?? panel) : null;
  const filtersOn = Object.keys(defaults).filter(
    (k) => filters[k as keyof typeof defaults] !== defaults[k as keyof typeof defaults],
  ).length;
  const nearby = (p: Post) => distance(area, p);
  const list = data
    .filter((p) => {
      if (activity)
        return (
          (p.mine || p.replies.length > 0) &&
          (tab === 'All activity' ||
            (tab === 'My listings' && p.mine && p.kind === 'stock') ||
            (tab === 'My requests' && p.mine && p.kind === 'request') ||
            (tab === 'Sent replies' && !p.mine))
        );
      if (page === 'saved') return saved.includes(p.id);
      if (p.closed || p.accepted || p.kind !== (board ? 'request' : 'stock')) return false;
      if (!match(p, search) || (category !== 'All categories' && p.category !== category)) return false;
      if (filters.live && p.demo) return false;
      if (filters.km !== defaults.km && nearby(p) > parseInt(filters.km)) return false;
      return (
        p.quantity >= filters.quantity &&
        (board || filters.condition === defaults.condition || filters.condition === p.condition)
      );
    })
    .sort((a, b) =>
      activity
        ? b.created - a.created
        : sort === sorts[1]
          ? b.created - a.created
          : sort === sorts[2]
            ? b.quantity - a.quantity
            : nearby(a) - nearby(b),
    );
  function searchBox() {
    return (
      <form
        className="search"
        role="search"
        onSubmit={(e: FormEvent) => {
          e.preventDefault();
          find(query);
        }}
      >
        <Search size={23} />
        <input
          ref={input}
          aria-label={board ? 'Search requests' : 'Search parts'}
          placeholder={
            board ? 'Search requests by part or company' : 'Search by part name, number or specs'
          }
          value={query}
          maxLength={100}
          onChange={(e) => setQuery(e.target.value)}
        />
        {query && (
          <button
            type="button"
            aria-label="Clear search"
            className="clear"
            onClick={() => {
              setSearch('');
              setQuery('');
              input.current?.focus();
            }}
          >
            <X size={17} />
          </button>
        )}
        <button type="submit" className="btn primary" onPointerMove={highlight}>
          Search
        </button>
      </form>
    );
  }
  function nav() {
    return (['find', 'requests', 'activity'] as Page[]).map((k) => (
      <a
        key={k}
        href={'#' + k}
        className={page === k ? 'active' : ''}
        aria-current={page === k ? 'page' : undefined}
        onClick={(e) => {
          e.preventDefault();
          go(k);
        }}
      >
        {pages[k]}
      </a>
    ));
  }
  function saveButton(post: Post) {
    const on = saved.includes(post.id);
    return (
      <button
        className={'bookmark icon' + (on ? ' chosen' : '')}
        aria-label={(on ? 'Unsave ' : 'Save ') + post.name}
        aria-pressed={on}
        onClick={() => bookmark(post.id)}
      >
        <Bookmark size={18} fill={on ? 'currentColor' : 'none'} />
      </button>
    );
  }
  function card(p: Post) {
    const request = p.kind === 'request';
    const status = p.closed
      ? 'Closed'
      : p.accepted
        ? p.mine || p.contact
          ? 'Matched'
          : 'Filled'
        : request
          ? p.urgency
          : 'In stock';
    const image = picture(p.category);
    const candidates = activity ? suggestions(p, posts).length : 0;
    return (
      <article className={'part' + (request ? ' request' : '')} key={p.id} onPointerMove={highlight}>
        <button
          className="open"
          onClick={() => setPanel(p)}
          aria-label={'View ' + p.name + ' ' + p.code}
        />
        <div className="photo">
          <div className={'badge' + (request ? ' urgent' : '') + (p.closed ? ' quiet' : '')}>
            {request ? <Clock3 size={13} /> : <i />}
            {status}
          </div>
          {image ? <img src={image} alt="" loading="lazy" /> : <Package size={64} strokeWidth={1} />}
          {saveButton(p)}
        </div>
        <div className="card-body">
          <div className="meta">
            <span>{p.code || p.category}</span>
            <span>
              {p.quantity} {p.quantity === 1 ? 'unit' : 'units'}
            </span>
          </div>
          <h3>{p.name}</h3>
          <p>
            <Warehouse />
            {p.company}
          </p>
          <p>
            <MapPin />
            {p.area}
            <span className="dotsep">·</span>
            {rangeLabel(nearby(p))}
          </p>
          {candidates > 0 && (
            <div className="match-note">
              {candidates} possible stock {candidates === 1 ? 'match' : 'matches'}
            </div>
          )}
          <div className="card-foot">
            <span>{p.demo ? 'Sample listing' : since(p.created, time)}</span>
            <span>
              {activity
                ? p.mine
                  ? p.replies.length + ' replies'
                  : 'Reply sent'
                : request
                  ? 'Requested'
                  : p.condition}
            </span>
          </div>
        </div>
      </article>
    );
  }
  return (
    <>
      <header>
        <div className="wrap header-row">
          <button className="mobile-nav icon" aria-label="Menu" onClick={() => setPanel('menu')}>
            <Menu />
          </button>
          <button aria-label="SpareGrid home" onClick={() => go('find')}>
            <Brand />
          </button>
          <nav>{nav()}</nav>
          <div className="tools">
            <button className="location" onClick={() => setPanel('location')}>
              <MapPin size={18} />
              {area === areas[0] ? 'Nagpur, MH' : area}
              <ChevronDown size={15} />
            </button>
            <button
              className={'icon saved' + (page === 'saved' ? ' chosen' : '')}
              aria-label="Saved parts"
              onClick={() => go('saved')}
            >
              <Bookmark size={21} />
              {!!saved.length && <i />}
            </button>
            <button className="btn dark" onPointerMove={highlight} onClick={() => setPanel('stock')}>
              <Plus size={18} />
              List a part
            </button>
          </div>
        </div>
      </header>
      <main key={page}>
        {findPage ? (
          <section className="hero" onPointerMove={highlight}>
            <div className="gridpaper" />
            <div className="halo" />
            <div className="wrap hero-in">
              <div className="intro">
                <div className="eyebrow">
                  <span className="slashes">
                    <i />
                    <i />
                    <i />
                  </span>
                  Nagpur Industrial Network
                </div>
                <h1>
                  Industrial spares.
                  <br />
                  <em>Sourced locally.</em>
                </h1>
                <p>
                  Find available parts from nearby factories, dealers and repair shops across Nagpur.
                </p>
                {searchBox()}
                <div className="popular">
                  <span>Popular</span>
                  {examples.map((q) => (
                    <button
                      key={q}
                      onClick={() => {
                        reset();
                        find(q);
                      }}
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
              <div className="diagram">
                <div className="drawing">
                  <img
                    className="assembly"
                    fetchPriority="high"
                    src="/bearing.webp"
                    alt="Exploded view of a steel ball bearing with an orange seal"
                  />
                  <button
                    className="callout one"
                    onClick={() => {
                      reset();
                      find('6205-2RS');
                    }}
                    aria-label="Search for bearing 6205-2RS"
                  >
                    <span>6205-2RS</span>
                    <b />
                    <i />
                  </button>
                  <button
                    className="callout two"
                    onClick={() => {
                      reset();
                      find('Bearings');
                    }}
                    aria-label="Browse ball bearings"
                  >
                    <span>Ball bearing</span>
                    <b />
                    <i />
                  </button>
                </div>
              </div>
            </div>
          </section>
        ) : (
          <section className="page-title">
            <div className="wrap">
              <div className="eyebrow">
                <span className="slashes">
                  <i />
                  <i />
                  <i />
                </span>
                Nagpur Industrial Network
              </div>
              <div className="row">
                <h1>{pages[page]}</h1>
                {board ? (
                  <button className="btn primary" onClick={() => requestPart()}>
                    <Plus />
                    Post request
                  </button>
                ) : activity ? (
                  <button
                    className="btn outline"
                    onClick={() => {
                      refresh();
                      setToast('Checking for new replies');
                    }}
                  >
                    <RotateCw />
                    Refresh
                  </button>
                ) : null}
              </div>
              <p>
                {board
                  ? 'See what local teams need and offer parts you have in stock.'
                  : activity
                    ? 'Manage posts, replies and pickups from this browser.'
                    : 'Your shortlist of parts and requests, saved on this device.'}
              </p>
              {board && searchBox()}
              {activity && (
                <div className="tabs">
                  {['All activity', 'My listings', 'My requests', 'Sent replies'].map((t) => (
                    <button
                      className={t === tab ? 'active' : ''}
                      key={t}
                      onClick={() => {
                        setTab(t);
                        setLimit(8);
                      }}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </section>
        )}
        <section className="wrap inventory" ref={results}>
          {offline && (
            <div className="offline">
              Cannot reach the exchange. Only cached and sample listings are shown.{' '}
              <button onClick={refresh}>Retry</button>
            </div>
          )}
          <div className="toolbar">
            <div className="section-title">
              <h2 aria-live="polite">
                {search
                  ? 'Results for “' + search + '”'
                  : findPage
                    ? 'Nearby inventory'
                    : board
                      ? 'Open requests'
                      : activity
                        ? tab
                        : 'Your shortlist'}
              </h2>
              <span className="number">{list.length}</span>
            </div>
            {(findPage || board) && (
              <div className="controls">
                <label className="select">
                  <Layers3 size={17} />
                  <span>{category}</span>
                  <ChevronDown size={15} />
                  <select
                    aria-label="Category"
                    value={category}
                    onChange={(e) => {
                      setCategory(e.target.value as typeof category);
                      setLimit(8);
                    }}
                  >
                    {['All categories', ...categories].map((n) => (
                      <option key={n}>{n}</option>
                    ))}
                  </select>
                </label>
                <label className="select sort">
                  <ArrowDownWideNarrow size={18} />
                  <span>{sort}</span>
                  <ChevronDown size={15} />
                  <select aria-label="Sort parts" value={sort} onChange={(e) => setSort(e.target.value)}>
                    {sorts.map((n) => (
                      <option key={n}>{n}</option>
                    ))}
                  </select>
                </label>
                <button
                  className={'btn outline filter' + (filtersOn ? ' applied' : '')}
                  onClick={() => {
                    setDraft(filters);
                    setPanel('filters');
                  }}
                  aria-label="Filters"
                >
                  <SlidersHorizontal size={17} />
                  <span>Filters</span>
                  {filtersOn || ''}
                </button>
              </div>
            )}
          </div>
          {(search || filtersOn > 0 || category !== 'All categories') && (
            <button className="reset" onClick={reset}>
              <X size={16} />
              Clear search & filters
            </button>
          )}
          {list.length ? (
            <div
              className="cards"
              key={[category, sort, search, tab, JSON.stringify(filters)].join('/')}
            >
              {list.slice(0, limit).map(card)}
            </div>
          ) : (
            <div className="empty">
              <Box size={36} />
              <h3>
                {activity
                  ? 'No activity here yet'
                  : page === 'saved'
                    ? 'Your shortlist is empty'
                    : 'No matches nearby'}
              </h3>
              <p>
                {activity
                  ? 'Your listings, requests and replies will appear here.'
                  : page === 'saved'
                    ? 'Use the bookmark on a listing to save it here.'
                    : 'Try a shorter part number, change filters or ask the network.'}
              </p>
              {findPage || board ? (
                <div className="actions">
                  <button className="btn outline" onClick={reset}>
                    Clear filters
                  </button>
                  <button className="btn dark" onClick={() => requestPart()}>
                    Post a request
                  </button>
                </div>
              ) : (
                <button className="btn dark" onClick={() => go('find')}>
                  Find parts
                </button>
              )}
            </div>
          )}
          {list.length > limit && (
            <button className="btn outline more" onClick={() => setLimit(limit + 8)}>
              Show more <ChevronDown size={17} />
            </button>
          )}
          {findPage && !!list.length && (
            <div className="request-call">
              <Radio size={34} />
              <div>
                <h3>Can’t find the right part?</h3>
                <p>Post your requirements for local suppliers to answer.</p>
              </div>
              <button className="btn dark" onClick={() => requestPart()}>
                <Plus />
                Post a request
              </button>
            </div>
          )}
        </section>
      </main>
      <footer>
        <div className="wrap row">
          <Brand />
          <span>Sample listings are illustrative. Distances are area estimates.</span>
          <button onClick={() => setPanel('help')}>
            <CircleHelp size={17} />
            How it works
          </button>
        </div>
      </footer>
      {panel && (
        <Modal
          key={selected?.id || String(panel)}
          title={
            selected
              ? selected.kind === 'stock'
                ? 'Part details'
                : 'Request details'
              : panel === 'menu'
                ? 'Menu'
                : panel === 'filters'
                  ? 'Filter results'
                  : panel === 'location'
                    ? 'Search location'
                    : panel === 'help'
                      ? 'How SpareGrid works'
                      : panel === 'stock'
                        ? 'List a part'
                        : 'Post a request'
          }
          close={() => setPanel(null)}
        >
          {selected ? (
            <Detail
              p={selected}
              matches={suggestions(selected, posts)}
              open={setPanel}
              area={area}
              act={act}
              busy={busy}
              save={saveButton(selected)}
              request={() => requestPart(selected)}
            />
          ) : panel === 'stock' || panel === 'request' ? (
            <Publish
              kind={panel}
              area={area}
              initial={panel === 'request' ? template?.name || query : ''}
              template={panel === 'request' ? template : null}
              act={act}
              busy={busy}
            />
          ) : panel === 'location' ? (
            <>
              <p>Choose your area in Nagpur to sort by approximate distance.</p>
              <div className="options">
                {areas.map((a) => (
                  <button
                    key={a}
                    className={area === a ? 'chosen' : ''}
                    onClick={() => {
                      setArea(a);
                      persist('area', a);
                      setPanel(null);
                      setToast('Sorting from ' + a);
                      setSort(sorts[0]);
                    }}
                  >
                    <MapPin />
                    {a}
                    {area === a && <Check />}
                  </button>
                ))}
              </div>
            </>
          ) : panel === 'menu' ? (
            <div className="options">
              {nav()}
              <button onClick={() => go('saved')}>Saved parts</button>
              <button onClick={() => setPanel('location')}>
                <MapPin />
                {area}
              </button>
              <button onClick={() => requestPart()}>
                <Plus />
                Post a request
              </button>
            </div>
          ) : panel === 'filters' ? (
            <div className="fields">
              <label>
                Distance from {area}
                <select value={draft.km} onChange={(e) => setDraft({ ...draft, km: e.target.value })}>
                  {[defaults.km, '5 km', '10 km', '15 km', '25 km'].map((k) => (
                    <option key={k}>{k}</option>
                  ))}
                </select>
              </label>
              {!board && (
                <label>
                  Condition
                  <select
                    value={draft.condition}
                    onChange={(e) => setDraft({ ...draft, condition: e.target.value })}
                  >
                    {[defaults.condition, ...conditions].map((k) => (
                      <option key={k}>{k}</option>
                    ))}
                  </select>
                </label>
              )}
              <label>
                Minimum units
                <input
                  type="number"
                  min="1"
                  max="99999"
                  value={draft.quantity || ''}
                  onChange={(e) => setDraft({ ...draft, quantity: +e.target.value })}
                />
              </label>
              <label className="inline">
                <input
                  type="checkbox"
                  checked={draft.live}
                  onChange={(e) => setDraft({ ...draft, live: e.target.checked })}
                />
                Hide sample listings
              </label>
              <div className="actions">
                <button className="btn outline" onClick={() => setDraft(defaults)}>
                  Reset
                </button>
                <button
                  className="btn dark"
                  disabled={
                    draft.quantity < 1 || draft.quantity > 99999 || !Number.isInteger(draft.quantity)
                  }
                  onClick={() => {
                    setFilters(draft);
                    setPanel(null);
                    setLimit(8);
                  }}
                >
                  Apply filters
                </button>
              </div>
            </div>
          ) : (
            <div className="help">
              <h3>
                <ListFilter />
                Find the right specification
              </h3>
              <p>
                Choose an area and search by name, model or dimensions. Photos are category
                illustrations. Confirm condition and fit with the supplier before collection.
              </p>
              <h3>
                <Radio />
                Post or respond
              </h3>
              <p>
                List surplus parts, import CSV rows or request missing stock. When you reply, only the
                post owner gets your contact details. Accepting a reply shares the owner’s details with
                that person and takes the post off the board.
              </p>
              <h3>
                <Package />
                Arrange a handoff
              </h3>
              <p>
                Check My activity for replies, coordinate collection directly, then close the post. On a
                guest session, your browser stores the access key. Clearing site data prevents you from
                managing those posts.
              </p>
              <p>
                Samples illustrate the experience. They do not represent real stock or accept replies.
              </p>
            </div>
          )}
        </Modal>
      )}
      {toast && (
        <div role="status" className="toast">
          <Check size={17} />
          {toast}
        </div>
      )}
    </>
  );
}
