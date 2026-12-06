// جمع المصادر من واجهات مجانية ومفتوحة — مفيش مفتاح ولا حساب ولا فلوس.
import { toEnglishQuery, hasArabic } from './glossary.js?v=13';

const T = (ms = 12000) => AbortSignal.timeout(ms);
const CACHE = 'naseej.cache.v1';
const TTL = 6 * 3600 * 1000;

const clean = (s = '') => s.replace(/<[^>]*>/g, ' ').replace(/&[a-z]+;/gi, ' ').replace(/\s+/g, ' ').trim();

function cacheGet(k) {
  try {
    const raw = localStorage.getItem(CACHE);
    if (!raw) return null;
    const all = JSON.parse(raw);
    const hit = all[k];
    if (hit && Date.now() - hit.ts < TTL) return hit.v;
  } catch (_) {}
  return null;
}
function cacheSet(k, v) {
  try {
    const raw = localStorage.getItem(CACHE);
    const all = raw ? JSON.parse(raw) : {};
    all[k] = { ts: Date.now(), v };
    const keys = Object.keys(all);
    if (keys.length > 40) keys.slice(0, keys.length - 40).forEach(x => delete all[x]);
    localStorage.setItem(CACHE, JSON.stringify(all));
  } catch (_) {}
}

async function jget(url, ms = 12000) {
  const r = await fetch(url, { signal: T(ms), headers: { Accept: 'application/json' } });
  if (!r.ok) throw new Error(String(r.status));
  return r.json();
}

async function wikiSearch(lang, q, limit = 2) {
  const api = `https://${lang}.wikipedia.org/w/api.php?action=query&format=json&origin=*&list=search&srsearch=${encodeURIComponent(q)}&srlimit=${limit}&srnamespace=0`;
  const j = await jget(api);
  const hits = (j && j.query && j.query.search) || [];
  const out = [];
  for (const h of hits) {
    try {
      const s = await jget(`https://${lang}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(h.title)}`, 9000);
      if (s && s.extract && s.extract.length > 80) {
        out.push({
          type: 'wiki', site: lang === 'ar' ? 'ويكيبيديا عربي' : 'Wikipedia (EN)', lang,
          title: s.title, text: clean(s.extract),
          url: (s.content_urls && s.content_urls.desktop && s.content_urls.desktop.page) || `https://${lang}.wikipedia.org/wiki/${encodeURIComponent(h.title)}`,
          year: null, cites: null, journal: '',
        });
      }
    } catch (_) {}
  }
  return out;
}

const REVIEW_RE = /review|meta-analysis|systematic|guideline|consensus|statement/i;

async function europepmc(q) {
  const parts = q.split(/\s+/).filter(Boolean);
  const phrase = parts.length <= 4 ? '(' + parts.map(w => `TITLE:"${w}"`).join(' AND ') + ')' : q;
  const u = `https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=${encodeURIComponent(phrase)}&format=json&pageSize=12&resultType=core&synonym=TRUE`;
  const j = await jget(u, 14000);
  const list = (j && j.resultList && j.resultList.result) || [];
  return list.map(r => {
    const types = ((r.pubTypeList && r.pubTypeList.pubType) || []).join(' ');
    return {
      type: 'pmc', site: 'Europe PMC', lang: 'en',
      title: clean(r.title || '').replace(/\.$/, ''),
      text: clean(r.abstractText || ''),
      url: r.doi ? `https://doi.org/${r.doi}` : (r.pmid ? `https://pubmed.ncbi.nlm.nih.gov/${r.pmid}/` : `https://europepmc.org/article/${r.source}/${r.id}`),
      year: r.pubYear ? Number(r.pubYear) : null,
      cites: typeof r.citedByCount === 'number' ? r.citedByCount : null,
      journal: clean(r.journalTitle || ''),
      open: r.isOpenAccess === 'Y',
      kind: REVIEW_RE.test(types + ' ' + (r.title || '')) ? 'review' : 'study',
    };
  }).filter(x => x.title);
}

function unInvert(inv) {
  if (!inv) return '';
  const slots = [];
  for (const [word, pos] of Object.entries(inv)) for (const p of pos) slots[p] = word;
  return slots.filter(Boolean).join(' ');
}

async function openalex(q) {
  const u = `https://api.openalex.org/works?search=${encodeURIComponent(q)}&per_page=12`;
  const j = await jget(u, 14000);
  const list = (j && j.results) || [];
  return list.map(w => ({
    type: 'oa', site: 'OpenAlex', lang: 'en',
    title: clean(w.title || w.display_name || ''),
    text: clean(unInvert(w.abstract_inverted_index)).slice(0, 2200),
    url: w.doi || w.id,
    year: w.publication_year || null,
    cites: typeof w.cited_by_count === 'number' ? w.cited_by_count : null,
    journal: clean((w.primary_location && w.primary_location.source && w.primary_location.source.display_name) || ''),
    open: !!(w.open_access && w.open_access.is_oa),
    kind: REVIEW_RE.test(w.title || '') || w.type === 'review' ? 'review' : 'study',
  })).filter(x => x.title && x.text);
}

const STOP = new Set(('the a an of and or in on for to with from by at as is are was were be been being this that these those it its their his her our your not no more most than then there here which who whom whose what when where why how can could should would may might will shall do does did done also such other into over under about after before between during through vs versus using used use study studies results conclusion background methods objective aim aims patient patients case cases group groups year years new high low increase decrease effect effects associated association role review systematic meta analysis trial randomized random clinical human humans').split(/\s+/));
const STOP_AR = new Set('من في على إلى عن مع هذا هذه ذلك تلك التي الذي الذين ما لا لم لن هو هي هم أن إن كان كانت يكون تكون قد لقد ثم أو و أي كل بعض بين بعد قبل عند حتى إذا كما لكن أيضا حيث وهو وهي فيه فيها به بها له لها عليه عليها'.split(/\s+/));

export function terms(s = '') {
  return (s.toLowerCase().replace(/[\u064B-\u0652\u0670\u0640]/g, '').match(/[\p{L}\p{N}][\p{L}\p{N}\-]{1,}/gu) || [])
    .filter(t => t.length >= 3 && !STOP.has(t) && !STOP_AR.has(t));
}

export function rank(items, topic) {
  const q = [...new Set(terms(topic))];
  if (!items.length) return items;
  // BM25 على العنوان (مكرر ٣ مرات) + الملخص — الصلة الأول، والاقتباسات مجرد ترجيح
  const docs = items.map(it => {
    const title = terms(it.title || '');
    const body = terms((it.text || '').slice(0, 1200));
    return { title, toks: [...title, ...title, ...title, ...body], len: title.length * 3 + body.length };
  });
  const N = items.length;
  const avgdl = docs.reduce((a, d) => a + d.len, 0) / Math.max(1, N) || 1;
  const df = new Map();
  for (const d of docs) for (const t of new Set(d.toks)) df.set(t, (df.get(t) || 0) + 1);
  const k1 = 1.2, b = 0.72;
  const bm25 = (d) => {
    const tf = new Map();
    for (const t of d.toks) tf.set(t, (tf.get(t) || 0) + 1);
    let sc = 0;
    for (const t of q) {
      const f = tf.get(t) || 0;
      if (!f) continue;
      const n = df.get(t) || 0;
      const idf = Math.log(1 + (N - n + 0.5) / (n + 0.5));
      sc += idf * (f * (k1 + 1)) / (f + k1 * (1 - b + b * d.len / avgdl));
    }
    // مكافأة لو العنوان فيه المصطلح نفسه، ومكافأة أكبر للعبارة كاملة
    const titleHit = q.filter(t => d.title.includes(t)).length;
    sc += titleHit * 0.9;
    if (q.length > 1 && d.title.join(' ').includes(q.join(' '))) sc += 1.4;
    return sc;
  };
  const raw = docs.map(bm25);
  const maxRaw = Math.max(...raw, 0.0001);
  const maxC = Math.max(1, ...items.map(i => i.cites || 0));
  const now = new Date().getFullYear();
  items.forEach((it, i) => {
    const rel = raw[i] / maxRaw;
    const cit = it.cites ? Math.log10(1 + it.cites) / Math.log10(1 + maxC) : 0.2;
    const age = it.year ? Math.max(0, now - it.year) : 6;
    const rec = Math.max(0, 1 - age / 16);
    const kind = it.type === 'wiki' ? 0.6 : it.type === 'notes' ? 1 : 0.7;
    const review = it.kind === 'review' ? 0.06 : 0;
    it.score = 0.58 * rel + 0.16 * cit + 0.12 * rec + 0.14 * kind + review + (it.type === 'wiki' ? 0.12 : 0);
    it.rel = rel;
    it.why = [];
    if (rel > 0.55) it.why.push('عن نفس الموضوع');
    else if (rel > 0.25) it.why.push('قريب من الموضوع');
    if (it.kind === 'review') it.why.push('مراجعة/دليل');
    if (it.cites && it.cites > 40) it.why.push(`${it.cites} اقتباس`);
    if (it.year && now - it.year <= 4) it.why.push('حديث');
    if (it.type === 'wiki') it.why.push('مدخل سريع');
    if (it.open) it.why.push('مفتوح الوصول');
    if (!it.why.length) it.why.push('مصدر مساعد');
  });
  // الفلتر الأهم: مصدر عنوانه مالوش علاقة بالموضوع مايدخلش، حتى لو مشهور
  const qset = new Set(q);
  const titleHits = (it) => terms(it.title || '').filter(t => qset.has(t)).length;
  const onTopic = items.filter(it => it.type === 'notes' || it.type === 'wiki' || titleHits(it) > 0);
  const pool = onTopic.length >= 4 ? onTopic : items.filter(x => x.rel >= 0.2);
  const finalPool = pool.length ? pool : items;
  return finalPool.sort((a, b) => b.score - a.score);
}

export async function gather(topic, opts = {}) {
  const depth = opts.depth || 'quick';
  const onSource = opts.onSource || (() => {});
  const en = toEnglishQuery(topic);
  const arabic = hasArabic(topic);
  const status = [];
  const cacheKey = `${(en || topic).toLowerCase()}|${depth}|r9`;
  const cached = cacheGet(cacheKey);
  if (cached) {
    onSource({ name: 'كاش', n: cached.items.length });
    return { ...cached, cached: true, queryUsed: en || topic };
  }

  const tasks = [];
  if (arabic) tasks.push({ name: 'ويكيبيديا عربي', run: () => wikiSearch('ar', topic, depth === 'deep' ? 3 : 2) });
  else tasks.push({ name: 'ويكيبيديا عربي', run: () => wikiSearch('ar', topic, 1) });
  tasks.push({ name: 'Wikipedia', run: () => wikiSearch('en', en || topic, depth === 'deep' ? 3 : 2) });
  if (en) {
    tasks.push({ name: 'Europe PMC', run: () => europepmc(en) });
    tasks.push({ name: 'OpenAlex', run: () => openalex(en) });
  } else {
    status.push({ name: 'Europe PMC', ok: false, note: 'محتاج كلمة إنجليزي' });
    status.push({ name: 'OpenAlex', ok: false, note: 'محتاج كلمة إنجليزي' });
  }

  const results = await Promise.allSettled(tasks.map(t => t.run()));
  let all = [];
  results.forEach((r, i) => {
    if (r.status === 'fulfilled' && r.value.length) {
      all = all.concat(r.value);
      status.push({ name: tasks[i].name, ok: true, n: r.value.length });
      onSource({ name: tasks[i].name, n: r.value.length, items: r.value });
    } else {
      status.push({ name: tasks[i].name, ok: false, n: 0 });
    }
  });

  // شيل التصحيحات والمراجعات الإدارية — مش مادة مذاكرة
  all = all.filter(x => !/^\s*(correction|erratum|retraction|retracted|editorial expression)/i.test(x.title || ''));
  const seen = new Set();
  all = all.filter(x => {
    const k = (x.url || x.title || '').toLowerCase().replace(/[^a-z0-9\u0600-\u06FF]/g, '').slice(0, 60);
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
  rank(all, topic + ' ' + en);
  const cap = depth === 'deep' ? 14 : 8;
  // المفهوم الأول: مدخل ويكيبيديا (عربي وإنجليزي) بيبدأ القائمة مهما كانت درجته،
  // عشان الحزمة تبدأ بشرح مش بأبحاث.
  const wikis = ['ar', 'en'].map(l => all.find(x => x.type === 'wiki' && x.lang === l)).filter(Boolean);
  const merged = [...wikis, ...all.filter(x => x.type !== 'wiki' && !wikis.includes(x))].slice(0, cap);
  const out = { items: merged, all: all.length, status, queryUsed: en || topic, arabicOnly: !en };
  if (out.items.length) cacheSet(cacheKey, { items: out.items, status: out.status, all: out.all });
  return out;
}

export function pasteSource(title, text) {
  return {
    type: 'notes', site: 'ملاحظاتك', lang: 'ar', title: title || 'ملاحظات محاضرة',
    text: clean(text), url: '', year: new Date().getFullYear(), cites: null, journal: '', why: ['كلامك انت'],
  };
}
