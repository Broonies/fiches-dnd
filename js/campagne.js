/* Campagnes : connexion à Supabase et stockage des fiches en ligne. */
"use strict";
/* Adresse du projet et clé publique : faites pour être visibles (la sécurité repose sur les règles du schéma supabase/001_campagnes.sql). */
const SUPABASE_URL = 'https://hstoxhykymutacbqiysb.supabase.co';
const SUPABASE_KEY = 'sb_publishable_raM4rkf4oOYGEj1f2HIKqw_CJfr4O5w';

/* Campagne ouverte sur cet appareil ({id, code, name, pseudo, role}) ou null = fiches sur cet appareil.
   ecran vaut 'campagnes' tant qu'aucun choix n'a été fait. */
let campagne = null, ecran = 'fiche';
try {
  const c = JSON.parse(localStorage.getItem('campagne-active') || 'null');
  if (c && typeof c.id === 'string' && /^[0-9a-f-]{36}$/.test(c.id)) campagne = c;
  if (!campagne && localStorage.getItem('mode-fiches') !== 'local') ecran = 'campagnes';
} catch (e) { ecran = 'campagnes'; }

/* Les données locales d'une campagne sont rangées à part de celles de l'appareil. */
const LSK = k => campagne ? 'cmp:' + campagne.id + ':' + k : k;
const newCharId = () => campagne ? crypto.randomUUID() : 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

let sbClient = null, sbUid = null;
async function sbReady() {
  if (!window.supabase) throw new Error('Bibliothèque Supabase absente.');
  if (!sbClient) sbClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: true, autoRefreshToken: true } });
  if (sbUid) return sbClient;
  let { data } = await sbClient.auth.getSession();
  if (!data.session) {
    const r = await sbClient.auth.signInAnonymously();
    if (r.error) throw new Error(/anonymous/i.test(r.error.message) ? 'Les connexions anonymes ne sont pas activées dans Supabase.' : r.error.message);
    data = r.data;
  }
  sbUid = data.session ? data.session.user.id : data.user.id;
  return sbClient;
}
const sbErr = e => {
  const m = String(e && (e.message || e) || 'erreur');
  if (/duplicate key.*pseudo|members_campaign_id_pseudo_key/i.test(m)) return 'Ce pseudo est déjà pris dans cette campagne.';
  if (/Code de campagne inconnu/i.test(m)) return 'Code de campagne inconnu.';
  if (/Failed to fetch|NetworkError|network/i.test(m)) return 'Pas de connexion à Internet.';
  return m;
};

async function mesCampagnes() {
  const sb = await sbReady();
  const { data, error } = await sb.from('members').select('pseudo, role, campaigns(id, code, name)').eq('user_id', sbUid);
  if (error) throw error;
  return (data || []).filter(r => r.campaigns).map(r => ({ ...r.campaigns, pseudo: r.pseudo, role: r.role }));
}
async function creerCampagne(name, pseudo, role) {
  const sb = await sbReady();
  const { data, error } = await sb.rpc('create_campaign', { p_name: name, p_pseudo: pseudo, p_role: role });
  if (error) throw error;
  return { id: data.id, code: data.code, name: data.name, pseudo, role };
}
async function rejoindreCampagne(code, pseudo, role) {
  const sb = await sbReady();
  const { data, error } = await sb.rpc('join_campaign', { p_code: code, p_pseudo: pseudo, p_role: role });
  if (error) throw error;
  return { id: data.id, code: data.code, name: data.name, pseudo, role };
}

/* Adaptateur : présente la table « characters » de la campagne avec l'interface de stockage
   qu'utilise déjà l'appli (doc(chemin).get / set / delete / onSnapshot). */
async function campagneDb() {
  const sb = await sbReady(), cid = campagne.id;
  const snap = (exists, d) => ({ exists, data: () => d, metadata: { hasPendingWrites: false } });
  const listeners = new Set();
  let pseudos = {};
  const loadPseudos = async () => {
    const { data } = await sb.from('members').select('user_id, pseudo, role').eq('campaign_id', cid);
    pseudos = Object.fromEntries((data || []).map(m => [m.user_id, m.pseudo + (m.role === 'mj' ? ' (MJ)' : '')]));
  };
  await loadPseudos();
  const channel = sb.channel('campagne-' + cid)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'characters', filter: 'campaign_id=eq.' + cid }, p => listeners.forEach(f => f(p)))
    .on('postgres_changes', { event: '*', schema: 'public', table: 'members', filter: 'campaign_id=eq.' + cid }, async p => { await loadPseudos(); listeners.forEach(f => f({ ...p, table: 'members' })); })
    .subscribe();
  window.addEventListener('beforeunload', () => sb.removeChannel(channel));
  // Filet de sécurité si un événement en direct s'est perdu : on relit la liste en revenant sur l'appli.
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') listeners.forEach(f => f({ table: 'members' })); });
  const fail = e => { const err = new Error(sbErr(e)); err.code = e && e.code === '42501' ? 'invalid_argument' : (/fetch|network/i.test(String(e && e.message)) ? 'unavailable' : (e && e.code) || ''); return err; };

  let lastList = [];
  const rosterDoc = {
    async get() {
      // Seulement le résumé de chaque fiche, pas la fiche entière.
      const { data, error } = await sb.from('characters')
        .select('id, owner, name:data->>name, cls:data->>cls, subclass:data->>subclass, species:data->>species, level:data->>level')
        .eq('campaign_id', cid);
      if (error) throw fail(error);
      lastList = (data || []).map(r => ({ ...summ(r.id, r), owner: r.owner, pseudo: pseudos[r.owner] || '?' }));
      return snap(true, { list: lastList });
    },
    async set() { /* la liste se déduit de la table : rien à écrire */ },
    onSnapshot(cb, onErr) {
      let alive = true;
      const pull = () => rosterDoc.get().then(s => { if (alive) cb(s); }, e => onErr && onErr(e));
      // Une mise à jour ne recharge la liste que si le résumé (nom, classe, niveau…) a changé.
      const f = p => {
        if (p.table !== 'members' && p.eventType === 'UPDATE') {
          const cur = lastList.find(x => x.id === p.new.id), nv = summ(p.new.id, p.new.data || {});
          if (cur && ['name', 'cls', 'sub', 'species', 'level'].every(k => String(cur[k]) === String(nv[k]))) return;
        }
        pull();
      };
      listeners.add(f); pull();
      return () => { alive = false; listeners.delete(f); };
    }
  };
  const rowDoc = (id, field) => ({
    async get() {
      const { data, error } = await sb.from('characters').select('owner, ' + field).eq('id', id).maybeSingle();
      if (error) throw fail(error);
      if (!data) return snap(false, null);
      return snap(true, field === 'data' ? { data: data.data } : { img: data.portrait || '' });
    },
    async set(v) {
      if (field === 'data') {
        const { error } = await sb.from('characters').upsert({ id, campaign_id: cid, data: v.data });
        if (error) throw fail(error);
        // Nouvelle fiche : on relit la liste sans attendre l'événement en direct (qui peut arriver avant l'abonnement).
        if (!lastList.some(x => x.id === id)) listeners.forEach(f => f({ table: 'members' }));
      } else {
        const { error } = await sb.from('characters').update({ portrait: v.img || null }).eq('id', id);
        if (error) throw fail(error);
      }
    },
    async delete() {
      const q = field === 'data' ? sb.from('characters').delete().eq('id', id) : sb.from('characters').update({ portrait: null }).eq('id', id);
      const { error } = await q; if (error) throw fail(error);
    },
    onSnapshot(cb, onErr) {
      let alive = true;
      sb.from('characters').select('owner, data, portrait').eq('id', id).maybeSingle().then(({ data, error }) => {
        if (!alive) return;
        if (error) return onErr && onErr(fail(error));
        if (!data) return cb(snap(false, null));
        if (field === 'data' && data.owner !== sbUid && onErr) { const e = new Error('Fiche d\'un autre joueur'); e.code = 'revoked'; onErr(e); }
        cb(snap(true, field === 'data' ? { data: data.data } : { img: data.portrait || '' }));
      });
      const f = p => {
        if (p.table === 'members' || !alive) return;
        const row = p.eventType === 'DELETE' ? p.old : p.new;
        if (!row || row.id !== id || p.eventType === 'DELETE') return;
        cb(snap(true, field === 'data' ? { data: row.data } : { img: row.portrait || '' }));
      };
      listeners.add(f);
      return () => { alive = false; listeners.delete(f); };
    }
  });
  return {
    doc(path) {
      if (path === 'meta/roster') return rosterDoc;
      let m = /^sheets\/(.+)$/.exec(path); if (m && m[1] !== 'portrait') return rowDoc(m[1], 'data');
      m = /^portraits\/(.+)$/.exec(path); if (m) return rowDoc(m[1], 'portrait');
      throw new Error('Chemin inconnu : ' + path);
    },
    pseudoOf: uid => pseudos[uid] || '?',
    myUid: () => sbUid
  };
}
