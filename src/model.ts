export const areas = [
  'Hingna MIDC',
  'Butibori MIDC',
  'MIHAN',
  'Wadi',
  'Kalamna',
  'Nagpur Central',
] as const;
export const categories = [
  'Bearings',
  'Sensors',
  'Belts',
  'Valves',
  'Electrical',
  'Chains',
  'Motors',
  'Pneumatics',
  'Gears',
  'Other',
] as const;
export const conditions = ['New', 'Unused surplus', 'Used', 'Refurbished', 'Unspecified'] as const;
export const urgencies = ['Within 1 hour', 'Within 4 hours', 'Today', 'This week'] as const;
export type Area = (typeof areas)[number];
export type Category = (typeof categories)[number];
export type Item = {
  name: string;
  code: string;
  category: Category;
  quantity: number;
  details: string;
  condition: (typeof conditions)[number];
  urgency: (typeof urgencies)[number];
};
export type Reply = { id: string; name: string; message: string; contact: string; created: number };
export type Post = Item & {
  id: string;
  kind: 'stock' | 'request';
  company: string;
  area: Area;
  created: number;
  accepted?: string | null;
  contact?: string;
  mine?: boolean;
  closed?: number | null;
  replies: Reply[];
  demo?: boolean;
  km?: number;
};

// Approximate distances between industrial areas, only for sorting and shortlisting.
const routes = [
  [0, 20, 12, 6, 19, 10],
  [20, 0, 15, 26, 35, 27],
  [12, 15, 0, 18, 24, 14],
  [6, 26, 18, 0, 17, 9],
  [19, 35, 24, 17, 0, 8],
  [10, 27, 14, 9, 8, 0],
];
export function distance(origin: Area, post: Post) {
  const d = routes[areas.indexOf(origin)][areas.indexOf(post.area)];
  return +(d + (post.km ?? 0)).toFixed(1);
}
export function rangeLabel(km: number) {
  return km === 0 ? 'Same area' : '~' + km + ' km';
}
export function since(time: number, now: number) {
  const m = Math.max(0, Math.floor((now - time) / 60000));
  if (m < 1) return 'Just now';
  if (m < 60) return m + ' min ago';
  return m < 1440 ? Math.floor(m / 60) + ' hr ago' : Math.floor(m / 1440) + ' d ago';
}
export function picture(category: Category) {
  return category === 'Other' ? '' : '/parts/' + categories.indexOf(category) + '.webp';
}
function words(value: string) {
  return value
    .toLowerCase()
    .replace(/[×]/g, 'x')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}
function compact(value: string) {
  return words(value).replaceAll(' ', '');
}

export function match(post: Post, query: string) {
  const text = [post.name, post.code, post.category, post.company, post.area, post.details].join(' ');
  const q = words(query);
  if (!q) return !query.trim() || text.toLowerCase().includes(query.trim().toLowerCase());
  const key = compact(q);
  if (compact(post.code).includes(key) || compact(text).includes(key)) return true;
  const terms = words(text).split(' ');
  return q
    .split(' ')
    .every((t) =>
      terms.some(
        (w) => w.includes(t) || (t.length > 4 && t.endsWith('s') && w.includes(t.slice(0, -1))),
      ),
    );
}
export function inferCategory(name: string): Category {
  const matchers = [
    /bearing|^6\d{3}/i,
    /sensor|proximity/i,
    /belt/i,
    /valve/i,
    /contactor|relay|electrical/i,
    /chain/i,
    /motor/i,
    /cylinder|pneumatic/i,
    /gear/i,
  ];
  return categories[matchers.findIndex((re) => re.test(name))] || 'Other';
}
type Seed = [string, string, Category, number, string, number, number, string];
const stock: Seed[] = [
  [
    'Deep Groove Ball Bearing',
    '6205-2RS',
    'Bearings',
    12,
    'Vardhan Engineering',
    0,
    1.2,
    '25 × 52 × 15 mm · Double rubber seal',
  ],
  [
    'Inductive Proximity Sensor',
    'LJ18A3-8-Z/BX',
    'Sensors',
    6,
    'Orbit Automation',
    0,
    2.4,
    'M18 · NPN · 8 mm sensing range · 6–36 V DC',
  ],
  [
    'Cogged V-Belt',
    'AX-42',
    'Belts',
    8,
    'Central Drives',
    0,
    3.1,
    'AX profile · 42-inch nominal length',
  ],
  [
    'Brass Ball Valve',
    'BV-25',
    'Valves',
    4,
    'Pioneer Fluid Systems',
    0,
    4.8,
    '1 inch · BSP threaded · Full bore',
  ],
  [
    'Magnetic Contactor',
    'LC1D09',
    'Electrical',
    3,
    'Axis Controls',
    3,
    1.2,
    '3 pole · 9 A · 220 V AC coil',
  ],
  [
    'Roller Chain',
    '08B-1',
    'Chains',
    5,
    'Central Drives',
    3,
    2.7,
    '12.7 mm pitch · Single strand · 1 m length',
  ],
  [
    'Induction Motor',
    'IM-90L',
    'Motors',
    2,
    'Nagpur Motor Works',
    5,
    0.5,
    '2.2 kW · 3 phase · 4 pole · Foot mount',
  ],
  [
    'Pneumatic Cylinder',
    'SC 40×100',
    'Pneumatics',
    3,
    'Pioneer Fluid Systems',
    2,
    1.4,
    '40 mm bore · 100 mm stroke · Double acting',
  ],
  [
    'Steel Spur Gear',
    'M2-Z30',
    'Gears',
    10,
    'Precision Toolroom',
    2,
    2.3,
    'Module 2 · 30 teeth · 20 mm bore',
  ],
  [
    'Radial Ball Bearing',
    '6204-ZZ',
    'Bearings',
    15,
    'Apex Industrial Stores',
    4,
    0.8,
    '20 × 47 × 14 mm · Double metal shield',
  ],
  [
    'Timing Belt',
    'HTD 5M-500',
    'Belts',
    7,
    'Evergreen Machinery',
    1,
    1.2,
    '5 mm pitch · 500 mm length · 15 mm width',
  ],
  [
    'Proximity Switch',
    'PR12-4DN',
    'Sensors',
    5,
    'Scale Automation',
    1,
    3.2,
    'M12 · NPN · 4 mm sensing range',
  ],
];
const requests: Seed[] = [
  [
    'Deep Groove Bearing',
    '6306-2RS',
    'Bearings',
    2,
    'Vidarbha Press Works',
    0,
    2.1,
    'Rubber seals required. Can collect directly from your store.',
  ],
  [
    'Solenoid Valve',
    '4V210-08',
    'Valves',
    1,
    'Indus Packaging',
    2,
    0.9,
    '24 V DC coil. Please confirm port and coil details.',
  ],
  [
    'Motor Contactor',
    'LC1D18',
    'Electrical',
    3,
    'Metro Fabrication',
    1,
    2.6,
    '18 A rating. Delivery to the maintenance desk preferred.',
  ],
];
export const samples: Post[] = [...stock, ...requests].map(
  ([name, code, category, quantity, company, area, km, details], i) => ({
    id: 'sample-' + i,
    demo: true,
    name,
    code,
    category,
    quantity,
    company,
    area: areas[area],
    km,
    details,
    kind: i < stock.length ? 'stock' : 'request',
    created: 0,
    replies: [],
    condition: i % 3 === 1 ? 'Unused surplus' : 'New',
    urgency: urgencies[i % 4],
  }),
);

// Accept quoted CSV, tabs pasted from spreadsheets, and a single part per line.
export function parseStock(input: string): Item[] {
  const lines = input
    .trim()
    .split(/\r?\n/)
    .filter((line) => line.trim());
  if (!lines.length) throw Error('Enter at least one part.');
  const delimiter = lines[0].includes('\t') ? '\t' : ',';
  const rows = lines.map((line, n) => {
    const fields = [''];
    let quoting = false;
    for (let i = 0; i < line.length; i++) {
      const char = line[i];
      if (char === '"' && quoting && line[i + 1] === '"') {
        fields[fields.length - 1] += '"';
        i++;
      } else if (char === '"') quoting = !quoting;
      else if (char === delimiter && !quoting) fields.push('');
      else fields[fields.length - 1] += char;
    }
    if (quoting) throw Error('Check the quotes on line ' + (n + 1) + '.');
    return fields.map((f) => f.trim());
  });
  const headings = rows[0].map(compact);
  const hasLabels = headings.some((h) =>
    ['name', 'partname', 'item', 'part', 'description', 'itemname'].includes(h),
  );
  const column = (names: string[], index: number) =>
    hasLabels ? headings.findIndex((h) => names.includes(h)) : index;
  const nameAt = column(['name', 'partname', 'item', 'part', 'description', 'itemname'], 0);
  const codeAt = column(['code', 'partcode', 'sku', 'partno', 'partnumber', 'model'], 1);
  const qtyAt = column(['qty', 'quantity', 'stock', 'units', 'count'], 2);
  const specAt = column(['specs', 'details', 'specification', 'specifications'], 3);
  if (hasLabels) rows.shift();
  if (!rows.length || rows.length > 25) throw Error('Import between 1 and 25 parts at a time.');
  return rows.map((row, i) => {
    const name = row[nameAt] || row[codeAt] || '';
    const code = row[codeAt] || '';
    const quantity = Number(row[qtyAt] || 1);
    const details = row[specAt] || '';
    if (
      name.length < 2 ||
      name.length > 90 ||
      code.length > 64 ||
      details.length > 500 ||
      !Number.isInteger(quantity) ||
      quantity < 1 ||
      quantity > 99999
    )
      throw Error('Check the name, code and quantity on line ' + (i + (hasLabels ? 2 : 1)) + '.');
    return {
      name,
      code,
      quantity,
      details,
      category: inferCategory(name),
      condition: 'Unspecified',
      urgency: 'Today',
    };
  });
}

// Prefer part numbers. Only fall back to a name match if one side lacks a code.
// Never suggest a sample or a listing owned by the requester as a real source.
export function suggestions(request: Post, feed: Post[]) {
  if (!request.mine || request.kind !== 'request' || request.accepted || request.closed) return [];
  const required = compact(request.code);
  return feed
    .filter((stock) => {
      if (
        stock.kind !== 'stock' ||
        stock.demo ||
        stock.mine ||
        stock.closed ||
        stock.accepted ||
        stock.quantity < request.quantity
      )
        return false;
      const listed = compact(stock.code);
      if (listed && required) return listed === required;
      if (listed && compact(request.name) === listed) return true;
      if (required && compact(stock.name) === required) return true;
      const name = compact(request.name);
      return name.length > 3 && name === compact(stock.name);
    })
    .sort((a, b) => distance(request.area, a) - distance(request.area, b));
}
