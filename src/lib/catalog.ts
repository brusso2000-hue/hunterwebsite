import raw from '../data/products.json';

export type SystemId = 'micro-metallizer' | 'carbitron' | 'micro-jet';
export type ProductType = 'system' | 'kit' | 'pen' | 'heavy-duty' | 'prep' | 'equipment' | 'consumable' | 'media' | 'part';

export interface Product {
  id: string;
  sku: string;
  name: string;
  price: number;
  url: string;
  taxable: boolean;
  description: string;
  longDescription: string;
  dimensions: { weight: number; width: number; height: number; length: number };
  slug: string;
  category: string;
  image?: string;
  h1: string;
  metaTitle: string;
  metaDescription: string;
  specs: [string, string][];
  applications: string[];
  /** Input-voltage choices (e.g. ["110V", "220V"]). First entry is the default. */
  voltage?: string[];
  /** Explicit product type; overrides the id/category rules in typeOf(). */
  kind?: ProductType;
  /** Optional extra content sections for pages that target a competitive search. */
  sections?: ProductSection[];
  /** Optional FAQ, rendered on the page and as FAQPage schema. */
  faq?: { q: string; a: string }[];
  /**
   * Set while stock is still on its way. The product gets a page, a price and a
   * "Notify me" button, but no add-to-cart button, and it is left out of the
   * Snipcart crawler and the Merchant Center feed so it cannot be ordered.
   * The text is the status line shown to visitors, e.g. "Arriving early 2027".
   * Delete the field to put the product on sale.
   */
  comingSoon?: string;
  /**
   * Page only. The product keeps its own page (and its place in the sitemap) but is
   * left out of the store grid, the system parts tables, the catalog tree and the
   * "related products" on other product pages. Delete the field to list it.
   */
  unlisted?: boolean;
  /**
   * On sale, but first stock has not landed yet. The page shows "Ships starting <date>"
   * in place of the same-day shipping claim, and the product stays out of the Merchant
   * Center feed. Delete the field once stock is on the shelf.
   */
  shipsFrom?: string;
}

export interface ProductSection {
  heading: string;
  paragraphs?: string[];
  /** rowLinks maps a first-column cell label to a URL. */
  table?: { head: string[]; rows: string[][]; links?: Record<string, string> };
  /** [label, href] pairs shown as a link list under the section. */
  links?: [string, string][];
}

export const products = raw as Product[];

/** Everything shown in the store and in system listings (see Product.unlisted). */
export const listedProducts = products.filter((p) => !p.unlisted);

/** False for products listed ahead of stock (see Product.comingSoon). */
export function isBuyable(p: Product): boolean {
  return !p.comingSoon;
}

// Snipcart validates cart prices against this URL (apex host, no redirect).
export const SNIPCART_CRAWL_URL = 'https://hunterproducts.com/products.json';

const PREP_IDS = new Set(['PL-1002', 'PL-1014']);
/** Carbitron replacement hardware (not consumables). */
const CARBITRON_EQUIPMENT_IDS = new Set(['TS3042', 'TS3045', 'TS3053']);

export function systemOf(p: Product): SystemId {
  if (p.category === 'carbitron' || p.id.startsWith('TS')) return 'carbitron';
  if (p.category === 'microjet' || p.id.startsWith('AB')) return 'micro-jet';
  return 'micro-metallizer';
}

export function typeOf(p: Product): ProductType {
  if (p.kind) return p.kind;
  if (p.category === 'carbitron' || p.category === 'microjet') return 'system';
  if (p.category === 'kits') return 'kit';
  if (PREP_IDS.has(p.id)) return 'prep';
  if (p.category === 'pen') return p.name.includes('Heavy Duty') ? 'heavy-duty' : 'pen';
  if (CARBITRON_EQUIPMENT_IDS.has(p.id)) return 'equipment';
  if (p.id.startsWith('TS')) return 'consumable';
  return 'equipment';
}

export const TYPE_LABEL: Record<ProductType, string> = {
  system: 'Complete System',
  kit: 'Plating Kit',
  pen: 'Plating Pen',
  'heavy-duty': 'Heavy-Duty Pen',
  prep: 'Surface Prep',
  equipment: 'Equipment',
  consumable: 'Consumable',
  media: 'Abrasive Media',
  part: 'Spare Part',
};

/** Metal / finish a plating pen deposits, e.g. "Gold 24K". Null for non-pens. */
export function metalOf(p: Product): string | null {
  const t = typeOf(p);
  if (t !== 'pen' && t !== 'heavy-duty') return null;
  return p.name.replace(/\s*(Heavy Duty)?\s*(Plating)?\s*Pen$/i, '').trim();
}

export function fmtPrice(price: number): string {
  return `$${price.toFixed(2)}`;
}

/** Short price for search snippets: $65, $12.50. */
export function snippetPrice(price: number): string {
  return Number.isInteger(price) ? `$${price.toLocaleString('en-US')}` : `$${price.toFixed(2)}`;
}

/** Meta title/description with the live price filled in, so snippets never show a stale price. */
export function metaFor(p: Product): { title: string; description: string } {
  const fill = (s: string) => s.replaceAll('{price}', snippetPrice(p.price));
  return { title: fill(p.metaTitle), description: fill(p.metaDescription) };
}

export function bySlug(slug: string): Product {
  const p = products.find((x) => x.slug === slug);
  if (!p) throw new Error(`Unknown product slug: ${slug}`);
  return p;
}

export function byId(id: string): Product {
  const p = products.find((x) => x.id === id);
  if (!p) throw new Error(`Unknown product id: ${id}`);
  return p;
}

/** The roll of masking tape offered as an add-on with kits and gold pens. */
export const TAPE_ADDON = byId('RS-1101');

/** Kits and gold pens: the purchases the masking tape add-on is offered with. */
export function getsTapeAddOn(p: Product): boolean {
  if (!isBuyable(TAPE_ADDON) || !isBuyable(p)) return false;
  return p.category === 'kits' || (p.category === 'pen' && p.slug.startsWith('gold-'));
}

export function productUrl(p: Product): string {
  return `/products/${p.slug}/`;
}

export function slugify(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

/** data-item-* attributes for a Snipcart add-to-cart button. */
export function snipcartAttrs(p: Product): Record<string, string> {
  const attrs: Record<string, string> = {
    'data-item-id': p.id,
    'data-item-name': p.name,
    'data-item-price': p.price.toFixed(2),
    'data-item-url': SNIPCART_CRAWL_URL,
    'data-item-taxable': 'false',
    'data-item-description': p.description.slice(0, 90),
    'data-item-image': p.image ? `https://hunterproducts.com${encodeURI(p.image)}` : '',
    'data-item-weight': String(p.dimensions.weight),
    'data-item-width': String(p.dimensions.width),
    'data-item-height': String(p.dimensions.height),
    'data-item-length': String(p.dimensions.length),
  };
  // Voltage becomes a Snipcart custom field: shown on the order and
  // editable as a dropdown in the cart. Same price for every option.
  if (p.voltage?.length) {
    attrs['data-item-custom1-name'] = 'Voltage';
    attrs['data-item-custom1-options'] = p.voltage.join('|');
    attrs['data-item-custom1-value'] = p.voltage[0];
    attrs['data-item-custom1-required'] = 'true';
  }
  return attrs;
}

// ── Systems ─────────────────────────────────────────────

export interface SystemInfo {
  id: SystemId;
  name: string;
  /** Part number of the base unit, where one exists. */
  model?: string;
  process: string;
  href: string;
  summary: string;
  flagship: string; // product id
}

export const SYSTEMS: SystemInfo[] = [
  {
    id: 'micro-metallizer',
    name: 'Micro-Metallizer',
    process: 'Selective electroplating',
    href: '/systems/micro-metallizer/',
    summary:
      'Self-contained plating pens driven by a 12V DC supply. Deposit gold, silver, nickel, rhodium, tin and more exactly where the part needs it. No tanks, no bath, no waste handling.',
    flagship: 'PL-1000K',
  },
  {
    id: 'carbitron',
    name: 'Carbitron 300',
    model: 'TS3037',
    process: 'Tungsten-carbide deposition',
    href: '/systems/carbitron-300/',
    summary:
      'Fuses hard tungsten carbide onto worn tools, dies, grippers and surgical instruments. Extends wear life, restores grip and salvages worn parts instead of replacing them.',
    flagship: 'TS3037',
  },
  {
    id: 'micro-jet',
    name: 'Micro-Jet 200',
    model: 'AB2000',
    process: 'Micro-abrasive blasting',
    href: '/systems/micro-jet-200/',
    summary:
      'Controlled micro-abrasive delivery for cleaning, etching and surface prep on fine wires, thin substrates and intricate parts where conventional blasting causes damage.',
    flagship: 'mj',
  },
];

export function systemInfo(id: SystemId): SystemInfo {
  return SYSTEMS.find((s) => s.id === id)!;
}

export function productsForSystem(id: SystemId): Product[] {
  return listedProducts.filter((p) => systemOf(p) === id);
}
