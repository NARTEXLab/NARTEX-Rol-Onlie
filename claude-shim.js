/* Nartex Rol Online - capa que sustituye a window.claude (artefactos de Claude) usando Supabase.
   Expone window.claude.use(nombre) con: db, user, sample, room, assets (y null para tts/dictation/downloads). */
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.4';
const CFG = window.NARTEX_CONFIG;
const sb = createClient(CFG.url, CFG.key, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false }, realtime: { params: { eventsPerSecond: 20 } } });
window.__sb = sb;

/* ---------- inicio de sesion ---------- */
const CSS = `#nxAuth{position:fixed;inset:0;z-index:99999;background:#14201a;color:#f2ead3;display:flex;align-items:center;justify-content:center;font:16px system-ui,sans-serif}
#nxAuth form{width:min(92vw,360px);display:flex;flex-direction:column;gap:10px;padding:22px;border:1px solid #c9a24a;border-radius:12px;background:#1b2b22}
#nxAuth h1{margin:0 0 4px;font:700 24px Cinzel,serif;color:#e0b95a;text-align:center}
#nxAuth input,#nxAuth button{font:inherit;padding:11px;border-radius:8px;border:1px solid #4a5d50;background:#0f1914;color:inherit}
#nxAuth button.p{background:#a3262b;border-color:#a3262b;font-weight:700;cursor:pointer}#nxAuth a{color:#e0b95a;text-align:center;cursor:pointer;font-size:14px}#nxAuth .e{color:#ff9a8a;font-size:14px;min-height:18px}`;
function askLogin() {
  return new Promise(res => {
    const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
    const d = document.createElement('div'); d.id = 'nxAuth';
    let reg = false;
    const draw = () => {
      d.innerHTML = `<form><h1>Nartex Rol Online</h1><div style="text-align:center;font-size:14px;opacity:.8">${reg ? 'Crea tu cuenta' : 'Entra para jugar'}</div>
      ${reg ? '<input name=n placeholder="Tu nombre de jugador" autocomplete=nickname maxlength=30>' : ''}
      <input name=e type=email placeholder="Correo" autocomplete=email required><input name=p type=password placeholder="Contraseña (mín. 6)" autocomplete="${reg ? 'new-password' : 'current-password'}" required minlength=6>
      <div class=e></div><button class=p>${reg ? 'Crear cuenta' : 'Entrar'}</button><a>${reg ? 'Ya tengo cuenta' : 'No tengo cuenta: registrarme'}</a></form>`;
      d.querySelector('a').onclick = () => { reg = !reg; draw(); };
      d.querySelector('form').onsubmit = async ev => {
        ev.preventDefault(); const f = ev.target, er = f.querySelector('.e'), b = f.querySelector('button'); er.textContent = ''; b.disabled = true;
        try {
          const email = f.e.value.trim(), password = f.p.value;
          if (reg) {
            const { data, error } = await sb.auth.signUp({ email, password, options: { data: { name: (f.n?.value || '').trim() } } });
            if (error) throw error;
            if (!data.session) { er.style.color = '#e0b95a'; er.textContent = 'Revisa tu correo para confirmar la cuenta y vuelve a entrar.'; b.disabled = false; return; }
          } else { const { error } = await sb.auth.signInWithPassword({ email, password }); if (error) throw error; }
          d.remove(); res();
        } catch (e) { const m = String(e.message || e); er.style.color = '#ff9a8a'; er.textContent = /Invalid login/i.test(m) ? 'Correo o contraseña incorrectos.' : /already/i.test(m) ? 'Ese correo ya tiene cuenta.' : m; b.disabled = false; }
      };
    };
    draw(); document.body.appendChild(d);
  });
}
let ready = null;
function ensureSession() {
  return ready || (ready = (async () => {
    const { data } = await sb.auth.getSession();
    if (!data.session) await askLogin();
    return (await sb.auth.getSession()).data.session;
  })());
}

/* ---------- base de datos tipo Firestore sobre la tabla docs ---------- */
const clean = v => JSON.parse(JSON.stringify(v, (k, x) => x === undefined ? null : x));
const parentOf = p => p.includes('/') ? p.slice(0, p.lastIndexOf('/')) : '';
const snapDoc = (path, data) => ({ id: path.slice(path.lastIndexOf('/') + 1), exists: data != null, data: () => data });
const rowDoc = r => ({ id: r.path.slice(r.path.lastIndexOf('/') + 1), data: () => r.data, exists: true });
const subs = new Map(); let chanN = 0;
function listen(filter, onEvent) {
  const ch = sb.channel('docs' + (++chanN) + Math.random().toString(36).slice(2, 6)).on('postgres_changes', { event: '*', schema: 'public', table: 'docs', filter }, p => onEvent(p)).subscribe();
  return () => { try { sb.removeChannel(ch); } catch (e) {} };
}
/* Supabase no manda los DELETE a los canales con filtro: un canal global de borrados + aviso local */
const liveSnaps = new Set(); let delChan = null;
function dropLive(path) { for (const l of liveSnaps) if (l.map.delete(path)) l.push(); }
function ensureDelChan() { if (delChan) return; delChan = sb.channel('docs-del' + Math.random().toString(36).slice(2, 6)).on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'docs' }, p => { const k = p.old && p.old.path; if (k) dropLive(k); }).subscribe(); }
function docRef(path) {
  return {
    path,
    async get() { const { data, error } = await sb.from('docs').select('data').eq('path', path).maybeSingle(); if (error) throw error; return snapDoc(path, data ? data.data : null); },
    async set(d) { const { error } = await sb.from('docs').upsert({ path, parent: parentOf(path), data: clean(d), updated_at: new Date().toISOString() }); if (error) throw error; },
    async update(d) {
      const { data, error } = await sb.from('docs').select('data').eq('path', path).maybeSingle(); if (error) throw error;
      if (!data) throw Object.assign(new Error('not_found'), { code: 'not_found' });
      const m = Object.assign({}, data.data, clean(d)); for (const k of Object.keys(m)) if (m[k] === null && d[k] === undefined) { /* conserva */ }
      const { error: e2 } = await sb.from('docs').update({ data: m, updated_at: new Date().toISOString() }).eq('path', path); if (e2) throw e2;
    },
    async delete() { const { error } = await sb.from('docs').delete().eq('path', path); if (error) throw error; dropLive(path); },
    collection(n) { return colRef(path + '/' + n); },
    onSnapshot(cb, errCb) {
      let cur = null, dead = false;
      const push = () => { if (!dead) try { cb(snapDoc(path, cur)); } catch (e) { console.error(e); } };
      this.get().then(s => { cur = s.exists ? s.data() : null; push(); }).catch(e => errCb && errCb(e));
      const off = listen('path=eq.' + path, p => { cur = p.eventType === 'DELETE' ? null : p.new.data; push(); });
      return () => { dead = true; off(); };
    }
  };
}
function colRef(path, q = {}) {
  const self = {
    path,
    doc(id) { return docRef(path + '/' + id); },
    orderBy(f, dir) { return colRef(path, Object.assign({}, q, { ord: [f, dir || 'asc'] })); },
    limit(n) { return colRef(path, Object.assign({}, q, { lim: n })); },
    async add(d) { const id = crypto.randomUUID().replace(/-/g, '').slice(0, 20); await docRef(path + '/' + id).set(d); return docRef(path + '/' + id); },
    _fin(rows) {
      let r = rows.slice();
      if (q.ord) { const [f, dir] = q.ord; r.sort((a, b) => { const x = a.data[f], y = b.data[f]; return (x > y ? 1 : x < y ? -1 : 0) * (dir === 'desc' ? -1 : 1); }); }
      if (q.lim) r = r.slice(0, q.lim);
      const docs = r.map(rowDoc); return { docs, size: docs.length, empty: !docs.length, forEach: f => docs.forEach(f) };
    },
    async _load() { let all = [], from = 0; for (;;) { const { data, error } = await sb.from('docs').select('path,data').eq('parent', path).range(from, from + 999); if (error) throw error; all = all.concat(data); if (data.length < 1000) break; from += 1000; } return all; },
    async get() { return self._fin(await self._load()); },
    onSnapshot(cb, errCb) {
      const map = new Map(); let dead = false, t = 0;
      const push = () => { if (dead || t) return; t = setTimeout(() => { t = 0; if (!dead) try { cb(self._fin([...map.values()])); } catch (e) { console.error(e); } }, 30); };
      const live = { map, push: () => push() }; liveSnaps.add(live); ensureDelChan();
      const off = listen('parent=eq.' + path, p => { if (p.eventType === 'DELETE') map.delete(p.old.path); else map.set(p.new.path, { path: p.new.path, data: p.new.data }); push(); });
      self._load().then(rows => { for (const r of rows) if (!map.has(r.path)) map.set(r.path, r); if (!dead) try { cb(self._fin([...map.values()])); } catch (e) { console.error(e); } }).catch(e => errCb && errCb(e));
      return () => { dead = true; liveSnaps.delete(live); off(); };
    }
  };
  return self;
}
const db = { doc: docRef, collection: colRef };

/* ---------- usuario ---------- */
const profCache = {};
async function myProfile() { const s = (await sb.auth.getSession()).data.session; const { data } = await sb.from('profiles').select('*').eq('id', s.user.id).maybeSingle(); return data || { id: s.user.id, name: 'Jugador', is_admin: false }; }
const user = {
  async id() { return (await sb.auth.getSession()).data.session.user.id; },
  async isOwner() { return !!(await myProfile()).is_admin; },
  async canEdit() { return !!(await myProfile()).is_admin; },
  async can() { return true; },
  async profiles(ids) {
    const need = ids.filter(i => !profCache[i]); if (need.length) { const { data } = await sb.from('profiles').select('id,name').in('id', need); for (const p of data || []) profCache[p.id] = { name: p.name }; }
    const o = {}; for (const i of ids) o[i] = profCache[i] || { name: 'Jugador' }; return o;
  },
  async setName(name) { const id = await this.id(); await sb.from('profiles').update({ name }).eq('id', id); profCache[id] = { name }; },
  async signOut() { await sb.auth.signOut(); location.reload(); }
};

/* ---------- sala (mensajes efimeros) ---------- */
const handlers = {}; let roomCh = null;
function roomChan() {
  if (roomCh) return roomCh;
  roomCh = sb.channel('nartex-room', { config: { broadcast: { self: false } } });
  roomCh.on('broadcast', { event: '*' }, m => { for (const f of handlers[m.event] || []) try { f(m.payload); } catch (e) { console.error(e); } });
  roomCh.subscribe(); return roomCh;
}
const room = { on(ev, f) { roomChan(); (handlers[ev] = handlers[ev] || []).push(f); return () => { handlers[ev] = (handlers[ev] || []).filter(x => x !== f); }; }, emit(ev, d) { roomChan().send({ type: 'broadcast', event: ev, payload: d }); } };

/* ---------- imagenes ---------- */
const assets = {
  async upload(blob) { const id = crypto.randomUUID().replace(/-/g, '') + '.jpg'; const { error } = await sb.storage.from('assets').upload(id, blob, { contentType: blob.type || 'image/jpeg', cacheControl: '31536000' }); if (error) throw error; return { id }; },
  async delete(id) { await sb.storage.from('assets').remove([id]); }
};
window.nartexAssetUrl = id => id ? `${CFG.url}/storage/v1/object/public/assets/${encodeURIComponent(id)}` : '';

/* ---------- IA ---------- */
const b64 = blob => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1]); r.onerror = no; r.readAsDataURL(blob); });
async function callDM(body) {
  const s = (await sb.auth.getSession()).data.session;
  let r, j;
  for (let n = 0; n < 3; n++) {
    try {
      r = await fetch(CFG.url + '/functions/v1/'+(CFG.fn||'dm'), { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + s.access_token, apikey: CFG.key }, body: JSON.stringify(body) });
      j = await r.json().catch(() => ({}));
      if (r.ok || (r.status < 500 && r.status !== 429 && j.code !== 'rate_limited')) break;
    } catch (e) { r = null; j = { error: 'Sin conexión con la IA' }; }
    if (n < 2) await new Promise(ok => setTimeout(ok, 2000 * (n + 1)));
  }
  if (!r || !r.ok) { try { let el = document.getElementById('aiBadge'); if (!el) { el = document.createElement('div'); el.id = 'aiBadge'; el.style.cssText = 'position:fixed;left:50%;transform:translateX(-50%);bottom:56px;z-index:99999;font:12px sans-serif;padding:4px 10px;border-radius:10px;background:#b00020;color:#fff;pointer-events:none'; document.body.appendChild(el); } el.style.background = '#a30c'; el.style.color = '#fff'; el.textContent = 'IA: error ' + String(j.error || (r && r.status) || '').slice(0, 90); } catch (e) {} }
  if (!r) throw Object.assign(new Error(j.error), { code: 'network' });
  if (!r.ok) throw Object.assign(new Error(j.error || ('IA ' + r.status)), { code: j.code || (r.status === 429 ? 'rate_limited' : 'error') });
  try {
    window.__lastAI = { provider: j.provider, model: j.model, degraded: !!j.degraded, why: j.why };
    let el = document.getElementById('aiBadge');
    if (!el) { el = document.createElement('div'); el.id = 'aiBadge'; el.style.cssText = 'position:fixed;left:50%;transform:translateX(-50%);bottom:56px;z-index:99999;font:12px sans-serif;padding:4px 10px;border-radius:10px;max-width:92vw;text-align:center;pointer-events:none'; document.body.appendChild(el); }
    el.textContent = 'IA: ' + (j.model || j.provider || '?') + (j.own ? ' · clave ' + j.own : '') + (j.degraded ? ' (respaldo' + (j.why ? ': ' + j.why : '') + ')' : '');
    el.style.background = j.degraded ? '#b00020' : '#000b';
    el.style.color = '#fff';
  } catch (e) {}
  return j;
}
function fixSchema(sc) {
  const f = x => {
    if (Array.isArray(x)) return x.map(f);
    if (!x || typeof x !== 'object') return x;
    const o = {};
    for (const [k, v] of Object.entries(x)) {
      if (['additionalProperties', '$schema', 'default', 'examples', 'minimum', 'maximum', 'minLength', 'maxLength', 'pattern', 'format', 'minItems', 'maxItems'].includes(k) && typeof v !== 'object') continue;
      o[k] = f(v);
    }
    if (Array.isArray(o.type)) o.type = o.type.find(t => t !== 'null') || 'string';
    if (o.type === 'array' && !o.items) o.items = { type: 'string' };
    if (o.type === 'object' && !o.properties) o.properties = {};
    if (Array.isArray(o.enum)) { o.enum = o.enum.map(String); o.type = 'string'; }
    if (Array.isArray(o.required) && o.properties) o.required = o.required.filter(k => k in o.properties);
    return o;
  };
  return f(sc || { type: 'object', properties: {} });
}
async function sample(input, opts = {}) {
  const msgs = [];
  if (typeof input === 'string') msgs.push({ role: 'user', content: input });
  else for (const m of input) msgs.push({ role: m.role === 'assistant' ? 'assistant' : 'user', content: typeof m.content === 'string' ? m.content : JSON.stringify(m.content) });
  if (opts.images?.length) { const im = []; for (const b of opts.images) im.push(await b64(b)); msgs[msgs.length - 1].images = im; }
  const tools = opts.tools || [], byName = Object.fromEntries(tools.map(t => [t.name, t]));
  const shortT = /groq/i.test(opts.modelTier || '');
  const spec = tools.map(t => ({ name: t.name, description: shortT ? String(t.description || '').slice(0, 260) : t.description, inputSchema: fixSchema(t.inputSchema) }));
  let full = '';
  for (let step = 0; step < 5; step++) {
    const r = await callDM({ camp: window.__nartexCid || undefined, messages: msgs, system: opts.system, tools: spec, json: !!opts.json, maxTokens: opts.json ? 16384 : 8192, tier: /groq/i.test(opts.modelTier || '') ? 'groq' : /lite|fast|small|haiku|quick/i.test(opts.modelTier || '') ? 'lite' : 'main' });
    if (r.text) { full += (full && !full.endsWith('\n') ? '\n\n' : '') + r.text; try { opts.onText?.({ text: full }); } catch (e) {} }
    if (!r.calls?.length) return { text: full || r.text || '', provider: r.provider };
    msgs.push({ role: 'assistant', content: r.text || '', calls: r.calls, raw: r.raw, rawProv: r.rawProv });
    const results = [];
    for (const c of r.calls) {
      let out; try { const t = byName[c.name]; if (!t) throw new Error('herramienta desconocida'); const o = await t.execute(c.args || {}); out = typeof o === 'string' ? o : JSON.stringify(o ?? 'ok'); } catch (e) { out = 'Error: ' + (e.message || e); }
      results.push({ id: c.id, name: c.name, out: out.slice(0, 3500) });
    }
    msgs.push({ role: 'tool', results });
  }
  return { text: full };
}
sample.json = async (ask, opts = {}) => {
  const r = await sample(ask + '\n\nResponde SOLO con JSON válido.', Object.assign({}, opts, { json: true, tools: [] }));
  const t = (r.text || '').replace(/^```(?:json)?\s*|\s*```$/g, '').trim();
  try { return JSON.parse(t); } catch (e) { const m = t.match(/[\[{][\s\S]*[\]}]/); if (m) return JSON.parse(m[0]); throw e; }
};
sample.limits = async () => ({ images: true });

/* ---------- clave de IA propia ---------- */
async function keyApi(body) {
  const s = (await sb.auth.getSession()).data.session; if (!s) throw new Error('Inicia sesión');
  const r = await fetch(CFG.url + '/functions/v1/' + (CFG.fn || 'dm'), { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + s.access_token, apikey: CFG.key }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || ('Error ' + r.status)); return j;
}
const AI_PROVS = {
  claude: { n: 'Claude (Anthropic)', url: 'https://console.anthropic.com/settings/keys', models: [['claude-opus-5-5', 'Claude Opus 5.5 · el más listo (unos 4 $ / 20 $ por millón)'], ['claude-sonnet-5-5', 'Claude Sonnet 5.5 · equilibrado (2 $ / 10 $)'], ['claude-haiku-5-5', 'Claude Haiku 5.5 · barato (0,10 $ / 0,50 $)']] },
  openai: { n: 'ChatGPT (OpenAI)', url: 'https://platform.openai.com/api-keys', models: [['', 'El mejor disponible (automático)']] },
  gemini: { n: 'Gemini (Google)', url: 'https://aistudio.google.com/apikey', models: [['', 'El mejor Flash disponible (automático)']] },
  groq: { n: 'Groq', url: 'https://console.groq.com/keys', models: [['openai/gpt-oss-120b', 'gpt-oss-120b']] },
  openrouter: { n: 'OpenRouter (muchos modelos)', url: 'https://openrouter.ai/keys', models: [['anthropic/claude-sonnet-5.5', 'Claude Sonnet 5.5'], ['', 'Otro (escríbelo abajo)']] }
};
async function openAiKey() {
  let d = document.getElementById('aiKeyDlg');
  if (!d) {
    d = document.createElement('dialog'); d.id = 'aiKeyDlg';
    d.style.cssText = 'max-width:440px;width:92vw;border:1px solid #5a4630;border-radius:12px;background:#1c1712;color:#eee;padding:16px;font-size:15px';
    d.innerHTML = `<h3 style="margin:0 0 6px">Mi clave de IA</h3>
<p style="font-size:13px;opacity:.85;margin:0 0 10px">Si pones tu propia clave, el DM usa tu IA y gasta de tu cuenta. Es secreta: solo la guarda el servidor, nadie la ve (ni tú después). Sin clave se usa la IA gratis de la web. Ojo: el plan Pro de Claude no sirve, hace falta saldo en la API.</p>
<div id="akNow" style="font-size:13px;margin-bottom:8px"></div>
<label style="display:block;margin-top:6px">Proveedor</label><select id="akProv" style="width:100%"></select>
<p style="font-size:12px;margin:4px 0"><a id="akLink" target="_blank" rel="noopener" style="color:#e8b96a">Conseguir una clave</a></p>
<label style="display:block;margin-top:6px">Modelo</label><select id="akModel" style="width:100%"></select>
<input id="akModelTxt" placeholder="Nombre del modelo (opcional)" style="width:100%;margin-top:6px;display:none">
<label style="display:block;margin-top:6px">Clave</label><input id="akKey" type="password" autocomplete="off" placeholder="Pega aquí la clave" style="width:100%">
<label style="display:flex;gap:6px;align-items:center;margin-top:8px;font-size:13px"><input type="checkbox" id="akShare" checked>Usarla también para los jugadores de mis partidas (si soy el DM)</label>
<p id="akMsg" style="font-size:13px;min-height:18px;margin:8px 0"></p>
<div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:flex-end"><button id="akDel" class="danger">Quitar mi clave</button><button id="akClose">Cerrar</button><button id="akSave" class="pri">Guardar y probar</button></div>`;
    document.body.appendChild(d);
    const $ = id => d.querySelector('#' + id);
    $('akProv').innerHTML = Object.entries(AI_PROVS).map(([k, p]) => `<option value="${k}">${p.n}</option>`).join('');
    const fillModels = () => { const p = AI_PROVS[$('akProv').value]; $('akLink').href = p.url; $('akModel').innerHTML = p.models.map(([v, t]) => `<option value="${v}">${t}</option>`).join(''); $('akModelTxt').style.display = ($('akProv').value === 'openrouter' && !$('akModel').value) || $('akProv').value === 'openai' ? 'block' : 'none'; };
    $('akProv').onchange = fillModels; $('akModel').onchange = fillModels;
    $('akClose').onclick = () => d.close();
    $('akSave').onclick = async () => {
      const b = $('akSave'); b.disabled = true; $('akMsg').textContent = 'Probando la clave…';
      try { const j = await keyApi({ action: 'key_set', provider: $('akProv').value, model: $('akModelTxt').style.display !== 'none' && $('akModelTxt').value.trim() ? $('akModelTxt').value.trim() : $('akModel').value, key: $('akKey').value.trim(), share: $('akShare').checked }); $('akKey').value = ''; $('akMsg').textContent = '✔ Guardada. Funciona con ' + (j.model || 'tu modelo') + '.'; await refresh(); }
      catch (e) { $('akMsg').textContent = '✖ ' + e.message; } finally { b.disabled = false; }
    };
    $('akDel').onclick = async () => { $('akMsg').textContent = 'Quitando…'; try { await keyApi({ action: 'key_del' }); $('akMsg').textContent = 'Clave quitada. Vuelves a la IA gratis.'; await refresh(); } catch (e) { $('akMsg').textContent = '✖ ' + e.message; } };
    async function refresh() {
      try { const k = await keyApi({ action: 'key_get' });
        if (k.provider) { $('akNow').innerHTML = '<b>Tienes una clave guardada:</b> ' + AI_PROVS[k.provider].n + ' (…' + k.last4 + ')' + (k.model ? ', ' + k.model : '') + '. Para cambiar solo el modelo, deja la clave vacía.'; $('akProv').value = k.provider; fillModels(); if ([...$('akModel').options].some(o => o.value === k.model)) $('akModel').value = k.model; else { $('akModelTxt').value = k.model || ''; } $('akShare').checked = k.share; $('akDel').style.display = ''; }
        else { $('akNow').textContent = 'No tienes clave: usas la IA gratis.'; $('akDel').style.display = 'none'; }
      } catch (e) { $('akNow').textContent = 'No se pudo leer: ' + e.message; }
    }
    d._refresh = refresh; fillModels();
  }
  d.querySelector('#akMsg').textContent = ''; d.showModal(); d._refresh();
}
window.nartexAiKey = openAiKey;
document.addEventListener('click', e => { if (e.target.closest && e.target.closest('#setAiKey')) { e.preventDefault(); openAiKey(); } });

/* ---------- puente ---------- */
window.__claudeReal = {
  use: async name => {
    if (name === 'db' || name === 'user' || name === 'room' || name === 'assets' || name === 'sample') await ensureSession();
    switch (name) { case 'db': return db; case 'user': return user; case 'room': return room; case 'assets': return assets; case 'sample': return sample; default: return null; }
  }
};
window.dispatchEvent(new Event('nartex-ready'));

/* ---------- copia local de voces, cartas y sonidos ---------- */
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').catch(e => console.warn('sw', e));
  navigator.storage?.persist?.().catch(() => {});
}
