// Tỷ giá thực tế (không cần API key, hỗ trợ VND):
//  • Hôm nay  : open.er-api.com (ExchangeRate-API, cập nhật mỗi ngày) → dự phòng currency-api
//  • Ngày cũ  : currency-api qua jsDelivr → dự phòng Cloudflare Pages (dữ liệu từ 03/2024)
// Đây là tỷ giá thị trường (mid-market), không phải giá mua/bán của từng ngân hàng.
const TIMEOUT = 6000;
export const SOURCES = {
  "er-api": {
    name: "ExchangeRate-API",
    url: "https://www.exchangerate-api.com",
  },
  "currency-api": {
    name: "currency-api",
    url: "https://github.com/fawazahmed0/exchange-api",
  },
};
async function getJSON(url) {
  const c = new AbortController(),
    t = setTimeout(() => c.abort(), TIMEOUT);
  try {
    const r = await fetch(url, { signal: c.signal, cache: "no-store" });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return await r.json();
  } finally {
    clearTimeout(t);
  }
}
const pos = (n) => (typeof n === "number" && isFinite(n) && n > 0 ? n : null);

async function viaErApi(from, to) {
  const j = await getJSON(`https://open.er-api.com/v6/latest/${from}`);
  if (j?.result !== "success") throw new Error("er-api");
  const r = pos(j.rates?.[to]);
  if (!r) throw new Error("no rate");
  return { rate: r, asOf: j.time_last_update_utc, source: "er-api" };
}
async function viaCurrencyApi(from, to, date) {
  const f = from.toLowerCase(),
    t = to.toLowerCase(),
    d = date || "latest";
  for (const u of [
    `https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@${d}/v1/currencies/${f}.min.json`,
    `https://${d}.currency-api.pages.dev/v1/currencies/${f}.json`,
  ]) {
    try {
      const j = await getJSON(u),
        r = pos(j?.[f]?.[t]);
      if (r) return { rate: r, asOf: j.date, source: "currency-api" };
    } catch {}
  }
  throw new Error("currency-api");
}
// Trả về { rate, asOf, source } với 1 {from} = rate {to}; null nếu không lấy được.
export async function fetchRate(from, to, date, today) {
  if (from === to) return { rate: 1, source: "base" };
  const isToday = !date || date >= today;
  try {
    if (isToday) {
      try {
        return await viaErApi(from, to);
      } catch {
        return await viaCurrencyApi(from, to, "latest");
      }
    }
    return await viaCurrencyApi(from, to, date);
  } catch {
    return null;
  }
}
