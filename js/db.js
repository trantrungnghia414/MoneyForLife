const DB_NAME='MoneyForLifeDB',DB_VERSION=1;
let connection;
export function db(){if(connection)return connection;connection=new Promise((resolve,reject)=>{const req=indexedDB.open(DB_NAME,DB_VERSION);req.onupgradeneeded=()=>{const d=req.result;for(const store of ['transactions','accounts','budgets','categories','debts','goals','assets'])if(!d.objectStoreNames.contains(store))d.createObjectStore(store,{keyPath:'id'});};req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error)});return connection}
export async function all(store){const d=await db();return new Promise((res,rej)=>{const r=d.transaction(store).objectStore(store).getAll();r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)})}
export async function put(store,value){const d=await db();return new Promise((res,rej)=>{const r=d.transaction(store,'readwrite').objectStore(store).put(value);r.onsuccess=()=>res(value);r.onerror=()=>rej(r.error)})}
export async function remove(store,id){const d=await db();return new Promise((res,rej)=>{const r=d.transaction(store,'readwrite').objectStore(store).delete(id);r.onsuccess=()=>res();r.onerror=()=>rej(r.error)})}
export async function clearAll(){const d=await db();for(const s of d.objectStoreNames)await new Promise((res,rej)=>{const r=d.transaction(s,'readwrite').objectStore(s).clear();r.onsuccess=res;r.onerror=rej})}
