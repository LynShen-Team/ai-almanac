export type Currency = 'USD' | 'CNY' | 'EUR';

export interface PriceRow {
  tier: string;
  region: string | null;
  currency: Currency;
  input: number | null;
  output: number | null;
  cache_write: number | null;
  cache_write_long: number | null;
  cache_read: number | null;
  cache_storage_per_hour: number | null;
  cache_write_ttl: string | null;
  cache_write_long_ttl: string | null;
  when: Record<string, unknown> | null;
  note: string | null;
  source: string;
  from: string | null;
  until: string | null;
  original_currency?: Currency;
}

export interface Model {
  key: string;
  provider: string;
  id: string;
  name: string;
  family: string | null;
  aliases: string[];
  status: 'active' | 'preview' | 'legacy' | 'deprecated' | string;
  context_window: number | null;
  max_output: number | null;
  release_date: string | null;
  knowledge: string | null;
  modalities: { input: string[]; output: string[] } | null;
  open_weights: boolean | null;
  capabilities: Record<'tools' | 'vision' | 'reasoning' | 'prompt_caching' | 'structured_output', boolean | null> | null;
  prices: PriceRow[];
  upcoming: PriceRow[];
  sources: { pricing: string; specs: string | null };
  verified: string;
  unverified: string[];
  notes: string | null;
}

export interface Provider {
  id: string;
  name: string;
  name_zh: string | null;
  kind: string;
  region: string;
  website: string;
  pricing_pages: string[];
  model_count: number;
}

export interface Plan {
  key: string;
  vendor: string;
  vendor_name: string;
  product: string;
  product_name: string;
  plan: string;
  plan_name: string;
  audience: string;
  free: boolean;
  monthly_usd_equiv: number | null;
  prices: { region: string; currency: string; monthly: number | null; annual: number | null; per_seat: boolean; source: string; verified: string; [k: string]: unknown }[];
  [k: string]: unknown;
}

export interface Meta {
  version: string;
  data_hash: string;
  generated_at: string;
  unit: string;
  fx: { date: string; source: string; source_url: string; per_usd: Record<Currency, number> };
  license: string;
  homepage: string;
  source: string;
}

export interface Cost {
  total: number;
  input: number;
  output: number;
  cacheRead: number;
  cacheWrite: number;
  currency: Currency;
}

export const meta: Meta;
export const providers: Provider[];
export const vendors: { id: string; name: string; [k: string]: unknown }[];
export function models(filter?: { provider?: string; capability?: string; all?: boolean }): Model[];
export function model(name: string): Model | undefined;
export function convert(amount: number, from: Currency, to: Currency): number;
export function price(name: string | Model, opts?: { tier?: string; region?: string | null; currency?: Currency }): PriceRow | undefined;
export function cost(
  name: string | Model,
  tokens: { input?: number; output?: number; cacheRead?: number; cacheWrite?: number },
  opts?: { tier?: string; region?: string | null; currency?: Currency },
): Cost | undefined;
export function cheapest(opts?: { by?: 'blended' | 'input' | 'output'; currency?: Currency; provider?: string; capability?: string; limit?: number }): { key: string; name: string; value: number; currency: Currency }[];
export function plans(filter?: { vendor?: string; product?: string; audience?: string }): Plan[];
export function plan(key: string): Plan | undefined;
