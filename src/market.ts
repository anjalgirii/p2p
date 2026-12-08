export type Asset = 'BTC' | 'USDT';
export type Offer = { id: string; name: string; initials: string; color: string; trades: number; rating: number; method: string; asset: Asset; currency: string; price: number; min: number; max: number; side: string; own?: boolean; paused?: boolean; terms?: string; capacity?: number; version?: number; merchantId?: string };
export type Message = { text: string; time: number; own?: boolean };
export type Trade = { id: string; offer: Offer; amount: number; units: number; status: string; created: number; messages: Message[]; feedback?: string; simulated?: boolean };
export type Entry = { id: string; asset: Asset; units: number; label: string; time: number };
export type Store = { role?: 'guest'|'buyer'|'seller'|'admin'; email?:string; offers: Offer[]; trades: Trade[]; entries: Entry[]; name: string };
const merchants = [
  ['AtlasTrading', 'AT', '#e4ebfd', 2841, 99, 'Bank transfer', 67432, 50, 10000],
  ['coincompass', 'CC', '#f9e9d7', 1536, 100, 'Wise', 67510, 100, 5000],
  ['SatoshiStreet', 'SS', '#e9e4f8', 6892, 98, 'Revolut', 67688, 25, 2500],
  ['Greenlight', 'GL', '#e2efe8', 924, 100, 'Bank transfer', 67742, 100, 15000],
  ['Nova Exchange', 'NE', '#f6e3e8', 3210, 99, 'PayPal', 68120, 50, 1500],
  ['bitbybit', 'BB', '#e4edf1', 487, 99, 'Wise', 67805, 20, 3000],
] as const;
export const seedOffers: Offer[] = merchants.flatMap((m, i) => (['BTC', 'USDT'] as Asset[]).flatMap(asset => ['Buy', 'Sell'].map(side => ({
  id: `${i}-${asset}-${side}`, name: m[0], initials: m[1], color: m[2], trades: m[3], rating: m[4], method: m[5],
  asset, side, currency: 'USD', price: asset === 'BTC' ? m[6] - (side === 'Sell' ? 300 : 0) : 1.003 + i * .002,
  min: m[7], max: m[8],
}))));

export const conversions = { USD: 1, EUR: .92, GBP: .79 } as const;
export type Currency = keyof typeof conversions;
export const precision = (asset: Asset) => asset === 'BTC' ? 1e8 : 1e6;
export const unitsFor = (amount: number, price: number, asset: Asset) => Math.floor(amount / price * precision(asset)) / precision(asset);
export const tradeWindow = 30 * 60 * 1000;
export const isFinished = (status: string) => ['Completed', 'Canceled', 'Expired'].includes(status);
export const initialBalance = (asset: Asset) => asset === 'BTC' ? .08425 : 2450;
