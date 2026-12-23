// Exercise production TS against real on-disk SQLite. Only the Expo bindings and network are substituted.
const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const { DatabaseSync } = require('node:sqlite');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
const root = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'tripare-test-'));
let sql;
function open() {
  sql = new DatabaseSync(path.join(root, 'test.db'));
  return {
    execAsync: async statement => sql.exec(statement),
    runAsync: async (q,...args) => sql.prepare(q).run(...args),
    getAllAsync: async (q,...args) => sql.prepare(q).all(...args),
    getFirstAsync: async (q,...args) => sql.prepare(q).get(...args),
    prepareAsync: async q => {
      const stmt = sql.prepare(q);
      return { executeAsync: async (...args) => stmt.run(...args), finalizeAsync: async () => {} };
    },
    async withExclusiveTransactionAsync(fn) {
      sql.exec('BEGIN EXCLUSIVE');
      try { await fn(this); sql.exec('COMMIT'); }
      catch (error) { sql.exec('ROLLBACK'); throw error; }
    },
  };
}
class Directory {
  constructor(base,name) { this.uri = path.join(base,name); }
  get exists() { return fs.existsSync(this.uri); }
  create() { fs.mkdirSync(this.uri); }
  list() { return fs.readdirSync(this.uri).map(name => new File(this,name)); }
}
class File {
  constructor(dir,name) { this.name = name; this.uri = path.join(dir.uri,name); }
  get exists() { return fs.existsSync(this.uri); }
  get size() { return fs.statSync(this.uri).size; }
  create() { fs.writeFileSync(this.uri,''); }
  write(data) { fs.writeFileSync(this.uri,data); }
  delete() { fs.unlinkSync(this.uri); }
}
const modules = new Map();
function load(file) {
  if (modules.has(file)) return modules.get(file);
  const code = ts.transpile(fs.readFileSync(file+'.ts','utf8'), {
    module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022,
  });
  const exports = {};
  new Function('exports','require',code)(exports, key => {
    if (key === 'expo-sqlite') return { openDatabaseAsync: async () => open() };
    if (key === 'expo-file-system') return { Directory, File, Paths: { document: root } };
    return load(path.resolve(path.dirname(file),key));
  });
  modules.set(file,exports);
  return exports;
}
const use = name => load(path.resolve(__dirname,'..',name));
const originalFetch = global.fetch;
after(() => { global.fetch = originalFetch; sql?.close(); fs.rmSync(root,{recursive:true,force:true}); });
function page(n) {
  return { data: Array.from({length:n===6?43:48},(_,i) => ({
    id: String((n-1)*48+i), type: 'breed', attributes: { name: 'Breed '+n+' '+i,
      images: [null,{thumb:'https://example.org/photo'}], other_names: ['Pup'],
      traits: {good_with_dogs:5, temperament:['Alert']}, male_weight:{min:10,max:20} },
  })), meta:{pagination:{current:n,last:6,records:283}} };
}
function mock(modify = () => {}) {
  let count = 0;
  global.fetch = async url => {
    const params = new URL(url).searchParams;
    assert.equal(params.get('page[size]'),'48');
    const n = Number(params.get('page[number]'));
    count++;
    const p = page(n);
    modify(p,n);
    return Response.json(p);
  };
  return () => count;
}
const loadPage = (n, offline = false) => use('api/syncService').loadPage(n, offline);
const cache = (n = 1) => use('db/breedRepository').readCache(n);
async function start() {
  await cache();
  sql.exec('DELETE FROM breeds; DELETE FROM sync_metadata');
  const requests = mock();
  await loadPage(1);
  return requests;
}

test('initial request stores only 48, one additional tap stores 48 more', async () => {
  const requests = await start();
  const first = await cache();
  assert.equal(requests(), 1);
  assert.equal(first.cached, 48);
  assert.equal(first.total, 283);
  assert.ok(first.synced);
  await Promise.all([loadPage(2), loadPage(2)]);
  assert.equal(requests(), 2);
  assert.equal((await cache()).cached, 96);
  assert.equal((await cache(2)).breeds[0].id, '48');
  assert.equal((await cache()).synced, first.synced);
});

test('restart reads only page one and allows saved pages offline', async () => {
  const requests = await start();
  await loadPage(2);
  sql.close(); modules.clear();
  const first = await cache();
  assert.equal(first.breeds.length, 48);
  assert.equal(first.cached, 96);
  assert.equal((await loadPage(2,true)).breeds.length, 48);
  await assert.rejects(loadPage(3,true), /Connect/);
  await loadPage(2);
  assert.equal(requests(), 2);
  assert.equal(first.breeds[0].attributes.images.length, 1);
  assert.ok(use('store/search').matches(first.breeds[0],'pup',{ Size:['Medium'], 'Score 4+':['dogs'] }));
  assert.equal(use('store/search').matches(first.breeds[0],'pup',{ Size:['Giant'] }),false);
});

test('bad pages cannot skip ahead, trigger bulk fallback or alter cached rows', async () => {
  await start();
  const before = await cache();
  await assert.rejects(loadPage(3));
  for (const change of [p=>p.data.pop(), p=>p.data[0].id='0', p=>p.data[0].id='49',
      p=>p.meta.pagination.records++, p=>delete p.meta.pagination.last, p=>p.meta.pagination.current++]) {
    const requests = mock(change);
    await assert.rejects(loadPage(2));
    assert.equal(requests(), 1);
    assert.deepEqual(await cache(), before);
  }
  mock();
  assert.equal((await loadPage(2)).cached, 96);
});

test('failed page write rolls back partial inserts and can be retried', async () => {
  await start();
  const before = await cache();
  sql.exec("CREATE TRIGGER fault BEFORE INSERT ON breeds WHEN NEW.id='65' BEGIN SELECT RAISE(ABORT,'full'); END");
  try { await assert.rejects(loadPage(2), /full/); }
  finally { sql.exec('DROP TRIGGER fault'); }
  assert.deepEqual(await cache(), before);
  assert.equal((await loadPage(2)).cached, 96);
});

test('final page omits last and next, no seventh request', async () => {
  await start();
  const requests = mock((p,n) => { if (n === 6) delete p.meta.pagination.last; });
  for (let i=2; i<=6; i++) {
    const result = await loadPage(i);
    assert.equal(result.cached, Math.min(283, i*48));
    assert.equal(result.breeds.length, i===6 ? 43 : 48);
    assert.equal(requests(), i-1);
  }
  await assert.rejects(loadPage(7), /All breeds loaded/);
  assert.equal(requests(), 5);
  assert.equal((await cache()).breeds.length, 48);
});

test('refresh only requests page one and preserves compatible saved pages', async () => {
  await start();
  const second = await loadPage(2);
  const requests = mock(p => { p.data[0].attributes.name='Updated'; });
  const first = await loadPage(1);
  assert.equal(first.cached, 96);
  assert.equal(first.breeds[0].attributes.name, 'Updated');
  assert.deepEqual((await loadPage(2)).breeds, second.breeds);
  assert.equal(requests(), 1);
});

test('corruption preserves healthy rows and marks first page stale', async () => {
  await start();
  sql.exec("UPDATE breeds SET breed_data='{' WHERE id='20'");
  const c = await cache();
  assert.equal(c.breeds.length,47); assert.equal(c.synced,null);
  await loadPage(1);
  assert.equal((await cache()).breeds.length,48);
});

test('transient errors retry, permanent errors stop', async () => {
  const {fetchJsonWithRetry} = use('api/client');
  let n=0;
  global.fetch=async()=>++n===1 ? new Response('',{status:503}):Response.json({ok:true});
  await fetchJsonWithRetry('/test',{baseDelayMs:0}); assert.equal(n,2);
  global.fetch=async()=>{ n++;return new Response('',{status:404}); };
  await assert.rejects(fetchJsonWithRetry('/test'),/404/); assert.equal(n,3);
});
test('photo requests coalesce, survive restart, enforce LRU and tolerate missing files', async () => {
  const photos=use('api/photos');
  let calls=0;
  global.fetch=async()=>{calls++;return new Response(new Uint8Array(1024*1024),{headers:{'Content-Type':'image/jpeg'}});};
  const [uri] = await Promise.all([photos.getPhoto('a',true),photos.getPhoto('a',true)]);
  assert.equal(calls,1);
  sql.close(); modules.clear();
  const {localPhoto,getPhoto}=use('api/photos');
  assert.equal(await localPhoto('a'),uri);
  sql.exec("UPDATE image_cache SET last_accessed=0 WHERE url='a'");
  for(let i=0;i<24;i++) await getPhoto('photo'+i,true);
  assert.equal(await localPhoto('a'),undefined);
  assert.equal(fs.existsSync(uri),false);
  fs.unlinkSync(await localPhoto('photo23'));
  assert.equal(await localPhoto('photo23'),undefined);
});
