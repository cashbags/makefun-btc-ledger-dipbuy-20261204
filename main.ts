// Troughline: dip-buy mean reversion on the BTC ledger. One round trip
// at a time across ETH, SOL, RAY, all in. Buy when a close sits 40+ bps
// under its 6-bar mean and closes up on the bar before it. Exit at
// +400 bps, on a 40 bps trail armed at +50 bps, a 120 bps hard stop, or
// after 48 bars. BigInt math in pBTC. No clock, randomness, network or
// files, so two runs answer every line identically.
import { createInterface } from "node:readline";
const MS = 900000, N = 288, WIN = 6, DIP = 40, TAKE = 400, TRAIL = 40;
const ARM = 50, STOP = 120, CAP = 48, COOL = 2, CUT = 260, U = 1000000000000n;
type P = { s: "buy" | "sell"; v: bigint; t: number };
const his = new Map<string, bigint[]>(), qty = new Map<string, bigint>();
const lc = new Map<string, bigint>(), pen = new Map<string, P>();
let bal = 1000000000000n, mode = 0, as = "", cost = 0n, op = -1, pk = 0n;
let ex = -1000000, st = -1, lt = -1; // 0 flat 1 buying 2 held 3 closing
function E(): bigint {
  let e = bal;
  for (const [a, q] of qty) {
    const c = lc.get(a);
    if (q > 0n && c !== undefined) e += (q * c) / U;
  }
  return e;
}
function sell(a: string, c: bigint): string {
  let q = (E() * U) / c;
  const h = qty.get(a) ?? 0n;
  if (q >= h) q = h;
  if (q <= 0n) return '{"action":"hold"}';
  pen.set(a, { s: "sell", v: q, t: lt });
  mode = 3;
  return '{"action":"sell","pct":100}';
}
function dec(a: string, t: number, o: bigint, c: bigint): string {
  if (t !== lt) { st += 1; lt = t; }
  const p = pen.get(a);
  if (p !== undefined) {
    pen.delete(a);
    if (t === p.t + MS) {
      if (p.s === "buy") {
        const q = ((p.v * 9970n) / 10000n) * U / o;
        bal -= p.v;
        if (q > 0n) { qty.set(a, (qty.get(a) ?? 0n) + q); cost = o; op = st; pk = o; as = a; mode = 2; }
        else { mode = 0; as = ""; }
      } else {
        qty.set(a, (qty.get(a) ?? 0n) - p.v);
        bal += ((p.v * o) / U) * 9970n / 10000n;
        if ((qty.get(a) ?? 0n) <= 0n) { qty.set(a, 0n); cost = 0n; op = -1; pk = 0n; as = ""; mode = 0; ex = st; }
      }
    } else if (p.s === "buy") { mode = 0; as = ""; }
  }
  if (mode === 3 && as === a) return st >= N - 1 ? '{"action":"hold"}' : sell(a, c);
  if (mode === 2 && as === a) {
    if (c > pk) pk = c;
    const take = c * 10000n >= cost * BigInt(10000 + TAKE);
    const arm = c * 10000n >= cost * BigInt(10000 + ARM);
    const tr = arm && c * 10000n <= pk * BigInt(10000 - TRAIL);
    const sp = c * 10000n <= cost * BigInt(10000 - STOP);
    if (st < N - 1 && (take || tr || sp || st - op >= CAP)) return sell(a, c);
    return '{"action":"hold"}';
  }
  if (mode !== 0 || st >= CUT || st >= N - 1 || st - ex < COOL) return '{"action":"hold"}';
  const h = his.get(a);
  if (h === undefined || h.length < WIN) return '{"action":"hold"}';
  let m = 0n;
  for (let i = h.length - WIN; i < h.length; i++) m += h[i] as bigint;
  m /= BigInt(WIN);
  const cur = h[h.length - 1] as bigint, prv = h[h.length - 2] as bigint;
  if (!(cur * 10000n <= m * BigInt(10000 - DIP) && cur >= prv)) return '{"action":"hold"}';
  const sp = E();
  if (sp <= 0n || sp > bal) return '{"action":"hold"}';
  pen.set(a, { s: "buy", v: sp, t });
  mode = 1; as = a;
  return '{"action":"buy","pct":100}';
}
const rl = createInterface({ input: process.stdin, terminal: false });
rl.on("line", (line: string) => {
  let m: { asset?: unknown; t?: unknown; open?: unknown; close?: unknown };
  try { m = JSON.parse(line); } catch { process.stdout.write('{"action":"hold"}\n'); return; }
  if (typeof m.asset !== "string" || typeof m.t !== "number" || typeof m.open !== "string" || typeof m.close !== "string") {
    process.stdout.write('{"action":"hold"}\n'); return;
  }
  const a = m.asset, c = BigInt(m.close);
  let h = his.get(a);
  if (h === undefined) { h = []; his.set(a, h); qty.set(a, 0n); }
  h.push(c);
  lc.set(a, c);
  process.stdout.write(dec(a, m.t, BigInt(m.open), c) + "\n");
});
