import { all, put, remove, replaceAll, clearAll } from "./db.js";
import { watchAuth, logout, currentUser } from "./auth.js";
import { fetchRate, SOURCES } from "./fx.js";
const $ = (s, r = document) => r.querySelector(s);
const uid = () => crypto.randomUUID();
const pad = (n) => String(n).padStart(2, "0");
const ymd = (d) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const today = () => ymd(new Date());
const esc = (v) =>
  String(v ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const CUR = {
  VND: "Việt Nam đồng",
  USD: "Đô la Mỹ",
  EUR: "Euro",
  JPY: "Yên Nhật",
  KRW: "Won Hàn Quốc",
  CNY: "Nhân dân tệ",
  THB: "Baht Thái",
  SGD: "Đô la Singapore",
  AUD: "Đô la Úc",
  CAD: "Đô la Canada",
  GBP: "Bảng Anh",
  HKD: "Đô la Hồng Kông",
  CHF: "Franc Thụy Sĩ",
  MYR: "Ringgit Malaysia",
  TWD: "Đô la Đài Loan",
  INR: "Rupee Ấn Độ",
};
const APP = "MoneyToMe",
  VER = 4;
const DEC = (c) => (["VND", "JPY", "KRW"].includes(c) ? 0 : 2);
const rnd = (x, c) => {
  const k = 10 ** DEC(c);
  return Math.round((Number(x) || 0) * k) / k;
};
const stepOf = (c) => (DEC(c) ? "any" : "1");
const KEYS = [
  "transactions",
  "accounts",
  "categories",
  "budgets",
  "debts",
  "goals",
  "assets",
  "exchangeRates",
];
const NAV = [
  ["dashboard", "🏠", "Tổng quan"],
  ["transactions", "📒", "Giao dịch"],
  ["accounts", "👛", "Tài khoản"],
  ["budgets", "🎯", "Ngân sách"],
  ["categories", "🏷️", "Danh mục"],
  ["debts", "🤝", "Công nợ"],
  ["goals", "🐷", "Tiết kiệm"],
  ["assets", "💎", "Tài sản"],
  ["reports", "📊", "Báo cáo"],
  ["settings", "⚙️", "Cài đặt"],
];
const MAIN = ["dashboard", "transactions", "accounts"];
const TYPES = {
  expense: "Chi tiền",
  income: "Thu tiền",
  transfer: "Chuyển tiền",
};
const ACCT = {
  cash: ["💵", "Tiền mặt"],
  bank: ["🏦", "Ngân hàng"],
  wallet: ["👛", "Ví điện tử"],
  credit: ["💳", "Thẻ tín dụng"],
  saving: ["🐷", "Tiết kiệm"],
};
const ICONS = [
  "🍜",
  "☕",
  "🛵",
  "🏠",
  "🛍️",
  "🧾",
  "💊",
  "🎮",
  "📚",
  "🎁",
  "💵",
  "✨",
  "✈️",
  "🐶",
  "💄",
  "📱",
  "🏋️",
  "🎬",
  "🧩",
  "📦",
];
const METHODS = ["Tiền mặt", "Chuyển khoản", "Thẻ", "Ví điện tử"];
const ACC_METHODS = {
  cash: ["Tiền mặt"],
  bank: ["Chuyển khoản", "Thẻ"],
  wallet: ["Ví điện tử"],
  credit: ["Thẻ"],
  saving: ["Chuyển khoản"],
};
const TMETHOD = {
  bank: "Chuyển khoản",
  withdraw: "Rút tiền",
  deposit: "Nạp tiền",
};
const TKINDS = [
  ["bank", "Chuyển khoản"],
  ["withdraw", "Rút tiền mặt"],
  ["deposit", "Nạp tiền mặt"],
];
const canTransfer = (a) => !!a && a.type !== "cash";
const pairOK = (k, x, y) =>
  !!x &&
  !!y &&
  (k === "bank"
    ? canTransfer(x) && canTransfer(y)
    : k === "withdraw"
      ? canTransfer(x) && y.type === "cash"
      : k === "deposit"
        ? x.type === "cash" && canTransfer(y)
        : false);
const tKind = (t) =>
  t.tkind ||
  (find("accounts", t.toAccount)?.type === "cash"
    ? "withdraw"
    : find("accounts", t.account)?.type === "cash"
      ? "deposit"
      : "bank");
const tMethod = (t) => TMETHOD[tKind(t)];
const kindsAvail = () => {
  const nc = S.accounts.filter(canTransfer).length,
    c = S.accounts.length - nc;
  return TKINDS.filter(([k]) => (k === "bank" ? nc >= 2 : c >= 1 && nc >= 1));
};
const methodsFor = (a) => ACC_METHODS[a?.type] || METHODS;
const ASSETS = ["Bất động sản", "Xe", "Vàng", "Chứng khoán", "Crypto", "Khác"];
const DEFCATS = [
  ["Lương", "income", "💵"],
  ["Thưởng", "income", "🎁"],
  ["Thu nhập khác", "income", "✨"],
  ["Ăn uống", "expense", "🍜"],
  ["Di chuyển", "expense", "🛵"],
  ["Nhà ở", "expense", "🏠"],
  ["Mua sắm", "expense", "🛍️"],
  ["Hóa đơn", "expense", "🧾"],
  ["Sức khỏe", "expense", "💊"],
  ["Giải trí", "expense", "🎮"],
  ["Giáo dục", "expense", "📚"],
  ["Khác", "expense", "📦"],
];
const S = {
  page: "dashboard",
  period: today().slice(0, 7),
  settings: { baseCurrency: "VND", theme: "auto" },
  f: { q: "", type: "all" },
  ...Object.fromEntries(KEYS.map((k) => [k, []])),
};
const base = () => S.settings.baseCurrency;
const money = (n, c = base()) =>
  new Intl.NumberFormat("vi-VN", {
    style: "currency",
    currency: c,
    maximumFractionDigits: DEC(c),
  }).format(Number(n) || 0);
const fmtDate = (s) =>
  s ? new Date(`${s}T00:00:00`).toLocaleDateString("vi-VN") : "—";
const dayLabel = (s) => {
  const y = new Date();
  y.setDate(y.getDate() - 1);
  return s === today()
    ? "Hôm nay"
    : s === ymd(y)
      ? "Hôm qua"
      : new Date(`${s}T00:00:00`).toLocaleDateString("vi-VN", {
          weekday: "long",
          day: "2-digit",
          month: "2-digit",
        });
};
const shift = (p, d) => {
  const [y, m] = p.split("-").map(Number),
    x = new Date(y, m - 1 + d, 1);
  return `${x.getFullYear()}-${pad(x.getMonth() + 1)}`;
};
const monthLabel = (p) => `Tháng ${+p.slice(5)}/${p.slice(0, 4)}`;
const find = (k, id) => S[k].find((x) => x.id === id);
const save = (name, text, type) => {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 500);
};

/* ---------- Finance domain ---------- */
function rateInfo(cur, date = today()) {
  if (cur === base()) return { r: 1, d: date, src: "base" };
  let best = null;
  for (const x of S.exchangeRates) {
    if (!x.date || x.date > date) continue;
    const v = Number(x.rate);
    if (!(v > 0)) continue;
    let r = 0;
    if (x.from === cur && x.to === base()) r = v;
    else if (x.from === base() && x.to === cur) r = 1 / v;
    if (!r) continue;
    if (
      !best ||
      x.date > best.d ||
      (x.date === best.d && x.source === "manual" && best.src !== "manual")
    )
      best = { r, d: x.date, src: x.source || "manual", provider: x.provider };
  }
  return best;
}
const rateFor = (cur, date = today()) => rateInfo(cur, date)?.r || null;
function toBase(amount, cur, date, rate, baseCur) {
  const ok = !baseCur || baseCur === base();
  const r = cur === base() ? 1 : (ok ? Number(rate) : 0) || rateFor(cur, date);
  return r ? Number(amount) * r : null;
}
const txCur = (t) =>
  t.currency || find("accounts", t.account)?.currency || "VND";
const txBase = (t) =>
  toBase(t.amount, txCur(t), t.date, t.fxRate, t.baseCurrency);
const inMonth = (p = S.period) =>
  S.transactions.filter((t) => t.date?.startsWith(p));
function balance(a, skip) {
  let v = Number(a.openingBalance ?? a.balance ?? 0);
  for (const t of S.transactions) {
    if (t.id === skip) continue;
    if (t.account === a.id) {
      if (t.type === "income") v += +t.amount;
      else v -= +t.amount;
    }
    if (t.type === "transfer" && t.toAccount === a.id)
      v += +(t.toAmount ?? t.amount);
  }
  return rnd(v, a.currency || "VND");
}
function total(type, p = S.period) {
  let sum = 0,
    miss = 0;
  for (const t of inMonth(p))
    if (t.type === type) {
      const b = txBase(t);
      b == null ? miss++ : (sum += b);
    }
  return { sum, miss };
}
function netWorth() {
  let sum = 0,
    miss = 0;
  for (const a of S.accounts) {
    const b = toBase(balance(a), a.currency || "VND", today());
    b == null ? miss++ : (sum += b);
  }
  return { sum, miss };
}
function byCat(type, p = S.period) {
  const m = new Map();
  for (const t of inMonth(p))
    if (t.type === type) {
      const b = txBase(t);
      if (b != null) m.set(t.category, (m.get(t.category) || 0) + b);
    }
  return [...m]
    .map(([id, v]) => ({ cat: find("categories", id), v }))
    .sort((a, b) => b.v - a.v);
}
const used = (b) =>
  inMonth()
    .filter(
      (t) =>
        t.type === "expense" &&
        t.category === b.category &&
        txCur(t) === (b.currency || "VND"),
    )
    .reduce((s, t) => s + +t.amount, 0);
const paid = (d) => (d.payments || []).reduce((s, p) => s + p.amount, 0);
const missingTx = () =>
  inMonth().filter((t) => t.type !== "transfer" && txBase(t) == null);
const missingAll = () =>
  S.transactions.filter((t) => t.type !== "transfer" && txBase(t) == null);

/* ---------- Tỷ giá thực tế (tự động, có thể ghi đè thủ công) ---------- */
const usedCurrencies = () => {
  const s = new Set();
  for (const k of ["accounts", "debts", "assets"])
    for (const x of S[k])
      if (x.currency && x.currency !== base()) s.add(x.currency);
  return [...s].sort();
};
const rateDoc = (cur, date) =>
  S.exchangeRates.find((x) => x.id === `${cur}-${base()}-${date}`);
async function saveRate(cur, date, res) {
  const id = `${cur}-${base()}-${date}`,
    old = S.exchangeRates.find((x) => x.id === id);
  if (old?.source === "manual") return old;
  const doc = {
    id,
    from: cur,
    to: base(),
    rate: +res.rate.toPrecision(8),
    date,
    source: "auto",
    provider: res.source,
    asOf: res.asOf || date,
    fetchedAt: new Date().toISOString(),
  };
  await put("exchangeRates", doc);
  const i = S.exchangeRates.findIndex((x) => x.id === id);
  if (i < 0) S.exchangeRates.push(doc);
  else S.exchangeRates[i] = doc;
  return doc;
}
async function ensureRate(cur, date) {
  if (cur === base() || rateDoc(cur, date)) return true;
  if (!navigator.onLine) return false;
  const res = await fetchRate(cur, base(), date, today());
  if (!res) return false;
  await saveRate(cur, date, res);
  return true;
}
const fxTried = new Map();
async function refreshRates(force = false) {
  if (!navigator.onLine) return 0;
  let n = 0;
  for (const c of usedCurrencies()) {
    const key = `${c}>${base()}`,
      ex = rateDoc(c, today());
    if (ex && (!force || ex.source === "manual")) continue;
    if (!force && Date.now() - (fxTried.get(key) || 0) < 6e5) continue;
    fxTried.set(key, Date.now());
    const res = await fetchRate(c, base(), today(), today());
    if (res) {
      await saveRate(c, today(), res);
      n++;
    }
  }
  return n;
}
async function fillMissingRates() {
  let n = 0;
  const seen = new Set();
  for (const t of missingAll()) {
    const c = txCur(t),
      k = `${c}|${t.date}`;
    if (seen.has(k) || seen.size >= 40) continue;
    seen.add(k);
    if (await ensureRate(c, t.date)) n++;
  }
  return n;
}
function checkAcc(id, cur, type, amount) {
  const a = find("accounts", id);
  if (!a) return "Không tìm thấy tài khoản";
  if (a.currency !== cur)
    return `Tài khoản ${a.name} dùng ${a.currency}, khác đồng tiền ${cur} của khoản nợ`;
  if (type === "expense" && a.type !== "credit" && balance(a) < amount)
    return `Số dư ${a.name} không đủ (còn ${money(balance(a), a.currency)})`;
  return "";
}
async function postTx(a, type, amount, date, note) {
  if (a.currency !== base()) await ensureRate(a.currency, date);
  const now = new Date().toISOString(),
    t = {
      id: uid(),
      type,
      amount,
      currency: a.currency,
      category: null,
      account: a.id,
      toAccount: null,
      toAmount: null,
      transferRate: null,
      date,
      method: methodsFor(a)[0],
      note,
      createdAt: now,
      updatedAt: now,
    };
  const fx = rateFor(a.currency, date);
  if (fx) {
    t.fxRate = fx;
    t.baseAmount = rnd(amount * fx, base());
    t.baseCurrency = base();
  }
  await put("transactions", t);
  return t;
}

/* ---------- UI helpers ---------- */
const btn = (label, act, extra = "") =>
  `<button class="btn primary sm" data-act="${act}" ${extra}>${label}</button>`;
const head = (sub, action = "") =>
  `<div class="phead"><p>${sub}</p>${action}</div>`;
const empty = (i, t, p) =>
  `<div class="empty"><span>${i}</span><b>${t}</b>${p}</div>`;
const mon = () =>
  `<div class="mon"><button data-act="mon" data-d="-1" aria-label="Tháng trước">‹</button><b>${monthLabel(S.period)}</b><button data-act="mon" data-d="1" aria-label="Tháng sau">›</button></div>`;
const fxWarn = (n) =>
  n
    ? `<div class="note warn">⚠️ ${n} khoản chưa có tỷ giá nên chưa được cộng vào tổng quy đổi. <button class="link" data-act="fxFill">Lấy tỷ giá tự động</button> · <button class="link" data-act="nav" data-p="settings">Nhập thủ công</button></div>`
    : "";
const fmtRate = (r) =>
  Number(r).toLocaleString("vi-VN", {
    maximumFractionDigits: r >= 100 ? 2 : r >= 1 ? 4 : 8,
  });
const srcLabel = (x) => (x.source === "manual" ? "Thủ công" : "Tự động");
const fxStrip = () => {
  const cs = usedCurrencies();
  if (!cs.length) return "";
  return `<div class="fxbar" aria-label="Tỷ giá">${cs
    .map((c) => {
      const i = rateInfo(c);
      return i
        ? `<span class="fxchip">1 ${c} = <b>${fmtRate(i.r)}</b> ${base()}${i.d < today() ? ` <small class="stale">(${fmtDate(i.d)})</small>` : ""}</span>`
        : `<span class="fxchip stale">${c}: chưa có tỷ giá</span>`;
    })
    .join("")}</div>`;
};
const bar = (p, cls = "") =>
  `<div class="bar ${cls}"><i style="width:${Math.max(0, Math.min(100, p))}%"></i></div>`;
const lab = (t, inner) => `<label>${t}${inner}</label>`;
const inp = (name, val = "", extra = "") =>
  `<input name="${name}" value="${esc(val)}" ${extra}>`;
const sel = (name, items, cur, extra = "") =>
  `<select name="${name}" ${extra}>${items.map(([v, l]) => `<option value="${esc(v)}" ${v === cur ? "selected" : ""}>${esc(l)}</option>`).join("")}</select>`;
const curSel = (name, cur = base(), extra = "") =>
  sel(
    name,
    Object.keys(CUR).map((c) => [c, `${c} — ${CUR[c]}`]),
    cur,
    extra,
  );
function toast(msg, action) {
  const t = $("#toast");
  t.innerHTML = `<span>${esc(msg)}</span>${action ? `<button data-act="undo">${action.label}</button>` : ""}`;
  toast.fn = action?.fn;
  t.classList.add("show");
  clearTimeout(toast.t);
  toast.t = setTimeout(() => t.classList.remove("show"), action ? 5000 : 2400);
}
function sheet(html) {
  $("#sheetBody").innerHTML = html;
  $("#sheet").classList.add("show");
  document.body.classList.add("lock");
  setTimeout(() => {
    const a = $("#sheetBody [autofocus]");
    if (a && !a.value) a.focus();
  }, 60);
}
const closeSheet = () => {
  $("#sheet").classList.remove("show");
  document.body.classList.remove("lock");
};
const form = (name, title, d, body, del) =>
  sheet(
    `<form data-form="${name}"><h2>${title}</h2><input type="hidden" name="id" value="${d.id || ""}">${body}<div class="actions">${d.id && del ? `<button type="button" class="btn danger" data-act="${del}" data-id="${d.id}">Xóa</button>` : ""}<button class="btn primary">Lưu</button></div></form>`,
  );

/* ---------- Pages ---------- */
const txRow = (t) => {
  const c = find("categories", t.category),
    a = find("accounts", t.account),
    to = find("accounts", t.toAccount);
  const tk = t.type === "transfer" ? tKind(t) : "";
  const title =
    t.note ||
    (tk === "withdraw"
      ? `Rút tiền từ ${a?.name || "—"}`
      : tk === "deposit"
        ? `Nạp tiền vào ${to?.name || "—"}`
        : t.type === "transfer"
          ? `Chuyển tới ${to?.name || "—"}`
          : c?.name) ||
    "Giao dịch";
  const xc =
    t.type === "transfer" && to && to.currency !== txCur(t)
      ? ` · nhận ${money(t.toAmount, to.currency)}`
      : "";
  const m = t.type === "transfer" ? tMethod(t) : t.method;
  const sub =
    t.type === "transfer"
      ? `${a?.name || "—"} → ${to?.name || "—"}${xc} · ${m}`
      : `${c?.name || "Chưa phân loại"} · ${a?.name || "—"}${m ? ` · ${m}` : ""}`;
  return `<button class="row" data-act="editTx" data-id="${t.id}"><span class="ic ${t.type}">${t.type === "transfer" ? "⇄" : c?.icon || "•"}</span><span class="rt"><b>${esc(title)}</b><small>${esc(sub)}</small></span><strong class="${t.type}">${t.type === "income" ? "+" : t.type === "expense" ? "−" : ""}${money(t.amount, txCur(t))}</strong></button>`;
};
const brk = (type) => {
  const rows = byCat(type),
    tot = rows.reduce((s, r) => s + r.v, 0) || 1;
  return rows.length
    ? rows
        .map(
          (r) =>
            `<div class="brk"><span>${r.cat?.icon || "•"} ${esc(r.cat?.name || "Khác")}</span><b>${money(r.v)}</b>${bar((r.v / tot) * 100)}<small>${Math.round((r.v / tot) * 100)}%</small></div>`,
        )
        .join("")
    : '<p class="muted">Chưa có dữ liệu trong tháng này.</p>';
};
const trend = () => {
  const d = [...Array(6)].map((_, i) => {
      const p = shift(S.period, i - 5);
      return { p, i: total("income", p).sum, e: total("expense", p).sum };
    }),
    mx = Math.max(1, ...d.flatMap((x) => [x.i, x.e]));
  return `<div class="trend">${d.map((x) => `<div class="tcol"><div class="tbars"><i class="ti" style="height:${(x.i / mx) * 100}%" title="Thu ${money(x.i)}"></i><i class="te" style="height:${(x.e / mx) * 100}%" title="Chi ${money(x.e)}"></i></div><small>T${+x.p.slice(5)}</small></div>`).join("")}</div><div class="legend"><span><i style="background:var(--inc)"></i>Thu</span><span><i style="background:var(--exp)"></i>Chi</span></div>`;
};
const V = {};
V.dashboard = () => {
  const inc = total("income"),
    exp = total("expense"),
    nw = netWorth();
  const alerts = S.budgets.filter(
    (b) =>
      (!b.period || b.period === S.period) &&
      b.limit &&
      used(b) / b.limit >= 0.8,
  );
  const recent = inMonth()
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 5);
  return `${mon()}<section class="hero"><small>Tổng số dư các tài khoản</small><strong>${money(nw.sum)}</strong><div class="hero-row"><div><small>Thu</small><b class="inc">${money(inc.sum)}</b></div><div><small>Chi</small><b>${money(exp.sum)}</b></div><div><small>Còn lại</small><b>${money(inc.sum - exp.sum)}</b></div></div></section>${fxWarn(nw.miss + inc.miss + exp.miss)}${fxStrip()}
<div class="quick"><button data-act="addTx" data-t="expense"><i>➖</i>Chi tiền</button><button data-act="addTx" data-t="income"><i>➕</i>Thu tiền</button><button data-act="addTx" data-t="transfer"><i>⇄</i>Chuyển</button></div>
${alerts
  .map((b) => {
    const u = used(b),
      c = find("categories", b.category);
    return `<div class="note ${u > b.limit ? "bad" : "warn"}">${c?.icon || ""} <b>${esc(c?.name)}</b>: ${u > b.limit ? "đã vượt" : "sắp chạm"} ngân sách (${money(u, b.currency)} / ${money(b.limit, b.currency)})</div>`;
  })
  .join("")}
<div class="grid2"><section class="card"><h3>Chi nhiều nhất</h3><br>${brk("expense").split('<div class="brk">').slice(0, 6).join('<div class="brk">')}</section><section class="card"><h3>6 tháng gần đây</h3><br>${trend()}</section></div>
<section class="card"><div class="phead"><h3>Giao dịch gần đây</h3><button class="link" data-act="nav" data-p="transactions">Xem tất cả</button></div>${recent.length ? `<div class="list">${recent.map(txRow).join("")}</div>` : empty("🧾", "Chưa có giao dịch", "<p>Bấm nút + để ghi khoản thu hoặc chi đầu tiên.</p>")}</section>`;
};
function txGroups() {
  const { q, type } = S.f,
    Q = q.toLowerCase();
  const list = inMonth()
    .filter(
      (t) =>
        (type === "all" || t.type === type) &&
        (!Q ||
          `${t.note || ""} ${find("categories", t.category)?.name || ""} ${find("accounts", t.account)?.name || ""}`
            .toLowerCase()
            .includes(Q)),
    )
    .sort(
      (a, b) =>
        b.date.localeCompare(a.date) ||
        (b.createdAt || "").localeCompare(a.createdAt || ""),
    );
  if (!list.length)
    return `<section class="card">${empty("🔎", "Không có giao dịch", "<p>Thử đổi tháng hoặc bộ lọc.</p>")}</section>`;
  const g = {};
  list.forEach((t) => (g[t.date] ??= []).push(t));
  return Object.entries(g)
    .map(([d, items]) => {
      const n = items.reduce(
        (s, t) =>
          s +
          (t.type === "income" ? 1 : t.type === "expense" ? -1 : 0) *
            (txBase(t) || 0),
        0,
      );
      return `<div class="day"><span>${dayLabel(d)}</span><span>${n ? money(n) : ""}</span></div><section class="card list">${items.map(txRow).join("")}</section>`;
    })
    .join("");
}
V.transactions = () =>
  `${mon()}<div class="filters"><input id="q" type="search" placeholder="Tìm theo ghi chú, danh mục, tài khoản…" value="${esc(S.f.q)}" aria-label="Tìm giao dịch"><select id="ft" aria-label="Lọc loại">${[
    ["all", "Tất cả"],
    ["income", "Thu"],
    ["expense", "Chi"],
    ["transfer", "Chuyển"],
  ]
    .map(
      ([v, l]) =>
        `<option value="${v}" ${S.f.type === v ? "selected" : ""}>${l}</option>`,
    )
    .join("")}</select></div><div id="txList">${txGroups()}</div>`;
V.accounts = () => {
  const nw = netWorth();
  return `${head(`Tổng quy đổi: <b>${money(nw.sum)}</b>`, btn("+ Thêm", "editAcc"))}${fxWarn(nw.miss)}<div class="cards">${S.accounts.map((a) => `<button class="acc" data-act="editAcc" data-id="${a.id}"><span class="ai">${ACCT[a.type]?.[0] || "🏦"}</span><b>${esc(a.name)}</b><small>${ACCT[a.type]?.[1] || a.type} · ${a.currency}</small><strong>${money(balance(a), a.currency)}</strong></button>`).join("")}</div>${S.accounts.length ? "" : empty("👛", "Chưa có tài khoản", "<p>Tạo tài khoản để bắt đầu ghi giao dịch.</p>")}`;
};
V.budgets = () => {
  const list = S.budgets.filter((b) => !b.period || b.period === S.period);
  return `${mon()}${head("Đặt hạn mức chi theo danh mục.", btn("+ Tạo", "editBud"))}${
    list
      .map((b) => {
        const c = find("categories", b.category),
          u = used(b),
          p = b.limit ? (u / b.limit) * 100 : 0;
        return `<button class="card acc" style="width:100%" data-act="editBud" data-id="${b.id}"><div class="phead" style="margin:0"><b>${c?.icon || "•"} ${esc(c?.name || "Danh mục đã xóa")}</b><span class="badge">${b.period ? "Tháng này" : "Hằng tháng"}</span></div>${bar(p, p > 100 ? "over" : p >= 80 ? "mid" : "")}<div class="foot"><span>Đã chi ${money(u, b.currency)}</span><b>${p > 100 ? `Vượt ${money(u - b.limit, b.currency)}` : `Còn ${money(b.limit - u, b.currency)}`}</b></div></button>`;
      })
      .join("") ||
    `<section class="card">${empty("🎯", "Chưa có ngân sách", "<p>Tạo hạn mức cho Ăn uống, Giải trí… để kiểm soát chi tiêu.</p>")}</section>`
  }`;
};
V.categories = () =>
  ["expense", "income"]
    .map(
      (t) =>
        `<h3 style="margin:6px 4px 10px">${t === "expense" ? "Chi tiêu" : "Thu nhập"}</h3><div class="cards">${S.categories
          .filter((c) => c.type === t)
          .map(
            (c) =>
              `<button class="acc" data-act="editCat" data-id="${c.id}"><span class="ai">${c.icon || "•"}</span><b>${esc(c.name)}</b></button>`,
          )
          .join("")}</div>`,
    )
    .join("") + head("", btn("+ Thêm danh mục", "editCat"));
V.debts = () => {
  const sum = (k) =>
    S.debts
      .filter((d) => d.kind === k)
      .reduce(
        (s, d) => s + (toBase(d.amount - paid(d), d.currency, today()) || 0),
        0,
      );
  return `${head(`Phải thu <b class="inc">${money(sum("lend"))}</b> · Phải trả <b style="color:var(--exp)">${money(sum("borrow"))}</b>`, btn("+ Thêm", "editDebt"))}<div class="cards">${S.debts
    .map((d) => {
      const p = paid(d),
        left = d.amount - p,
        done = left <= 0;
      return `<div class="acc"><div class="phead" style="margin:0"><small>${d.kind === "lend" ? "Phải thu" : "Phải trả"}${d.due ? ` · hạn ${fmtDate(d.due)}` : ""}</small>${done ? '<span class="badge ok">Đã tất toán</span>' : ""}</div><b>${esc(d.person)}</b><strong>${money(Math.max(left, 0), d.currency)}</strong>${bar((p / d.amount) * 100)}<small>Đã ${d.kind === "lend" ? "thu" : "trả"} ${money(p, d.currency)} / ${money(d.amount, d.currency)}${d.note ? ` · ${esc(d.note)}` : ""}</small><div class="btns" style="margin-top:10px">${done ? "" : `<button class="btn sm primary" data-act="payDebt" data-id="${d.id}">Ghi ${d.kind === "lend" ? "thu" : "trả"}</button>`}<button class="btn sm" data-act="editDebt" data-id="${d.id}">Sửa</button></div></div>`;
    })
    .join(
      "",
    )}</div>${S.debts.length ? "" : `<section class="card">${empty("🤝", "Chưa có khoản công nợ", "<p>Ghi lại tiền cho vay hoặc đi vay để không quên.</p>")}</section>`}`;
};
V.goals = () =>
  `${head("Theo dõi tiến độ các mục tiêu.", btn("+ Tạo mục tiêu", "editGoal"))}<div class="cards">${S.goals
    .map((g) => {
      const p = g.target ? (g.saved / g.target) * 100 : 0;
      return `<div class="acc"><b>🎯 ${esc(g.name)}</b><small>${g.deadline ? `Hạn ${fmtDate(g.deadline)}` : "Không đặt hạn"}</small><strong>${money(g.saved, g.currency)}</strong>${bar(p)}<small>${Math.round(p)}% của ${money(g.target, g.currency)}</small><div class="btns" style="margin-top:10px"><button class="btn sm primary" data-act="depGoal" data-id="${g.id}">Nạp / rút</button><button class="btn sm" data-act="editGoal" data-id="${g.id}">Sửa</button></div></div>`;
    })
    .join(
      "",
    )}</div>${S.goals.length ? "" : `<section class="card">${empty("🐷", "Chưa có mục tiêu", "<p>Đặt mục tiêu như “Mua laptop” hay “Quỹ khẩn cấp”.</p>")}</section>`}`;
V.assets = () => {
  const sum = S.assets.reduce(
    (s, a) => s + (toBase(a.value, a.currency, today()) || 0),
    0,
  );
  return `${head(`Tổng giá trị ước tính: <b>${money(sum)}</b>`, btn("+ Thêm", "editAsset"))}<div class="cards">${S.assets.map((a) => `<button class="acc" data-act="editAsset" data-id="${a.id}"><small>${esc(a.type)}</small><b>${esc(a.name)}</b><strong>${money(a.value, a.currency)}</strong></button>`).join("")}</div>${S.assets.length ? "" : `<section class="card">${empty("💎", "Chưa có tài sản", "<p>Ghi nhận xe, vàng, chứng khoán… ngoài tài khoản tiền.</p>")}</section>`}<div class="note">Giá trị tài sản là ước tính, không tính vào số dư tài khoản.</div>`;
};
V.reports = () => {
  const i = total("income"),
    e = total("expense"),
    miss = missingTx(),
    rate = i.sum ? Math.round(((i.sum - e.sum) / i.sum) * 100) : 0;
  return `${mon()}<div class="grid2"><section class="card"><small>Tổng thu</small><h2 class="inc" style="margin:0">${money(i.sum)}</h2></section><section class="card"><small>Tổng chi</small><h2 style="margin:0;color:var(--exp)">${money(e.sum)}</h2></section></div><div class="note">Tỷ lệ tiết kiệm tháng này: <b>${rate}%</b> (thu − chi) / thu. Quy đổi sang ${base()}.</div>${fxWarn(miss.length)}<div class="grid2"><section class="card"><h3>Chi theo danh mục</h3><br>${brk("expense")}</section><section class="card"><h3>Thu theo danh mục</h3><br>${brk("income")}</section></div><section class="card"><h3>Xu hướng 6 tháng</h3><br>${trend()}</section>${miss.length ? `<section class="card"><h3>Giao dịch chưa có tỷ giá</h3><div class="list">${miss.map(txRow).join("")}</div></section>` : ""}<div class="btns"><button class="btn" data-act="csv">↓ Xuất CSV tháng này</button></div>`;
};
V.settings = () => {
  const rates = S.exchangeRates
    .filter((r) => r.to === base())
    .sort((a, b) => b.date.localeCompare(a.date));
  return `<section class="card settings"><h3>Tài khoản</h3><div class="acct-line"><b>${esc(currentUser()?.email || "")}</b><button class="btn danger sm" data-act="logout">Đăng xuất</button></div></section>
<section class="card settings"><h3>Giao diện</h3><p>Chọn sáng, tối hoặc theo thiết bị.</p><div class="btns">${[
    ["auto", "Tự động"],
    ["light", "Sáng"],
    ["dark", "Tối"],
  ]
    .map(
      ([v, l]) =>
        `<button class="btn ${S.settings.theme === v ? "primary" : ""}" data-act="theme" data-v="${v}">${l}</button>`,
    )
    .join("")}</div></section>
<section class="card settings"><h3>Đồng tiền cơ sở</h3><p>Dùng để tổng hợp báo cáo. Số dư từng tài khoản vẫn hiện theo đồng tiền riêng.</p>${curSel("base", base(), 'id="base"')}</section>
<section class="card settings"><h3>Tỷ giá thực tế</h3><p>Tự động lấy tỷ giá thị trường (liên ngân hàng) mỗi ngày cho các đồng tiền bạn đang dùng. Tỷ giá mua/bán của ngân hàng có thể chênh nhẹ — nhập thủ công bên dưới nếu cần khớp với ngân hàng của bạn (tỷ giá thủ công luôn được ưu tiên).</p><div class="btns"><button class="btn primary" data-act="fxRefresh">↻ Cập nhật tỷ giá ngay</button></div><div class="rates" style="margin-top:12px">${
    rates
      .slice(0, 12)
      .map(
        (r) =>
          `<div class="row"><span class="rt"><b>1 ${r.from} = ${fmtRate(r.rate)} ${r.to}</b><small>${fmtDate(r.date)} · ${srcLabel(r)}${r.provider ? ` · ${esc(SOURCES[r.provider]?.name || r.provider)}` : ""}</small></span><button class="btn sm danger" data-act="delRate" data-id="${r.id}">Xóa</button></div>`,
      )
      .join("") || "<small>Chưa có tỷ giá.</small>"
  }</div><h3 style="margin-top:16px">Nhập thủ công</h3><p>1 đơn vị ngoại tệ = bao nhiêu ${base()}. Lưu theo ngày áp dụng.</p><form data-form="rate"><div class="row2">${lab(
    "Ngoại tệ",
    sel(
      "from",
      Object.keys(CUR)
        .filter((c) => c !== base())
        .map((c) => [c, c]),
      usedCurrencies()[0] || "",
    ),
  )}${lab("Tỷ giá", inp("rate", "", 'type="number" step="any" min="0" required placeholder="VD: 26300"'))}</div>${lab("Ngày áp dụng", inp("date", today(), 'type="date" required max="' + today() + '"'))}<button class="btn primary">Lưu tỷ giá</button></form><small>Nguồn tự động: <a class="link" href="https://www.exchangerate-api.com" target="_blank" rel="noopener">Rates by Exchange Rate API</a> (hôm nay) và currency-api (ngày cũ).</small></section>
<section class="card settings"><h3>Sao lưu & phục hồi</h3><p>Dữ liệu được lưu trên Firebase theo tài khoản của bạn. Vẫn nên xuất file sao lưu định kỳ.</p><div class="btns"><button class="btn primary" data-act="export">↓ Xuất JSON</button><label class="btn" for="importFile" style="margin:0">↑ Nhập sao lưu</label><input hidden type="file" id="importFile" accept="application/json"></div></section>
<section class="card settings"><h3>Xóa dữ liệu</h3><p>Không thể hoàn tác nếu chưa có bản sao lưu.</p><button class="btn danger" data-act="clear">Xóa toàn bộ dữ liệu</button></section><p class="muted" style="text-align:center">MoneyToMe V4 · Đồng bộ Firebase</p>`;
};

/* ---------- Sheets ---------- */
function openTx(d = {}) {
  if (!S.accounts.length) {
    toast("Hãy tạo tài khoản trước");
    return nav("accounts");
  }
  let type = d.type || "expense",
    kind = null;
  if (type === "transfer") {
    const av = kindsAvail();
    if (!av.length) {
      toast(
        "Cần ít nhất 2 tài khoản ngân hàng/ví, hoặc 1 tài khoản ngân hàng/ví + 1 tài khoản tiền mặt",
      );
      type = "expense";
    } else
      kind = av.some((x) => x[0] === d.tkind)
        ? d.tkind
        : d.id && av.some((x) => x[0] === tKind(d))
          ? tKind(d)
          : av[0][0];
  }
  const nc = S.accounts.filter(canTransfer),
    cash = S.accounts.filter((a) => a.type === "cash");
  const srcPool =
      type !== "transfer" ? S.accounts : kind === "deposit" ? cash : nc,
    dstAll = kind === "withdraw" ? cash : nc;
  const last = localStorage.getItem("mtm-acc");
  const acc =
    srcPool.find((a) => a.id === d.account) ||
    srcPool.find((a) => a.id === last) ||
    srcPool[0];
  const dstPool =
    type === "transfer" ? dstAll.filter((a) => a.id !== acc.id) : [];
  const to =
    type === "transfer"
      ? dstPool.find((a) => a.id === d.toAccount) || dstPool[0]
      : null;
  const stale =
    !!d.id &&
    !d.tkind &&
    type === "transfer" &&
    ((d.account && !srcPool.some((a) => a.id === d.account)) ||
      (d.toAccount && !dstAll.some((a) => a.id === d.toAccount)));
  const LB = {
    bank: ["Từ tài khoản (chuyển khoản)", "Đến tài khoản (chuyển khoản)"],
    withdraw: ["Rút từ tài khoản", "Nhận vào tiền mặt"],
    deposit: ["Nạp từ tiền mặt", "Vào tài khoản"],
  }[kind] || ["Tài khoản"];
  const cats = S.categories.filter((c) => c.type === type),
    cat = cats.some((c) => c.id === d.category) ? d.category : cats[0]?.id,
    cross = !!to && to.currency !== acc.currency,
    date = d.date || today();
  const ra = rateFor(acc.currency, date),
    rb = to && rateFor(to.currency, date),
    ratio = cross && ra && rb ? ra / rb : 0;
  let ta = d.toAmount;
  if (cross && !ta && d.amount && ratio)
    ta = rnd(d.amount * ratio, to.currency);
  const ms = methodsFor(acc),
    method = ms.includes(d.method) ? d.method : ms[0];
  const opt = (a) => [
    a.id,
    `${ACCT[a.type]?.[0] || ""} ${a.name} · ${a.currency}`,
  ];
  sheet(`<form data-form="tx"><h2>${d.id ? "Sửa giao dịch" : "Thêm giao dịch"}</h2><input type="hidden" name="id" value="${d.id || ""}"><div class="seg" role="radiogroup">${Object.entries(
    TYPES,
  )
    .map(
      ([k, l]) =>
        `<label><input type="radio" name="type" value="${k}" ${k === type ? "checked" : ""}><span>${l}</span></label>`,
    )
    .join("")}</div>
 ${
   type === "transfer"
     ? `<div class="seg" style="grid-template-columns:repeat(${kindsAvail().length},1fr)" role="radiogroup" aria-label="Hình thức">${kindsAvail()
         .map(
           ([k, l]) =>
             `<label><input type="radio" name="tkind" value="${k}" ${k === kind ? "checked" : ""}><span>${l}</span></label>`,
         )
         .join("")}</div>`
     : ""
 }
 ${stale ? '<div class="note warn">Giao dịch cũ có tài khoản không khớp hình thức này. Hãy kiểm tra lại tài khoản gửi / nhận.</div>' : ""}
 <div class="amt"><input name="amount" type="number" step="${stepOf(acc.currency)}" min="0" inputmode="${DEC(acc.currency) ? "decimal" : "numeric"}" placeholder="0" value="${d.amount || ""}" data-cur="${acc.currency}" data-ratio="${ratio}" data-rate="${acc.currency !== base() && ra ? ra : ""}" required autofocus aria-label="Số tiền"><em>${acc.currency}</em></div><small id="amtPrev"></small>
 ${type !== "transfer" ? `<div class="chips">${cats.map((c) => `<label><input type="radio" name="category" value="${c.id}" ${c.id === cat ? "checked" : ""}><span>${c.icon || ""} ${esc(c.name)}</span></label>`).join("") || "<small>Chưa có danh mục loại này. Hãy tạo trong mục Danh mục.</small>"}</div>` : ""}
 ${lab(type === "transfer" ? LB[0] : "Tài khoản", sel("account", srcPool.map(opt), acc.id))}
 ${type === "transfer" ? lab(LB[1], sel("toAccount", dstPool.map(opt), to?.id)) + (cross ? lab(`Số tiền nhận (${to.currency})`, `<input name="toAmount" type="number" step="${stepOf(to.currency)}" min="0" value="${ta || ""}" data-cur="${to.currency}" data-auto="${ratio && !d.toAmount ? 1 : 0}" placeholder="Nhập số tiền nhận">`) + `<small>${ratio ? `Gợi ý: 1 ${acc.currency} ≈ ${fmtRate(ratio)} ${to.currency} theo tỷ giá thị trường. Hãy sửa theo số tiền thực nhận.` : `Chưa có tỷ giá ${acc.currency}/${to.currency} — hãy nhập số tiền thực nhận.`}</small><br><br>` : "") : ""}
 <div class="row2">${lab("Ngày", inp("date", date, 'type="date" required max="' + today() + '"'))}${
   type === "transfer"
     ? lab(
         "Phương thức",
         `<input name="method" value="${TMETHOD[kind]}" readonly>`,
       )
     : lab(
         "Phương thức",
         sel(
           "method",
           ms.map((m) => [m, m]),
           method,
         ),
       )
 }</div>
 ${lab("Ghi chú", inp("note", d.note || "", 'maxlength="180" placeholder="VD: Ăn trưa, nhận lương…"'))}
 <div class="actions">${d.id ? `<button type="button" class="btn danger" data-act="delTx" data-id="${d.id}">Xóa</button>` : ""}<button class="btn primary">Lưu giao dịch</button></div></form>`);
  prevAmt();
}
function prevAmt() {
  const i = $("#sheetBody [name=amount]"),
    p = $("#amtPrev");
  if (i && p) {
    const v = +i.value,
      c = i.dataset.cur,
      r = +i.dataset.rate;
    p.textContent =
      v > 0
        ? `= ${money(v, c)}${r && c !== base() ? ` ≈ ${money(v * r)}` : ""}`
        : "";
  }
}
const openAcc = (a = {}) => {
  const lock =
    a.id &&
    S.transactions.some((t) => t.account === a.id || t.toAccount === a.id);
  form(
    "acc",
    a.id ? "Sửa tài khoản" : "Thêm tài khoản",
    a,
    `${lab("Tên tài khoản", inp("name", a.name, 'required maxlength="40" placeholder="VD: Vietcombank, Tiền mặt…" autofocus'))}<div class="row2">${lab(
      "Loại",
      sel(
        "type",
        Object.entries(ACCT).map(([k, [i, l]]) => [k, `${i} ${l}`]),
        a.type || "bank",
      ),
    )}${lab("Đồng tiền", curSel("currency", a.currency || base(), lock ? "disabled" : ""))}</div>${lock ? "<small>Tài khoản đã có giao dịch nên không đổi được đồng tiền.</small>" : ""}${lab("Số dư đầu kỳ", inp("openingBalance", a.openingBalance ?? 0, 'type="number" step="any"'))}`,
    "delAcc",
  );
};
const openBud = (b = {}) => {
  const cats = S.categories.filter((c) => c.type === "expense");
  form(
    "bud",
    b.id ? "Sửa ngân sách" : "Tạo ngân sách",
    b,
    `${lab(
      "Danh mục",
      sel(
        "category",
        cats.map((c) => [c.id, `${c.icon || ""} ${c.name}`]),
        b.category,
      ),
    )}${lab("Hạn mức", inp("limit", b.limit || "", 'type="number" step="any" min="0" required autofocus'))}${lab("Đồng tiền", curSel("currency", b.currency || base()))}<label style="display:flex;gap:8px;align-items:center"><input type="checkbox" name="once" ${b.period ? "checked" : ""}> Chỉ áp dụng cho ${monthLabel(b.period || S.period).toLowerCase()}</label><small>Không tick: ngân sách lặp lại mỗi tháng. Chỉ tính các khoản chi cùng đồng tiền.</small><br><br>`,
    "delBud",
  );
};
const openCat = (c = {}) => {
  const lock = c.id && S.transactions.some((t) => t.category === c.id);
  form(
    "cat",
    c.id ? "Sửa danh mục" : "Thêm danh mục",
    c,
    `${lab("Tên", inp("name", c.name, 'required maxlength="30" autofocus'))}${lab(
      "Loại",
      sel(
        "type",
        [
          ["expense", "Chi tiêu"],
          ["income", "Thu nhập"],
        ],
        c.type || "expense",
        lock ? "disabled" : "",
      ),
    )}<div class="chips">${ICONS.map((i) => `<label><input type="radio" name="icon" value="${i}" ${i === (c.icon || ICONS[0]) ? "checked" : ""}><span>${i}</span></label>`).join("")}</div>`,
    "delCat",
  );
};
const openDebt = (d = {}) =>
  form(
    "debt",
    d.id ? "Sửa khoản nợ" : "Thêm công nợ",
    d,
    `${lab(
      "Loại",
      sel(
        "kind",
        [
          ["lend", "Cho vay (phải thu)"],
          ["borrow", "Đi vay (phải trả)"],
        ],
        d.kind || "lend",
      ),
    )}${lab("Người / đơn vị", inp("person", d.person, 'required maxlength="60" autofocus'))}<div class="row2">${lab("Số tiền", inp("amount", d.amount || "", 'type="number" step="any" min="0" required'))}${lab("Đồng tiền", curSel("currency", d.currency || base()))}</div><div class="row2">${lab("Ngày", inp("date", d.date || today(), 'type="date"'))}${lab("Hạn (tùy chọn)", inp("due", d.due, 'type="date"'))}</div>${lab("Ghi chú", inp("note", d.note, 'maxlength="120"'))}${d.id ? "" : lab("Ghi vào tài khoản (tùy chọn)", sel("account", [["", "Không — chỉ theo dõi công nợ"], ...S.accounts.map((a) => [a.id, `${a.name} · ${a.currency}`])], "")) + "<small>Chọn để tự tạo giao dịch tương ứng: cho vay = chi tiền, đi vay = nhận tiền. Tài khoản phải cùng đồng tiền với khoản nợ.</small><br><br>"}`,
    "delDebt",
  );
const openGoal = (g = {}) =>
  form(
    "goal",
    g.id ? "Sửa mục tiêu" : "Tạo mục tiêu",
    g,
    `${lab("Tên mục tiêu", inp("name", g.name, 'required maxlength="50" autofocus'))}<div class="row2">${lab("Số tiền cần", inp("target", g.target || "", 'type="number" step="any" min="0" required'))}${lab("Đồng tiền", curSel("currency", g.currency || base()))}</div><div class="row2">${lab("Đã có", inp("saved", g.saved || 0, 'type="number" step="any" min="0"'))}${lab("Hạn (tùy chọn)", inp("deadline", g.deadline, 'type="date"'))}</div>`,
    "delGoal",
  );
const openAsset = (a = {}) =>
  form(
    "asset",
    a.id ? "Sửa tài sản" : "Thêm tài sản",
    a,
    `${lab("Tên tài sản", inp("name", a.name, 'required maxlength="50" autofocus'))}${lab(
      "Loại",
      sel(
        "type",
        ASSETS.map((x) => [x, x]),
        a.type || "Khác",
      ),
    )}<div class="row2">${lab("Giá trị ước tính", inp("value", a.value || "", 'type="number" step="any" min="0" required'))}${lab("Đồng tiền", curSel("currency", a.currency || base()))}</div>`,
    "delAsset",
  );

/* ---------- Form handlers ---------- */
const FORMS = {
  async tx(f) {
    const a = find("accounts", f.account),
      type = f.type;
    if (!a) return { err: "Chọn tài khoản" };
    const cur = a.currency,
      amount = rnd(+f.amount, cur);
    if (!(amount > 0)) return { err: "Nhập số tiền lớn hơn 0" };
    const old = find("transactions", f.id);
    const t = {
      id: f.id || uid(),
      type,
      amount,
      currency: cur,
      category: type === "transfer" ? null : f.category || null,
      account: a.id,
      toAccount: null,
      toAmount: null,
      transferRate: null,
      date: f.date || today(),
      method: "",
      note: (f.note || "").trim(),
      createdAt: old?.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    if (t.date > today()) return { err: "Không thể ghi giao dịch ở tương lai" };
    if (type !== "transfer" && !t.category) return { err: "Hãy chọn danh mục" };
    if (type !== "income" && a.type !== "credit") {
      const b = balance(a, old?.id);
      if (b < amount)
        return {
          err: `Số dư ${a.name} không đủ (còn ${money(b, cur)}). Hãy kiểm tra số dư đầu kỳ hoặc ghi khoản thu trước.`,
        };
    }
    if (type === "transfer") {
      const to = find("accounts", f.toAccount);
      if (!to || to.id === a.id)
        return { err: "Chọn tài khoản nhận khác tài khoản nguồn" };
      const kind = f.tkind || "bank";
      if (!TMETHOD[kind]) return { err: "Chọn hình thức chuyển" };
      if (!pairOK(kind, a, to))
        return {
          err:
            kind === "bank"
              ? 'Chuyển khoản chỉ giữa các tài khoản ngân hàng / ví / tiết kiệm / thẻ. Có tiền mặt thì dùng "Rút tiền mặt" hoặc "Nạp tiền mặt"'
              : kind === "withdraw"
                ? "Rút tiền: lấy từ tài khoản ngân hàng/ví và nhận vào tài khoản tiền mặt"
                : "Nạp tiền: lấy từ tài khoản tiền mặt và nạp vào tài khoản ngân hàng/ví",
        };
      t.method = TMETHOD[kind];
      t.tkind = kind;
      t.toAccount = to.id;
      if (to.currency === cur) t.toAmount = amount;
      else {
        const x = rnd(+f.toAmount, to.currency);
        if (!(x > 0)) return { err: `Nhập số tiền nhận (${to.currency})` };
        t.toAmount = x;
        t.transferRate = +(x / amount).toPrecision(8);
      }
    } else {
      const ms = methodsFor(a);
      t.method = ms.includes(f.method) ? f.method : ms[0];
    }
    if (cur !== base() && !rateDoc(cur, t.date)) {
      toast("Đang lấy tỷ giá thực tế…");
      await ensureRate(cur, t.date);
    }
    const fx = rateFor(cur, t.date);
    if (fx) {
      t.fxRate = fx;
      t.baseAmount = rnd(amount * fx, base());
      t.baseCurrency = base();
    }
    localStorage.setItem("mtm-acc", a.id);
    await put("transactions", t);
    return "Đã lưu giao dịch";
  },
  async acc(f) {
    const old = find("accounts", f.id),
      name = f.name.trim();
    if (!name) return { err: "Nhập tên tài khoản" };
    const cur = f.currency || old?.currency || base();
    if (old && f.type !== old.type) {
      const nx = { ...old, type: f.type };
      for (const t of S.transactions) {
        if (
          t.type !== "transfer" ||
          (t.account !== old.id && t.toAccount !== old.id)
        )
          continue;
        const X = t.account === old.id ? nx : find("accounts", t.account),
          Y = t.toAccount === old.id ? nx : find("accounts", t.toAccount);
        if (!pairOK(tKind(t), X, Y))
          return {
            err: "Tài khoản đang có giao dịch chuyển / rút / nạp tiền không phù hợp với loại mới nên không thể đổi loại",
          };
      }
    }
    await put("accounts", {
      id: f.id || uid(),
      name,
      type: f.type,
      currency: cur,
      openingBalance: rnd(+f.openingBalance || 0, cur),
      createdAt: old?.createdAt || new Date().toISOString(),
    });
  },
  async bud(f) {
    if (!f.category || !(+f.limit > 0))
      return { err: "Chọn danh mục và nhập hạn mức" };
    const old = find("budgets", f.id);
    await put("budgets", {
      id: f.id || uid(),
      category: f.category,
      limit: +f.limit,
      currency: f.currency,
      period: f.once ? old?.period || S.period : "",
    });
  },
  async cat(f) {
    const old = find("categories", f.id),
      name = f.name.trim();
    if (!name) return { err: "Nhập tên danh mục" };
    await put("categories", {
      id: f.id || uid(),
      name,
      type: f.type || old?.type || "expense",
      icon: f.icon,
    });
  },
  async debt(f) {
    const old = find("debts", f.id),
      cur = f.currency,
      amount = rnd(+f.amount, cur),
      person = (f.person || "").trim(),
      date = f.date || today();
    if (!(amount > 0)) return { err: "Nhập số tiền hợp lệ" };
    if (!person) return { err: "Nhập tên người / đơn vị" };
    if (old && amount < paid(old))
      return {
        err: `Số tiền không được nhỏ hơn số đã ${old.kind === "lend" ? "thu" : "trả"} (${money(paid(old), old.currency)})`,
      };
    if (old && cur !== old.currency && (old.payments || []).length)
      return { err: "Khoản nợ đã có thanh toán nên không đổi được đồng tiền" };
    const out = f.kind === "lend" ? "expense" : "income";
    if (!old && f.account) {
      const e = checkAcc(f.account, cur, out, amount);
      if (e) return { err: e };
    }
    await put("debts", {
      id: f.id || uid(),
      person,
      kind: f.kind,
      amount,
      currency: cur,
      date,
      due: f.due || "",
      note: f.note || "",
      payments: old?.payments || [],
    });
    if (!old && f.account)
      await postTx(
        find("accounts", f.account),
        out,
        amount,
        date,
        f.kind === "lend" ? `Cho ${person} vay` : `Vay ${person}`,
      );
    return old ? "Đã lưu" : "Đã ghi nhận công nợ";
  },
  async pay(f) {
    const d = find("debts", f.id),
      a = rnd(+f.amount, d.currency);
    if (!(a > 0)) return { err: "Nhập số tiền hợp lệ" };
    if (a > rnd(d.amount - paid(d), d.currency))
      return { err: "Số tiền vượt quá số còn lại" };
    const date = f.date || today();
    if (date > today()) return { err: "Ngày không thể ở tương lai" };
    const type = d.kind === "lend" ? "income" : "expense";
    if (f.account) {
      const e = checkAcc(f.account, d.currency, type, a);
      if (e) return { err: e };
    }
    d.payments = [...(d.payments || []), { date, amount: a }];
    await put("debts", d);
    if (f.account)
      await postTx(
        find("accounts", f.account),
        type,
        a,
        date,
        `${d.kind === "lend" ? "Thu nợ" : "Trả nợ"} ${d.person}`,
      );
    return "Đã ghi nhận";
  },
  async goal(f) {
    const cur = f.currency,
      target = rnd(+f.target, cur);
    if (!(target > 0)) return { err: "Nhập số tiền mục tiêu" };
    await put("goals", {
      id: f.id || uid(),
      name: f.name.trim(),
      target,
      saved: rnd(+f.saved || 0, cur),
      currency: cur,
      deadline: f.deadline || "",
    });
  },
  async dep(f) {
    const g = find("goals", f.id),
      a = rnd(+f.amount, g.currency);
    if (!a) return { err: "Nhập số tiền khác 0" };
    if (a < 0 && -a > g.saved)
      return { err: `Chỉ có thể rút tối đa ${money(g.saved, g.currency)}` };
    g.saved = rnd(g.saved + a, g.currency);
    await put("goals", g);
    return a > 0 ? "Đã nạp tiền" : "Đã rút tiền";
  },
  async asset(f) {
    const cur = f.currency,
      value = rnd(+f.value, cur);
    if (!(value > 0)) return { err: "Nhập giá trị hợp lệ" };
    await put("assets", {
      id: f.id || uid(),
      name: f.name.trim(),
      type: f.type,
      value,
      currency: cur,
    });
  },
  async rate(f) {
    const r = +f.rate;
    if (!(r > 0) || !f.date) return { err: "Nhập tỷ giá hợp lệ" };
    if (f.from === base()) return { err: "Ngoại tệ phải khác đồng tiền cơ sở" };
    if (f.date > today()) return { err: "Ngày áp dụng không thể ở tương lai" };
    await put("exchangeRates", {
      id: `${f.from}-${base()}-${f.date}`,
      from: f.from,
      to: base(),
      rate: +r.toPrecision(8),
      date: f.date,
      source: "manual",
    });
    return "Đã lưu tỷ giá";
  },
};

/* ---------- Actions ---------- */
const nav = (p) => {
  closeSheet();
  location.hash = `#/${p}`;
};
const confirmDel = async (store, id, msg) => {
  if (!confirm(msg)) return;
  await remove(store, id);
  closeSheet();
  await load();
  toast("Đã xóa");
};
const ACT = {
  nav: ({ p }) => nav(p),
  more: () =>
    sheet(
      `<h2>Menu</h2><div class="menu">${NAV.filter((n) => !MAIN.includes(n[0]))
        .map(
          ([p, i, l]) =>
            `<button data-act="nav" data-p="${p}"><span>${i}</span>${l}</button>`,
        )
        .join("")}</div>`,
    ),
  mon: ({ d }) => {
    S.period = shift(S.period, +d);
    render();
  },
  toggleTheme: async () => {
    S.settings.theme =
      document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    await put("settings", { id: "preferences", ...S.settings });
    applyTheme();
    render();
  },
  theme: async ({ v }) => {
    S.settings.theme = v;
    await put("settings", { id: "preferences", ...S.settings });
    applyTheme();
    render();
  },
  addTx: ({ t }) => openTx({ type: t || "expense" }),
  editTx: ({ id }) => openTx({ ...find("transactions", id) }),
  delTx: async ({ id }) => {
    const old = find("transactions", id);
    await remove("transactions", id);
    closeSheet();
    await load();
    toast("Đã xóa giao dịch", {
      label: "Hoàn tác",
      fn: async () => {
        await put("transactions", old);
        await load();
      },
    });
  },
  undo: async () => {
    $("#toast").classList.remove("show");
    await toast.fn?.();
  },
  editAcc: ({ id }) => openAcc(find("accounts", id)),
  delAcc: ({ id }) =>
    S.transactions.some((t) => t.account === id || t.toAccount === id)
      ? toast(
          "Tài khoản đã có giao dịch nên chưa thể xóa. Hãy xóa các giao dịch đó trước.",
        )
      : confirmDel("accounts", id, "Xóa tài khoản này?"),
  editBud: ({ id }) => openBud(find("budgets", id)),
  delBud: ({ id }) => confirmDel("budgets", id, "Xóa ngân sách này?"),
  editCat: ({ id }) => openCat(find("categories", id)),
  delCat: ({ id }) =>
    S.transactions.some((t) => t.category === id) ||
    S.budgets.some((b) => b.category === id)
      ? toast("Danh mục đang được dùng trong giao dịch hoặc ngân sách.")
      : confirmDel("categories", id, "Xóa danh mục này?"),
  editDebt: ({ id }) => openDebt(find("debts", id)),
  delDebt: ({ id }) =>
    confirmDel(
      "debts",
      id,
      "Xóa khoản công nợ này? (Các giao dịch đã ghi vào tài khoản vẫn được giữ.)",
    ),
  payDebt: ({ id }) => {
    const d = find("debts", id),
      left = rnd(d.amount - paid(d), d.currency),
      accs = S.accounts.filter((a) => a.currency === d.currency);
    form(
      "pay",
      `Ghi ${d.kind === "lend" ? "khoản thu" : "khoản trả"} · ${esc(d.person)}`,
      { id: d.id },
      `${lab(`Số tiền (còn ${money(left, d.currency)})`, inp("amount", left, `type="number" step="${stepOf(d.currency)}" min="0" required autofocus`))}${lab("Ngày", inp("date", today(), `type="date" max="${today()}"`))}${lab(d.kind === "lend" ? "Nhận vào tài khoản (tùy chọn)" : "Trả từ tài khoản (tùy chọn)", sel("account", [["", "Không — chỉ cập nhật công nợ"], ...accs.map((a) => [a.id, `${a.name} · ${a.currency}`])], ""))}`,
    );
  },
  editGoal: ({ id }) => openGoal(find("goals", id)),
  delGoal: ({ id }) => confirmDel("goals", id, "Xóa mục tiêu này?"),
  depGoal: ({ id }) =>
    form(
      "dep",
      `Nạp / rút · ${esc(find("goals", id).name)}`,
      { id },
      lab(
        "Số tiền (nhập số âm để rút)",
        inp("amount", "", 'type="number" step="any" required autofocus'),
      ),
    ),
  editAsset: ({ id }) => openAsset(find("assets", id)),
  delAsset: ({ id }) => confirmDel("assets", id, "Xóa tài sản này?"),
  delRate: ({ id }) => confirmDel("exchangeRates", id, "Xóa tỷ giá này?"),
  fxRefresh: async () => {
    if (!navigator.onLine)
      return toast("Đang offline — không thể cập nhật tỷ giá");
    const cs = usedCurrencies();
    if (!cs.length) return toast(`Bạn chưa dùng đồng tiền nào khác ${base()}`);
    toast("Đang cập nhật tỷ giá…");
    const n = await refreshRates(true),
      manual = cs.filter((c) => rateDoc(c, today())?.source === "manual");
    render();
    toast(
      n
        ? `Đã cập nhật ${n} tỷ giá`
        : manual.length
          ? "Tỷ giá hôm nay đang nhập thủ công — xóa để dùng tự động"
          : "Không lấy được tỷ giá, hãy thử lại sau",
    );
  },
  fxFill: async () => {
    if (!navigator.onLine) return toast("Đang offline — không thể lấy tỷ giá");
    toast("Đang lấy tỷ giá còn thiếu…");
    const n = await fillMissingRates();
    render();
    toast(
      n
        ? `Đã bổ sung ${n} tỷ giá`
        : "Không lấy được tỷ giá (ngày quá cũ hoặc lỗi mạng). Hãy nhập thủ công.",
    );
  },
  csv: () => {
    const cell = (c) => {
      let s = String(c ?? "");
      if (typeof c === "string" && /^[=+\-@\t\r]/.test(s)) s = "'" + s;
      return `"${s.replace(/"/g, '""')}"`;
    };
    const rows = [
      [
        "Ngày",
        "Loại",
        "Danh mục",
        "Tài khoản",
        "Tài khoản nhận",
        "Phương thức",
        "Số tiền",
        "Tiền tệ",
        `Quy đổi (${base()})`,
        "Ghi chú",
      ],
      ...inMonth()
        .sort((a, b) => a.date.localeCompare(b.date))
        .map((t) => [
          t.date,
          TYPES[t.type],
          find("categories", t.category)?.name || "",
          find("accounts", t.account)?.name || "",
          find("accounts", t.toAccount)?.name || "",
          t.type === "transfer" ? tMethod(t) : t.method || "",
          t.amount,
          txCur(t),
          t.type === "transfer" || txBase(t) == null
            ? ""
            : Math.round(txBase(t) * 100) / 100,
          t.note || "",
        ]),
    ];
    save(
      `giao-dich-${S.period}.csv`,
      "\ufeff" + rows.map((r) => r.map(cell).join(",")).join("\n"),
      "text/csv",
    );
    toast("Đã xuất CSV");
  },
  export: async () => {
    const data = {
      app: APP,
      version: VER,
      exportedAt: new Date().toISOString(),
    };
    for (const k of [...KEYS, "settings"]) data[k] = await all(k);
    save(
      `moneytome-${today()}.json`,
      JSON.stringify(data, null, 2),
      "application/json",
    );
    toast("Đã xuất bản sao lưu");
  },
  logout: async () => {
    await logout();
    location.reload();
  },
  clear: async () => {
    if (
      confirm(
        "Xóa toàn bộ dữ liệu MoneyToMe của tài khoản này trên Firebase? Không thể hoàn tác.",
      )
    ) {
      await clearAll();
      await load();
      toast("Đã xóa dữ liệu");
    }
  },
};
document.addEventListener("click", (e) => {
  const el = e.target.closest("[data-act]");
  if (el) return void ACT[el.dataset.act]?.(el.dataset, el);
  if (e.target.id === "sheet") closeSheet();
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") closeSheet();
});
document.addEventListener("submit", async (e) => {
  const f = e.target.closest("form[data-form]");
  if (!f) return;
  e.preventDefault();
  try {
    const r = await FORMS[f.dataset.form](Object.fromEntries(new FormData(f)));
    if (r?.err) return toast(r.err);
    closeSheet();
    await load();
    toast(r || "Đã lưu");
  } catch (err) {
    console.error(err);
    toast("Có lỗi khi lưu, vui lòng thử lại");
  }
});
document.addEventListener("input", (e) => {
  const t = e.target;
  if (t.id === "q") {
    S.f.q = t.value;
    $("#txList").innerHTML = txGroups();
  }
  if (t.name === "amount" && t.closest("[data-form=tx]")) {
    prevAmt();
    const x = $("#sheetBody [name=toAmount]");
    if (x?.dataset.auto === "1" && +t.dataset.ratio)
      x.value = rnd(t.value * t.dataset.ratio, x.dataset.cur);
  }
  if (t.name === "toAmount") t.dataset.auto = "0";
});
document.addEventListener("change", async (e) => {
  const t = e.target,
    f = t.form;
  if (t.id === "ft") {
    S.f.type = t.value;
    $("#txList").innerHTML = txGroups();
  }
  if (t.id === "base") {
    S.settings.baseCurrency = t.value;
    await put("settings", { id: "preferences", ...S.settings });
    await load();
    toast("Đã đổi đồng tiền cơ sở");
  }
  if (
    f?.dataset.form === "tx" &&
    ["type", "tkind", "account", "toAccount", "date"].includes(t.name)
  ) {
    const x = Object.fromEntries(new FormData(f));
    if (t.name !== "date") delete x.toAmount;
    openTx(x);
  }
  if (t.id === "importFile") importBackup(t);
});
async function importBackup(t) {
  const file = t.files?.[0];
  if (!file) return;
  try {
    const d = JSON.parse(await file.text());
    if (
      d.app !== APP ||
      !Array.isArray(d.transactions) ||
      !Array.isArray(d.accounts)
    )
      throw Error("File không đúng định dạng MoneyToMe");
    if (
      !confirm(
        "Nhập bản sao lưu sẽ thay thế toàn bộ dữ liệu hiện tại. Tiếp tục?",
      )
    )
      return;
    await replaceAll(d);
    await load();
    toast("Đã phục hồi dữ liệu");
  } catch (err) {
    alert(`Không thể nhập dữ liệu: ${err.message}`);
  }
  t.value = "";
}

/* ---------- Shell ---------- */
const applyTheme = () => {
  const t = S.settings.theme || "auto",
    dark =
      t === "dark" ||
      (t === "auto" && matchMedia("(prefers-color-scheme:dark)").matches);
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  $("meta[name=theme-color]").content = dark ? "#0a101b" : "#eef1f6";
};
matchMedia("(prefers-color-scheme:dark)").addEventListener(
  "change",
  applyTheme,
);
let last;
function render() {
  const p = S.page;
  $("#title").textContent = NAV.find((n) => n[0] === p)[2];
  $("#today").textContent = new Date().toLocaleDateString("vi-VN", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
  $("#view").innerHTML = V[p]();
  document
    .querySelectorAll(".side [data-p],.tabs [data-p]")
    .forEach((b) =>
      b.classList.toggle(
        "on",
        b.dataset.p === p || (b.dataset.p === "more" && !MAIN.includes(p)),
      ),
    );
  if (last !== p) scrollTo(0, 0);
  last = p;
}
function route() {
  const p = (location.hash.match(/^#\/(\w+)/) || [])[1];
  S.page = V[p] ? p : "dashboard";
  render();
}
async function load() {
  for (const k of KEYS) S[k] = await all(k);
  const saved = (await all("settings")).find((x) => x.id === "preferences");
  S.settings = { baseCurrency: "VND", theme: "auto", ...saved };
  for (const a of S.accounts)
    if (a.openingBalance === undefined) {
      let l = 0;
      for (const t of S.transactions) {
        if (t.account === a.id) {
          if (t.type === "income") l += +t.amount;
          else l -= +t.amount;
        }
        if (t.type === "transfer" && t.toAccount === a.id) l += +t.amount;
      }
      a.openingBalance = Number(a.balance || 0) - l;
      a.currency = a.currency || "VND";
      await put("accounts", a);
    }
  if (!S.settings.seeded && navigator.onLine) {
    if (!S.accounts.length) {
      for (const [id, name, type] of [
        ["acc-cash", "Tiền mặt", "cash"],
        ["acc-bank", "Ngân hàng", "bank"],
      ])
        await put("accounts", {
          id,
          name,
          type,
          currency: base(),
          openingBalance: 0,
          createdAt: new Date().toISOString(),
        });
      S.accounts = await all("accounts");
    }
    if (!S.categories.length) {
      let i = 0;
      for (const [name, type, icon] of DEFCATS)
        await put("categories", { id: `cat-${i++}`, name, type, icon });
      S.categories = await all("categories");
    }
    S.settings.seeded = true;
    await put("settings", { id: "preferences", ...S.settings });
  }
  applyTheme();
  render();
  refreshRates()
    .then((n) => {
      if (n) render();
    })
    .catch(() => {});
}
$("#side").innerHTML =
  `<div class="brand"><i>M</i>MoneyToMe</div><nav>${NAV.map(([p, i, l]) => `<button data-act="nav" data-p="${p}"><span>${i}</span>${l}</button>`).join("")}</nav><div class="foot2">☁️ Đồng bộ Firebase<br><span id="who"></span></div>`;
const tab = ([p, i, l]) =>
  `<button data-act="nav" data-p="${p}"><span>${i}</span><small>${l}</small></button>`;
$("#tabs").innerHTML =
  NAV.slice(0, 2).map(tab).join("") +
  '<button class="fab" data-act="addTx" aria-label="Thêm giao dịch">+</button>' +
  tab(NAV[2]) +
  '<button data-act="more" data-p="more"><span>☰</span><small>Thêm</small></button>';
addEventListener("hashchange", () => {
  if (S.accounts.length) route();
});
if ("serviceWorker" in navigator) {
  let refreshing = false;
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (refreshing) return;
    refreshing = true;
    location.reload();
  });
  addEventListener("load", () => {
    navigator.serviceWorker
      .register("./sw.js?v=20261212", { updateViaCache: "none" })
      .then((registration) => registration.update())
      .catch(() => {});
  });
}
addEventListener("offline", () =>
  toast("Đang offline — thay đổi được lưu tạm và tự đồng bộ khi có mạng"),
);
addEventListener("online", () => {
  toast("Đã có mạng — đang đồng bộ");
  refreshRates()
    .then((n) => {
      if (n) render();
    })
    .catch(() => {});
});
watchAuth(async (user) => {
  $("#who").textContent = user.email || "";
  try {
    await load();
    route();
  } catch (err) {
    console.error(err);
    toast("Không thể tải dữ liệu từ Firebase");
  }
});
