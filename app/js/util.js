// Small, dependency-free helpers shared by the data layer and the UI.
// Everything here is pure so it can be unit-tested in Node.

export function pad2(n) {
  return String(n).padStart(2, "0");
}

export function toISODate(date) {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function parseISODate(iso) {
  const [y, m, d] = String(iso).split("-").map(Number);
  return new Date(y, (m || 1) - 1, d || 1, 12, 0, 0);
}

export function todayISO(now = new Date()) {
  return toISODate(now);
}

export function addDays(iso, days) {
  const d = parseISODate(iso);
  d.setDate(d.getDate() + days);
  return toISODate(d);
}

export function monthKey(iso) {
  return String(iso).slice(0, 7);
}

export function daysInMonth(year, monthIndex0) {
  return new Date(year, monthIndex0 + 1, 0).getDate();
}

export function monthRange(key) {
  const [y, m] = key.split("-").map(Number);
  return { start: `${key}-01`, end: `${key}-${pad2(daysInMonth(y, m - 1))}` };
}

export function yearRange(year) {
  return { start: `${year}-01-01`, end: `${year}-12-31` };
}

export function shiftMonth(key, delta) {
  const [y, m] = key.split("-").map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}`;
}

export function monthsBack(endKey, count) {
  const out = [];
  for (let i = count - 1; i >= 0; i -= 1) out.push(shiftMonth(endKey, -i));
  return out;
}

export function daysBetween(startISO, endISO) {
  return Math.round((parseISODate(endISO) - parseISODate(startISO)) / 86400000);
}

export function uid(prefix = "") {
  const rand = globalThis.crypto?.randomUUID
    ? globalThis.crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  return prefix ? `${prefix}-${rand}` : rand;
}

export function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export function normalizeText(value) {
  return String(value || "")
    .toLowerCase()
    .replace(/[^a-z0-9ऀ-ॿ ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function median(values) {
  if (!values.length) return 0;
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

export function sum(values) {
  return values.reduce((a, b) => a + b, 0);
}

export function round2(n) {
  return Math.round((Number(n) + Number.EPSILON) * 100) / 100;
}

/** Rounds to a friendly budget figure (e.g. 4,312 -> 4,500). */
export function niceRound(n) {
  if (n <= 0) return 0;
  const magnitude = 10 ** Math.max(0, Math.floor(Math.log10(n)) - 1);
  const step = magnitude * 5;
  return Math.ceil(n / step) * step;
}

export function csvEscape(value) {
  const s = String(value ?? "");
  return /[",\n\r]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
}

export function toCsv(rows) {
  return rows.map((row) => row.map(csvEscape).join(",")).join("\n");
}

/**
 * Parses URL query params for quick-add links such as:
 *   #/add?amount=250&cat=food&note=Swiggy&currency=INR
 */
export function parseAddParams(params, { categories = [], accounts = [], currenciesByCode = new Map(), today = todayISO() } = {}) {
  const get = (...keys) => {
    for (const k of keys) {
      const v = params.get(k);
      if (v !== null && v.trim() !== "") return v.trim();
    }
    return "";
  };
  const preset = {};

  const rawType = get("type").toLowerCase();
  if (rawType === "expense" || rawType === "income" || rawType === "transfer") preset.type = rawType;

  const rawAmount = get("amount", "amt");
  if (rawAmount) preset.amountText = rawAmount;

  const rawCur = get("currency", "cur").toUpperCase();
  if (rawCur && currenciesByCode.has(rawCur)) preset.currency = rawCur;

  const rawCat = get("cat", "category");
  if (rawCat) {
    const norm = normalizeText(rawCat);
    const activeCats = categories.filter((c) => !c.archived);
    const match =
      activeCats.find((c) => c.id === rawCat || c.id === `cat-${rawCat.toLowerCase()}`) ||
      activeCats.find((c) => normalizeText(c.name) === norm) ||
      activeCats.find((c) => normalizeText(c.name).startsWith(norm));
    if (match) {
      preset.categoryId = match.id;
      if (!preset.type) preset.type = match.kind;
    }
  }

  const findAccount = (raw) => {
    if (!raw) return null;
    const norm = normalizeText(raw);
    const activeAccts = accounts.filter((a) => !a.archived);
    return (
      activeAccts.find((a) => a.id === raw) ||
      activeAccts.find((a) => normalizeText(a.name) === norm) ||
      activeAccts.find((a) => a.last4 && a.last4 === raw) ||
      null
    );
  };
  const acct = findAccount(get("account", "acct", "from"));
  if (acct) preset.accountId = acct.id;
  const toAcct = findAccount(get("toAccount", "to"));
  if (toAcct) preset.toAccountId = toAcct.id;

  const rawNote = get("note", "n");
  if (rawNote) preset.note = rawNote.slice(0, 80);

  const rawDate = get("date", "d").toLowerCase();
  if (rawDate === "today") preset.date = today;
  else if (rawDate === "yesterday") preset.date = addDays(today, -1);
  else if (/^\d{4}-\d{2}-\d{2}$/.test(rawDate)) preset.date = rawDate;

  return preset;
}
