const DB_NAME = 'MoneyForLifeDB';
const DB_VERSION = 2;
const STORES = ['transactions','accounts','categories','budgets','debts','goals','assets','settings','exchangeRates'];
let connection;
export function db(){
  if(connection) return connection;
  connection = new Promise((resolve,reject)=>{
    const request=indexedDB.open(DB_NAME,DB_VERSION);
    request.onupgradeneeded=()=>{
      const database=request.result;
      for(const name of STORES){
        if(!database.objectStoreNames.contains(name)) database.createObjectStore(name,{keyPath:'id'});
      }
      // V1 stores are retained and upgraded in place; existing records are not deleted.
    };
    request.onsuccess=()=>{const database=request.result;database.onversionchange=()=>database.close();resolve(database)};
    request.onerror=()=>reject(request.error);
  });
  return connection;
}
export async function all(store){const d=await db();return new Promise((resolve,reject)=>{const r=d.transaction(store,'readonly').objectStore(store).getAll();r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)})}
export async function get(store,id){const d=await db();return new Promise((resolve,reject)=>{const r=d.transaction(store,'readonly').objectStore(store).get(id);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)})}
export async function put(store,value){const d=await db();return new Promise((resolve,reject)=>{const r=d.transaction(store,'readwrite').objectStore(store).put(value);r.onsuccess=()=>resolve(value);r.onerror=()=>reject(r.error)})}
export async function remove(store,id){const d=await db();return new Promise((resolve,reject)=>{const r=d.transaction(store,'readwrite').objectStore(store).delete(id);r.onsuccess=()=>resolve();r.onerror=()=>reject(r.error)})}
export async function replaceAll(data){
  const d=await db();
  return new Promise((resolve,reject)=>{
    const tx=d.transaction(STORES,'readwrite');
    for(const name of STORES){const store=tx.objectStore(name);store.clear();for(const item of (data[name]||[]))store.put(item)}
    tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error);
  });
}
export async function clearAll(){const d=await db();return new Promise((resolve,reject)=>{const tx=d.transaction(STORES,'readwrite');for(const name of STORES)tx.objectStore(name).clear();tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error)})}
