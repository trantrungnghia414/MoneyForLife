// Tầng dữ liệu Firestore — giữ nguyên API (all/get/put/remove/replaceAll/clearAll)
// Đường dẫn: users/{uid}/{store}/{id}
import { fs, auth } from "./firebase.js";
import {
  collection,
  doc,
  getDoc,
  getDocs,
  getDocsFromCache,
  setDoc,
  deleteDoc,
  writeBatch,
} from "https://www.gstatic.com/firebasejs/11.0.2/firebase-firestore.js";

const STORES = [
  "transactions",
  "accounts",
  "categories",
  "budgets",
  "debts",
  "goals",
  "assets",
  "settings",
  "exchangeRates",
];
const uid = () => {
  const u = auth.currentUser;
  if (!u) throw new Error("Chưa đăng nhập");
  return u.uid;
};
const col = (s) => collection(fs, "users", uid(), s);
const ref = (s, id) => doc(fs, "users", uid(), s, String(id));
const clean = (v) => JSON.parse(JSON.stringify(v)); // Firestore không nhận undefined
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// Offline: lệnh ghi được xếp hàng và tự đồng bộ sau, không chờ. Online: chờ server xác nhận
// tối đa 10 giây (mạng chập chờn thì không treo giao diện; lỗi quyền vẫn được báo ngay).
const settle = (p) => {
  p.catch(() => {});
  return navigator.onLine ? Promise.race([p, sleep(10000)]) : Promise.resolve();
};
const NET_ERR = ["unavailable", "deadline-exceeded", "failed-precondition"];

export async function all(store) {
  const q = col(store);
  let snap;
  try {
    snap = await (navigator.onLine ? getDocs(q) : getDocsFromCache(q));
  } catch (e) {
    if (navigator.onLine && !NET_ERR.includes(e.code)) throw e;
    snap = await getDocsFromCache(q);
  }
  return snap.docs.map((d) => d.data());
}
export async function get(store, id) {
  const s = await getDoc(ref(store, id));
  return s.exists() ? s.data() : undefined;
}
export async function put(store, value) {
  const v = clean(value);
  await settle(setDoc(ref(store, v.id), v));
  return value;
}
export async function remove(store, id) {
  await settle(deleteDoc(ref(store, id)));
}

async function commit(ops) {
  for (let i = 0; i < ops.length; i += 400) {
    // giới hạn 500 thao tác/batch
    const b = writeBatch(fs);
    for (const f of ops.slice(i, i + 400)) f(b);
    await settle(b.commit());
  }
}
export async function replaceAll(data) {
  const ops = [];
  for (const name of STORES) {
    const items = (data[name] || [])
      .filter((x) => x && x.id != null)
      .map(clean);
    const keep = new Set(items.map((x) => String(x.id)));
    const snap = await getDocs(col(name));
    snap.forEach((d) => {
      if (!keep.has(d.id)) ops.push((b) => b.delete(d.ref));
    });
    for (const it of items) ops.push((b) => b.set(ref(name, it.id), it));
  }
  await commit(ops);
}
export async function clearAll() {
  const ops = [];
  for (const name of STORES) {
    const snap = await getDocs(col(name));
    snap.forEach((d) => ops.push((b) => b.delete(d.ref)));
  }
  await commit(ops);
}
