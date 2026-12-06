// جمع المصادر من واجهات مجانية ومفتوحة — مفيش مفتاح ولا حساب ولا فلوس.
const T = (ms = 14000) => AbortSignal.timeout(ms);

const clean = (s = '') => s.replace(/<[^>]*>/g, ' ').replace(/&[a-z]+;/gi, ' ').replace(/\s+/g, ' ').trim();

async function jget(url, ms = 14000) {
  const r = await fetch(url, { signal: T(ms), headers: { Accept: 'application/json' } });
  if (!r.ok) throw new Error(`${r.status} ${url.slice(0, 60)}`);
  return r.json();
}

async function wikiSearch(lang, q, limit = 2) {
  const api = `https://${lang}.wikipedia.org/w/api.php?action=query&format=json&origin=*&list=search&srsearch=${encodeURIComponent(q)}&srlimit=${limit}&srnamespace=0`;
  const j = await jget(api);
  const hits = (j && j.query && j.query.search) || [];
  const out = [];
  for (const h of hits) {
    try {
      const s = await jget(`https://${lang}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(h.title)}`);
      if (s && s.extract && s.extract.length > 80) {
        out.push({
          type: 'wiki', site: lang === 'ar' ? 'ويكيبيديا عربي' : 'Wikipedia (EN)',
          lang, title: s.title, text: clean(s.extract),
          url: (s.content_urls && s.content_urls.desktop && s.content_urls.desktop.page) || `https://${lang}.wikipedia.org/wiki/${encodeURIComponent(h.title)}`,
          year: null, cites: null, journal: '',
        });
      }
    } catch (_) { /* مصدر واحد فشل مش مشكلة */ }
  }
  return out;
}

async function europepmc(q) {
  const u = `https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=${encodeURIComponent(q)}&format=json&pageSize=8&resultType=core&sort=CITED%20desc`;
  const j = await jget(u);
  const list = (j && j.resultList && j.resultList.result) || [];
  return list.map(r => ({
    type: 'pmc', site: 'Europe PMC', lang: 'en',
    title: clean(r.title || '').replace(/\.$/, ''),
    text: clean(r.abstractText || ''),
    url: r.doi ? `https://doi.org/${r.doi}` : (r.pmid ? `https://pubmed.ncbi.nlm.nih.gov/${r.pmid}/` : `https://europepmc.org/article/${r.source}/${r.id}`),
    year: r.pubYear ? Number(r.pubYear) : null,
    cites: typeof r.citedByCount === 'number' ? r.citedByCount : null,
    journal: clean(r.journalTitle || ''),
    open: r.isOpenAccess === 'Y',
  })).filter(x => x.title);
}

function unInvert(inv) {
  if (!inv) return '';
  const slots = [];
  for (const [word, pos] of Object.entries(inv)) for (const p of pos) slots[p] = word;
  return slots.filter(Boolean).join(' ');
}

async function openalex(q) {
  const u = `https://api.openalex.org/works?search=${encodeURIComponent(q)}&per_page=8&sort=cited_by_count:desc&mailto=naseej@example.com`;
  const j = await jget(u);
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
  })).filter(x => x.title && x.text);
}

const STOP = new Set(('the a an of and or in on for to with from by at as is are was were be been being this that these those it its their his her our your not no more most than then there here which who whom whose what when where why how can could should would may might will shall do does did done also such other into over under about after before between during through during vs versus using used use study studies results conclusion background methods objective aim aims patient patients case cases group groups year years new high low increase decrease effect effects associated association role review systematic meta analysis trial randomized random clinical human humans').split(/\s+/));
const STOP_AR = new Set('من في على إلى عن مع هذا هذه ذلك تلك التي الذي الذين ما لا لم لن هو هي هم أن إن كان كانت يكون تكون قد لقد ثم أو و أي كل بعض بين بعد قبل عند حتى إذا كما لكن أيضا حيث وهو وهي فيه فيها به بها له لها عليه عليها'.split(/\s+/));

export function terms(s = '') {
  return (s.toLowerCase().replace(/[\u064B-\u0652\u0670\u0640]/g, '').match(/[\p{L}\p{N}][\p{L}\p{N}\-]{1,}/gu) || [])
    .filter(t => t.length >= 3 && !STOP.has(t) && !STOP_AR.has(t));
}

export function rank(items, topic) {
  const tt = new Set(terms(topic));
  const maxC = Math.max(1, ...items.map(i => i.cites || 0));
  const now = new Date().getFullYear();
  for (const it of items) {
    const toks = new Set(terms(it.title + ' ' + it.text.slice(0, 800)));
    let hit = 0;
    for (const t of tt) if (toks.has(t)) hit++;
    const rel = tt.size ? hit / tt.size : 0.4;
    const cit = it.cites ? Math.log10(1 + it.cites) / Math.log10(1 + maxC) : 0.25;
    const age = it.year ? Math.max(0, now - it.year) : 6;
    const rec = Math.max(0, 1 - age / 14);
    const kind = it.type === 'wiki' ? 0.55 : it.type === 'notes' ? 1 : 0.75;
    const review = /review|meta-analysis|systematic|guideline/i.test(it.title) ? 0.12 : 0;
    it.score = 0.42 * rel + 0.26 * cit + 0.18 * rec + 0.14 * kind + review;
    it.why = [];
    if (hit >= 2) it.why.push('بيتكلم عن نفس الكلمات');
    if (it.cites && it.cites > 40) it.why.push(`${it.cites} اقتباس`);
    if (it.year && now - it.year <= 4) it.why.push('حديث');
    if (it.type === 'wiki') it.why.push('مدخل سريع للفهم');
    if (review) it.why.push('مراجعة/دليل');
    if (!it.why.length) it.why.push('مصدر مساعد');
  }
  return items.sort((a, b) => b.score - a.score);
}

export async function gather(topic, opts = {}) {
  const depth = opts.depth || 'quick';
  const onSource = opts.onSource || (() => {});
  const tasks = [
    { name: 'ويكيبيديا عربي', run: () => wikiSearch('ar', topic, depth === 'deep' ? 3 : 2) },
    { name: 'Wikipedia', run: () => wikiSearch('en', topic, depth === 'deep' ? 3 : 2) },
    { name: 'Europe PMC', run: () => europepmc(topic) },
    { name: 'OpenAlex', run: () => openalex(topic) },
  ];
  const results = await Promise.allSettled(tasks.map(t => t.run()));
  let all = [];
  const status = [];
  results.forEach((r, i) => {
    if (r.status === 'fulfilled' && r.value.length) {
      all = all.concat(r.value);
      status.push({ name: tasks[i].name, ok: true, n: r.value.length });
      onSource({ name: tasks[i].name, n: r.value.length, items: r.value });
    } else {
      status.push({ name: tasks[i].name, ok: false, n: 0 });
    }
  });
  // شيل التكرار بالـ DOI أو بالعنوان
  const seen = new Set();
  all = all.filter(x => {
    const k = (x.url || x.title || '').toLowerCase().replace(/[^a-z0-9\u0600-\u06FF]/g, '').slice(0, 60);
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
  rank(all, topic);
  const cap = depth === 'deep' ? 14 : 8;
  return { items: all.slice(0, cap), all: all.length, status };
}

export function pasteSource(title, text) {
  return {
    type: 'notes', site: 'ملاحظاتك', lang: 'ar', title: title || 'ملاحظات محاضرة',
    text: clean(text), url: '', year: new Date().getFullYear(), cites: null, journal: '', why: ['كلامك انت'],
  };
}
