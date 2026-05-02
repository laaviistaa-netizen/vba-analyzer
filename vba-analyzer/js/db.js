const DB_NAME = 'SA_Enterprise_DB', STORE_NAME = 'vba_store';
function initDB() {
    return new Promise((res, rej) => {
        let r = indexedDB.open(DB_NAME, 1);
        r.onupgradeneeded = e => { let db = e.target.result; if (!db.objectStoreNames.contains(STORE_NAME)) db.createObjectStore(STORE_NAME); };
        r.onsuccess = () => res(r.result);
        r.onerror = () => rej(r.error);
    });
}
async function setDB(key, val) { try { let db = await initDB(); return new Promise((res,rej) => { let tx = db.transaction(STORE_NAME,'readwrite'); tx.objectStore(STORE_NAME).put(val, key); tx.oncomplete = res; tx.onerror = rej; }); } catch(e) { console.error(e); } }
async function getDB(key) { try { let db = await initDB(); return new Promise((res,rej) => { let tx = db.transaction(STORE_NAME,'readonly'); let r = tx.objectStore(STORE_NAME).get(key); r.onsuccess = () => res(r.result); r.onerror = rej; }); } catch(e) { return null; } }
