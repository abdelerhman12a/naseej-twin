// نسيج — التخزين والذاكرة. كل حاجة على جهازك: مفيش سيرفر ومفيش حساب.
const KEY = 'naseej.v1';
export const DAY = 86400000;
export const uid = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4);

const fresh = () => ({
  version: 1,
  createdAt: Date.now(),
  profile: { name: '', year: '', uni: '', examDate: '', goal: '', weak: [] },
  twin: { name: 'نسيج', tone: 'balanced', apiKey: '', model: 'gemini-flash-latest', fullMode: false },
  memory: [],   // {id, ts, kind, text}
  topics: [],   // {id, title, lang, ts, sources:[], pack:{brief,points,cards,quiz,mode}}
  cards: [],    // {id, topicId, topic, q, a, due, ease, reps, lapses, last}
  sessions: [], // {id, ts, kind, minutes, note}
  gym: [],      // {id, ts, plan, minutes, sets}
  days: {},     // 'YYYY-MM-DD': count
});

function read() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return fresh();
    const d = JSON.parse(raw);
    return Object.assign(fresh(), d, {
      profile: Object.assign(fresh().profile, d.profile || {}),
      twin: Object.assign(fresh().twin, d.twin || {}),
    });
  } catch { return fresh(); }
}

export const store = {
  data: read(),
  save() {
    try { localStorage.setItem(KEY, JSON.stringify(this.data)); }
    catch (e) { console.warn('save failed', e); }
  },
  dayKey(ts = Date.now()) {
    const d = new Date(ts);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  },
  markDay() {
    const k = this.dayKey();
    this.data.days[k] = (this.data.days[k] || 0) + 1;
    this.save();
  },
  streak() {
    const days = this.data.days;
    let n = 0;
    const d = new Date();
    for (let i = 0; i < 400; i++) {
      const k = this.dayKey(d.getTime());
      if (days[k]) { n++; d.setDate(d.getDate() - 1); }
      else if (i === 0) { d.setDate(d.getDate() - 1); } // النهارده لسه ما بدأش
      else break;
    }
    return n;
  },
  week() {
    const out = [];
    const d = new Date();
    for (let i = 6; i >= 0; i--) {
      const x = new Date(d.getTime() - i * DAY);
      const k = this.dayKey(x.getTime());
      out.push({ label: ['أحد', 'اتنين', 'تلات', 'أربع', 'خميس', 'جمعة', 'سبت'][x.getDay()], on: !!this.data.days[k] });
    }
    return out;
  },
  addMemory(text, kind = 'note') {
    this.data.memory.unshift({ id: uid(), ts: Date.now(), kind, text });
    this.data.memory = this.data.memory.slice(0, 400);
    this.save();
  },
  addSession(kind, minutes, note = '') {
    this.data.sessions.unshift({ id: uid(), ts: Date.now(), kind, minutes, note });
    this.data.sessions = this.data.sessions.slice(0, 300);
    this.markDay();
    this.save();
  },
  dueCards(now = Date.now()) {
    return this.data.cards.filter(c => (c.due || 0) <= now);
  },
  addCards(cards, topic) {
    for (const c of cards) {
      if (this.data.cards.some(x => x.q === c.q)) continue;
      this.data.cards.push({ id: uid(), topicId: topic.id, topic: topic.title, q: c.q, a: c.a, due: Date.now(), ease: 2.5, reps: 0, lapses: 0, last: 0 });
    }
    this.save();
  },
  addTopic(t) {
    this.data.topics.unshift(t);
    this.data.topics = this.data.topics.slice(0, 60);
    this.save();
  },
  exportJSON() {
    return JSON.stringify({ ...this.data, exportedAt: new Date().toISOString() }, null, 2);
  },
  importJSON(str) {
    const d = JSON.parse(str);
    if (!d || typeof d !== 'object' || !d.version) throw new Error('ملف مش بتاع نسيج');
    this.data = Object.assign(fresh(), d, {
      profile: Object.assign(fresh().profile, d.profile || {}),
      twin: Object.assign(fresh().twin, d.twin || {}),
    });
    this.save();
  },
  reset() { this.data = fresh(); this.save(); },
  // سطر البروفايل اللي التوأم بيستخدمه في كل حاجة
  contextLine() {
    const p = this.data.profile;
    const bits = [];
    if (p.name) bits.push(`الاسم: ${p.name}`);
    if (p.year) bits.push(`السنة الدراسية: ${p.year}`);
    if (p.uni) bits.push(`الجامعة: ${p.uni}`);
    if (p.examDate) bits.push(`أقرب امتحان: ${p.examDate}`);
    if (p.goal) bits.push(`الهدف: ${p.goal}`);
    if (p.weak && p.weak.length) bits.push(`نقاط ضعف: ${p.weak.join('، ')}`);
    return bits.join(' | ');
  },
};
