import { store } from './store.js?v=13';
import { gather, pasteSource } from './sources.js?v=13';
import { buildPack } from './pack.js?v=13';
import * as twin from './twin.js?v=13';
import { review } from './srs.js?v=13';
import { PLANS, PUSH_LINES } from './gym.js?v=13';
import { buildICS } from './ics.js?v=13';
import { SAMPLE } from './sample.js?v=13';
import { home, study, packView, cardsView, gymView, twinView, aboutView, esc } from './views.js?v=13';

const TABS = [
  { r: 'home', label: 'الرئيسية', ico: '◎' },
  { r: 'study', label: 'ذاكر', ico: '✎' },
  { r: 'cards', label: 'بطاقات', ico: '▤' },
  { r: 'gym', label: 'جيم', ico: '▲' },
  { r: 'twin', label: 'التوأم', ico: '❖' },
];

export const ui = {
  route: 'home',
  study: { topic: '', lang: 'ar', depth: 'quick', items: [], status: [], busy: false, err: '' },
  pack: null,
  packTopic: '',
  quiz: { answers: {} },
  review: { queue: [], i: 0, flipped: false, done: 0, right: 0, start: 0 },
  gym: { plan: null, i: 0 },
};

const app = document.getElementById('app');
const tabbar = document.getElementById('tabbar');
const toastEl = document.getElementById('toast');

function toast(msg, ms = 2200) {
  toastEl.textContent = msg;
  toastEl.classList.add('show');
  clearTimeout(toast._t);
  toast._t = setTimeout(() => toastEl.classList.remove('show'), ms);
}

function route(r) {
  ui.route = r;
  if (location.hash !== '#/' + r) history.replaceState(null, '', '#/' + r);
  render();
  window.scrollTo({ top: 0 });
}

function ensureReview() {
  if (ui.route !== 'cards') return;
  const r = ui.review;
  if (r.finished) return;
  if (r.queue.length && r.i < r.queue.length) return;
  const due = store.dueCards();
  if (!due.length) return;
  ui.review = { queue: due, i: 0, flipped: false, done: 0, right: 0, start: Date.now(), finished: false };
}

function render() {
  ensureReview();
  const map = { home, study, cards: cardsView, gym: gymView, twin: twinView, about: aboutView };
  if (ui.route === 'pack') app.innerHTML = packView(ui);
  else app.innerHTML = (map[ui.route] || home)(ui);
  tabbar.innerHTML = TABS.map(t => `<a href="#/${t.r}" class="${ui.route === t.r ? 'active' : ''}" data-act="goto" data-route="${t.r}"><span class="ico">${t.ico}</span><span>${t.label}</span></a>`).join('');
}

/* ───────── الأفعال ───────── */
function startReview() {
  const due = store.dueCards();
  const queue = due.length ? due : store.data.cards.slice().sort((a, b) => (a.due || 0) - (b.due || 0)).slice(0, 10);
  ui.review = { queue, i: 0, flipped: false, done: 0, right: 0, start: Date.now(), finished: false };
  route('cards');
}

async function doGather() {
  const topic = (document.getElementById('topic') || {}).value || ui.study.topic;
  if (!topic.trim()) return toast('اكتب الموضوع الأول');
  ui.study.topic = topic.trim();
  ui.study.busy = true; ui.study.err = ''; ui.study.items = []; ui.study.status = [];
  render();
  try {
    const res = await gather(ui.study.topic, { depth: ui.study.depth });
    ui.study.items = res.items;
    ui.study.status = res.status;
    ui.study.queryUsed = res.queryUsed || '';
    ui.study.arabicOnly = !!res.arabicOnly;
    ui.study.cached = !!res.cached;
    if (!res.items.length) ui.study.err = 'مفيش مصادر رجعت. جرّب كلمات إنجليزي أو موضوع أعم.';
  } catch (e) {
    ui.study.err = 'حصلت مشكلة في الشبكة. جرّب تاني.';
  }
  ui.study.busy = false;
  render();
}

function savePack() {
  const p = ui.pack;
  if (!p) return;
  const t = { id: 't' + Date.now().toString(36), title: ui.packTopic, ts: Date.now(), sources: (ui.study.items || []).map(s => ({ title: s.title, url: s.url, site: s.site, type: s.type })), pack: p };
  store.addTopic(t);
  store.addCards(p.cards, t);
  store.addMemory(`ذاكرت «${ui.packTopic}» — ${p.cards.length} بطاقة من ${(ui.study.items || []).length} مصدر.`, 'study');
  toast('اتحفظ في الذاكرة');
  render();
}

async function buildTwinPack() {
  if (!twin.hasKey(store.data)) return toast('ضيف مفتاح Gemini من تاب التوأم الأول');
  const t = document.createElement('div');
  document.body.style.cursor = 'progress';
  try {
    ui.pack = null;
    toast('التوأم بيصوغ…', 20000);
    const p = await twin.shapePack(ui.study.topic, ui.study.items, store.data.contextLine(), store.data.twin);
    ui.pack = p;
    ui.packTopic = ui.study.topic;
    ui.quiz = { answers: {} };
    route('pack');
  } catch (e) {
    const m = { nokey: 'مفيش مفتاح', badkey: 'المفتاح مش مقبول — جرّب واحد تاني', quota: 'الحد المجاني خلص مؤقتاً، جرّب بعد شوية', net: 'الشبكة قطعت', shape: 'الرد جه ناقص، جرّب تاني' }[e.code] || 'حصلت مشكلة، جرّب تاني';
    toast(m, 3500);
  } finally {
    document.body.style.cursor = '';
  }
}

function grade(g) {
  const r = ui.review;
  const c = r.queue[r.i];
  if (!c) return;
  const idx = store.data.cards.findIndex(x => x.id === c.id);
  const next = review(c, g);
  if (idx >= 0) store.data.cards[idx] = next;
  store.save();
  if (g >= 2) r.right++;
  r.i++; r.flipped = false;
  if (r.i >= r.queue.length) {
    const mins = Math.max(1, Math.round((Date.now() - (r.start || Date.now())) / 60000));
    r.finished = true;
    r.done = r.queue.length;
    store.addSession('review', mins, `${r.queue.length} بطاقة`);
    store.addMemory(`مراجعة ${r.queue.length} بطاقة — ${r.right} صح.`, 'review');
  }
  render();
}

function gymFinish() {
  const g = ui.gym;
  const p = PLANS[g.plan];
  store.data.gym.unshift({ id: 'g' + Date.now().toString(36), ts: Date.now(), plan: p.name, minutes: p.minutes, sets: p.items.length });
  store.data.gym = store.data.gym.slice(0, 100);
  store.addSession('gym', p.minutes, p.name);
  store.addMemory(`تمرين: ${p.name}.`, 'gym');
  ui.gym = { plan: null, i: 0 };
  toast('اتسجل. كده النهارده مش صفر.');
  render();
}

function restTimer(sec) {
  const el = document.getElementById('rest');
  if (!el) return;
  el.hidden = false;
  let left = sec;
  const tick = () => {
    el.textContent = `${String(Math.floor(left / 60)).padStart(2, '0')}:${String(left % 60).padStart(2, '0')}`;
    if (left <= 0) { clearInterval(iv); el.textContent = 'خلصت الراحة'; return; }
    left--;
  };
  tick();
  const iv = setInterval(tick, 1000);
}

function download(name, text) {
  const blob = new Blob([text], { type: 'application/json;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

async function act(el, e) {
  const a = el.dataset.act;
  switch (a) {
    case 'goto': route(el.dataset.route); break;
    case 'start-review': startReview(); break;
    case 'flip': ui.review.flipped = !ui.review.flipped; render(); break;
    case 'grade': grade(Number(el.dataset.g)); break;
    case 'suggest': ui.study.topic = el.dataset.topic; render(); break;
    case 'set-lang': ui.study.lang = el.dataset.v; render(); break;
    case 'set-depth': ui.study.depth = el.dataset.v; render(); break;
    case 'gather': doGather(); break;
    case 'build-pack': {
      if (!ui.study.items.length) return toast('اجمع المصادر الأول');
      ui.pack = buildPack(ui.study.topic, ui.study.items);
      ui.packTopic = ui.study.topic;
      ui.quiz = { answers: {} };
      route('pack');
      break;
    }
    case 'build-twin': buildTwinPack(); break;
    case 'save-pack': savePack(); break;
    case 'quiz-answer': {
      const i = Number(el.dataset.i);
      if (ui.quiz.answers[i] != null) return;
      ui.quiz.answers[i] = el.dataset.opt;
      render();
      break;
    }
    case 'open-topic': {
      const t = store.data.topics.find(x => x.id === el.dataset.id);
      if (!t) return;
      ui.pack = t.pack; ui.packTopic = t.title; ui.quiz = { answers: {} };
      route('pack');
      break;
    }
    case 'paste-source': {
      const text = (document.getElementById('paste-text') || {}).value || '';
      const title = (document.getElementById('paste-title') || {}).value || '';
      if (text.trim().length < 80) return toast('النص قصير — الصق شوية كلام أكتر');
      ui.study.items = [pasteSource(title, text), ...(ui.study.items || [])];
      if (!ui.study.topic) ui.study.topic = title || 'ملاحظات محاضرة';
      toast('اتضاف كمصدر');
      render();
      break;
    }
    case 'drill': {
      const c = store.data.cards.find(x => x.id === el.dataset.id);
      if (!c) return;
      ui.review = { queue: [c], i: 0, flipped: false, done: 0, right: 0, start: Date.now(), finished: false };
      route('cards');
      break;
    }
    case 'sample': {
      ui.pack = SAMPLE.pack;
      ui.packTopic = SAMPLE.topic;
      ui.study.items = SAMPLE.sources.map(x => ({ ...x, text: '' }));
      ui.study.topic = SAMPLE.topic;
      ui.quiz = { answers: {} };
      route('pack');
      break;
    }
    case 'ics': {
      const ics = buildICS(store.data.cards, store.data.profile, 14);
      const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'naseej-plan.ics';
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      toast('افتح الملف وسيبه يضيف للتقويم');
      break;
    }
    case 'clear-key': {
      store.data.twin.apiKey = '';
      store.save();
      toast('المفتاح اتمسح من الجهاز');
      render();
      break;
    }
    case 'dismiss-ios': {
      store.data.flags = { ...(store.data.flags || {}), iosHint: true };
      store.save();
      render();
      break;
    }
    case 'gym-plan': ui.gym = { plan: el.dataset.plan, i: 0 }; route('gym'); break;
    case 'gym-done': {
      ui.gym.i++;
      if (Math.random() < 0.5) toast(PUSH_LINES[Math.floor(Math.random() * PUSH_LINES.length)]);
      render();
      break;
    }
    case 'gym-skip': ui.gym.i++; render(); break;
    case 'gym-rest': restTimer(PLANS[ui.gym.plan].items[ui.gym.i].rest); break;
    case 'gym-exit': ui.gym = { plan: null, i: 0 }; render(); break;
    case 'gym-finish': gymFinish(); break;
    case 'set-tone': store.data.twin.tone = el.dataset.v; store.save(); render(); break;
    case 'save-profile': {
      const g = id => (document.getElementById(id) || {}).value || '';
      store.data.profile = {
        ...store.data.profile,
        name: g('p-name').trim(), year: g('p-year').trim(), uni: g('p-uni').trim(),
        examDate: g('p-exam'), goal: g('p-goal').trim(),
        weak: g('p-weak').split(/[,،]/).map(x => x.trim()).filter(Boolean),
      };
      store.save();
      store.addMemory('حدّثت بياناتي عند التوأم.', 'profile');
      toast('اتحفظ');
      render();
      break;
    }
    case 'save-twin': {
      const g = id => (document.getElementById(id) || {}).value || '';
      store.data.twin.name = g('t-name').trim() || 'نسيج';
      store.data.twin.apiKey = g('t-key').trim();
      store.save();
      toast(store.data.twin.apiKey ? 'وضع التوأم اتفعّل' : 'اتحفظ');
      render();
      break;
    }
    case 'test-key': {
      if (!twin.hasKey(store.data)) return toast('ضيف مفتاح الأول، أو كمّل بالوضع الاستخراجي');
      toast('بجرب…');
      try {
        const line = await twin.coachLine(`الطالب عنده ${store.dueCards().length} بطاقة مستحقة، و${store.streak()} يوم متواصل.`, store.data.twin);
        toast('التوأم قال: ' + line, 5000);
      } catch (err) { toast(err.code === 'badkey' ? 'المفتاح مش مقبول' : 'المفتاح مش شغال دلوقتي', 3500); }
      break;
    }
    case 'add-note': {
      const v = (document.getElementById('mem-text') || {}).value || '';
      if (!v.trim()) return;
      store.addMemory(v.trim(), 'note');
      render();
      toast('اتكتب في الذاكرة');
      break;
    }
    case 'export': download(`naseej-memory-${store.dayKey()}.json`, store.exportJSON()); store.markExport(); render(); break;
    case 'import': { const f = document.getElementById('import-file'); if (f) f.click(); break; }
    case 'reset': {
      if (confirm('هتمسح كل الذاكرة والبطاقات من الجهاز. متأكد؟')) { store.reset(); route('home'); toast('اتمسح'); }
      break;
    }
  }
}

document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-act]');
  if (!el) return;
  if (el.tagName === 'A' && el.dataset.act === 'goto') e.preventDefault();
  act(el, e);
});

document.addEventListener('change', (e) => {
  if (e.target && e.target.id === 'import-file' && e.target.files && e.target.files[0]) {
    const f = e.target.files[0];
    const rd = new FileReader();
    rd.onload = () => {
      try { store.importJSON(String(rd.result)); toast('اتستورد'); route('home'); }
      catch (err) { toast('الملف مش سليم'); }
    };
    rd.readAsText(f);
  }
});

window.addEventListener('hashchange', () => {
  const r = (location.hash || '#/home').replace('#/', '') || 'home';
  if (r !== ui.route) { ui.route = r; render(); }
});

// اطلب من المتصفح إنه ميسمحش البيانات بسهولة (مش مضمون، بس بيساعد)
store.persist();

// تشغيل
const start = (location.hash || '#/home').replace('#/', '') || 'home';
ui.route = start === 'pack' ? 'home' : start;
render();

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
}
