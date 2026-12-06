// يصوغ المصادر على مقاسك: خلاصة، نقاط، بطاقات، كويز — من غير أي مفتاح.
import { terms } from './sources.js';

const AR_STOP = new Set('هو هي هم ان أن إن كان كانت هذا هذه ذلك التي الذي من في على عن مع إلى الى أو او ثم قد لقد كما لكن بين بعد قبل عند حتى اذا إذا كل بعض غير حيث وهو وهي فيه فيها به بها له لها عليه عليها'.split(/\s+/));

export function sentences(text = '') {
  return text.replace(/\s+/g, ' ').split(/(?<=[.!?؟۔])\s+|\s*\|\s*/)
    .map(s => s.trim())
    .filter(s => s.length >= 45 && s.length <= 520);
}

function idfMap(all) {
  const df = new Map();
  const docs = all.map(s => new Set(terms(s)));
  for (const d of docs) for (const t of d) df.set(t, (df.get(t) || 0) + 1);
  const N = Math.max(1, docs.length);
  const idf = new Map();
  for (const [t, n] of df) idf.set(t, Math.log(1 + N / (1 + n)));
  return idf;
}

function scoreSentence(s, topicSet, idf) {
  const toks = terms(s);
  if (!toks.length) return 0;
  let score = 0;
  const seen = new Set();
  for (const t of toks) {
    if (seen.has(t)) continue;
    seen.add(t);
    const w = idf.get(t) || 0.4;
    if (topicSet.has(t)) score += w * 2.2;
    else score += w * 0.35;
  }
  score = score / Math.sqrt(1 + toks.length / 14);
  if (/\b(is|are|means|causes|results in|leads to|يسبب|يعني|هو|هي|بيسبب)\b/.test(s)) score *= 1.12;
  if (/^\d+[.)]/.test(s)) score *= 0.9;
  return score;
}

const trim = (s, n = 230) => (s.length <= n ? s : s.slice(0, n).replace(/[,،;]\s*\S*$/, '') + '…');

export function buildPack(topic, sources) {
  const usable = sources.filter(s => s.text && s.text.length > 60);
  const all = [];
  usable.forEach((s, si) => {
    sentences(s.text).forEach((txt, oi) => all.push({ txt, si, oi, src: s }));
  });
  const topicSet = new Set(terms(topic));
  const idf = idfMap(all.map(x => x.txt));
  all.forEach(x => { x.score = scoreSentence(x.txt, topicSet, idf); });
  const ranked = [...all].sort((a, b) => b.score - a.score);

  // خلاصة: أفضل ٤ جمل بترتيب ظهورها
  const briefPick = [];
  const used = new Set();
  for (const x of ranked) {
    if (briefPick.length >= 4) break;
    const key = x.txt.slice(0, 40);
    if (used.has(key)) continue;
    used.add(key);
    briefPick.push(x);
  }
  briefPick.sort((a, b) => a.si - b.si || a.oi - b.oi);
  const brief = briefPick.map(x => x.txt).join(' ');

  // نقاط: أفضل ٧، كل واحدة منسوبة لمصدرها
  const points = [];
  const seen = new Set();
  for (const x of ranked) {
    if (points.length >= 7) break;
    const sig = terms(x.txt).slice(0, 6).join(' ');
    if (seen.has(sig)) continue;
    seen.add(sig);
    points.push({ text: trim(x.txt, 260), from: x.src.title, url: x.src.url, site: x.src.site });
  }

  // بطاقات: تعريف + حشو فراغات
  const cards = [];
  const wiki = usable.find(s => s.type === 'wiki');
  if (wiki) {
    const first = sentences(wiki.text)[0] || wiki.text;
    if (first.length > 50) {
      const shortTitle = topic.replace(/\s+/g, ' ').trim();
      cards.push({ q: `إيه أهم تعريف لـ «${shortTitle}»؟`, a: trim(first, 320) });
    }
  }
  const cand = [];
  const tf = new Map();
  for (const x of ranked.slice(0, 12)) for (const t of new Set(terms(x.txt))) tf.set(t, (tf.get(t) || 0) + 1);
  for (const [t, n] of [...tf.entries()].sort((a, b) => b[1] - a[1])) {
    if (t.length < 4 || AR_STOP.has(t) || /^\d+$/.test(t)) continue;
    cand.push(t);
    if (cand.length >= 24) break;
  }
  const usedTerms = new Set();
  for (const x of ranked) {
    if (cards.length >= 9) break;
    for (const t of cand) {
      if (usedTerms.has(t)) continue;
      const re = new RegExp(`(^|[^\\p{L}])(${t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})(?=$|[^\\p{L}])`, 'iu');
      if (re.test(x.txt)) {
        usedTerms.add(t);
        cards.push({
          q: trim(x.txt.replace(re, (m, p1) => `${p1}______`), 300),
          a: t,
        });
        break;
      }
    }
  }

  // كويز: ٥ أسئلة اختيار من متعدد من نفس البطاقات
  const quiz = [];
  const pool = cand.filter(t => !/^\d+$/.test(t));
  for (const c of cards.slice(0, 8)) {
    if (quiz.length >= 5) break;
    const blank = c.q.indexOf('______');
    if (blank < 0) continue;
    const distract = pool.filter(t => t !== c.a).sort(() => Math.random() - 0.5).slice(0, 3);
    if (distract.length < 3) continue;
    const opts = [c.a, ...distract].sort(() => Math.random() - 0.5);
    quiz.push({ q: c.q, options: opts, answer: c.a });
  }

  return {
    brief, points, cards, quiz,
    mode: 'extractive',
    stats: { sources: usable.length, sentences: all.length, cards: cards.length, quiz: quiz.length },
    builtAt: Date.now(),
  };
}
