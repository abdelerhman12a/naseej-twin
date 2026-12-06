// يصوغ المصادر على مقاسك: خلاصة، نقاط، بطاقات، كويز — من غير أي مفتاح.
import { terms } from './sources.js?v=13';

const AR_STOP = new Set('هو هي هم ان أن إن كان كانت هذا هذه ذلك التي الذي من في على عن مع إلى الى أو او ثم قد لقد كما لكن بين بعد قبل عند حتى اذا إذا كل بعض غير حيث وهو وهي فيه فيها به بها له لها عليه عليها'.split(/\s+/));

export function sentences(text = '') {
  return String(text)
    .replace(/\s+/g, ' ')
    .split(/(?<=[.!?؟])\s+(?=[A-Z\u0600-\u06FF0-9])|\s*\|\s*/u)
    .map(s => s.trim())
    .filter(s => s.length >= 50 && s.length <= 620);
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
    score += topicSet.has(t) ? w * 2.9 : w * 0.28;
  }
  score = score / Math.sqrt(1 + toks.length / 14);
  if (/\b(is|are|means|causes|results in|leads to)\b|يسبب|يعني|بيسبب|نتيجة/i.test(s)) score *= 1.12;
  if (/\d+\s?%|\d+\s?(mg|ml|days?|hours?|سنين|سنة|أيام)/i.test(s)) score *= 1.06; // جملة فيها رقم = معلومة محددة
  if (/^\d+[.)]/.test(s)) score *= 0.9;
  if ((s.match(/\(/g) || []).length > 3) score *= 0.9;
  return score;
}

const trim = (s, n = 230) => (s.length <= n ? s : s.slice(0, n).replace(/[,،;]\s*\S*$/, '') + '…');

const tierOf = (s) => (s.type === 'wiki' || s.type === 'notes') ? 0 : (s.kind === 'review' ? 1 : 2);

export function buildPack(topic, sources) {
  const usableAll = sources.filter(s => s.text && s.text.length > 60);
  // الترتيب بيفرق: المفهوم (ويكيبيديا/ملاحظاتك) الأول، بعده المراجعات والأدلة،
  // والأبحاث الأولية بتبقى «للتعمق» مش أساس الحزمة.
  let usable = usableAll.filter(s => tierOf(s) <= 1);
  if (usable.length < 2) usable = usableAll.slice(0, 4);
  const extra = usableAll.filter(s => !usable.includes(s));
  const all = [];
  usable.forEach((s, si) => {
    sentences(s.text).forEach((txt, oi) => all.push({ txt, si, oi, src: s }));
  });
  const topicSet = new Set(terms(topic));
  const idf = idfMap(all.map(x => x.txt));
  all.forEach(x => { x.score = scoreSentence(x.txt, topicSet, idf); });
  const ranked = [...all].sort((a, b) => b.score - a.score);

  // خلاصة: أهم ٤ جمل، ومحاولة إنها تيجي من أكتر من مصدر
  const briefPick = [];
  const usedSrc = new Set();
  for (const x of ranked) {
    if (briefPick.length >= 4) break;
    if (briefPick.length < 3 && usedSrc.has(x.si) && ranked.length > 12) continue;
    briefPick.push(x);
    usedSrc.add(x.si);
  }
  briefPick.sort((a, b) => (tierOf(a.src) - tierOf(b.src)) || a.si - b.si || a.oi - b.oi);
  const brief = briefPick.map(x => trim(x.txt, 210)).join(' ');

  const points = [];
  const seenSig = new Set();
  const topScore = ranked.length ? ranked[0].score : 0;
  const floor = topScore * 0.38;
  const bySubstance = [...ranked].sort((a, b) => (tierOf(b.src) - tierOf(a.src)) || (b.score - a.score));
  for (const x of bySubstance) {
    if (points.length >= 7) break;
    if (points.length >= 3 && x.score < floor) break;
    const sig = terms(x.txt).slice(0, 6).join(' ');
    if (seenSig.has(sig)) continue;
    seenSig.add(sig);
    points.push({ text: trim(x.txt, 230), from: x.src.title, url: x.src.url, site: x.src.site });
  }

  // بطاقات: تعريف + حشو فراغات (بنفضّل المصطلح الطبي الإنجليزي)
  const cards = [];
  const wiki = usable.find(s => s.type === 'wiki');
  if (wiki) {
    const first = sentences(wiki.text)[0] || wiki.text;
    if (first.length > 50) cards.push({ q: `إيه أهم تعريف لـ «${topic.trim()}»؟`, a: trim(first, 320), type: 'def' });
  }
  const tf = new Map();
  for (const x of ranked.slice(0, 14)) for (const t of new Set(terms(x.txt))) tf.set(t, (tf.get(t) || 0) + 1);
  const isLatin = t => /^[A-Za-z][A-Za-z\-]+$/.test(t);
  const cand = [...tf.entries()]
    .filter(([t]) => t.length >= 4 && !AR_STOP.has(t) && !/^\d+$/.test(t))
    .sort((a, b) => (isLatin(b[0]) - isLatin(a[0])) || (b[1] - a[1]))
    .map(([t]) => t)
    .slice(0, 26);

  const usedTerms = new Set();
  for (const x of ranked) {
    if (cards.length >= 10) break;
    if (x.txt.length < 70) continue;
    for (const t of cand) {
      if (usedTerms.has(t)) continue;
      const re = new RegExp(`(^|[^\\p{L}])(${t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})(?=$|[^\\p{L}])`, 'iu');
      if (re.test(x.txt)) {
        usedTerms.add(t);
        cards.push({ q: trim(x.txt.replace(re, (m, p1) => `${p1}______`), 320), a: t, type: 'cloze' });
        break;
      }
    }
  }

  // بطاقات «ليه/إيه اللي بيحصل» — بتختبر الربط السببي مش استرجاع كلمة
  const CAUSE = /(because|due to|results in|leads to|causes|triggered by|mediated by|يسبب|بيسبب|نتيجة ل|بسبب|يؤدي إلى|بيؤدي)/i;
  let whyCount = 0;
  for (const x of ranked) {
    if (whyCount >= 3 || cards.length >= 12) break;
    if (!CAUSE.test(x.txt)) continue;
    const words = x.txt.split(' ');
    if (words.length < 12) continue;
    const head = words.slice(0, Math.min(14, words.length)).join(' ');
    if (cards.some(c => c.a === head)) continue;
    cards.push({ q: `كمّل: ${trim(head, 180)} …`, a: trim(x.txt, 300), type: 'why' });
    whyCount++;
  }

  const quiz = [];
  for (const c of cards.slice(0, 10)) {
    if (quiz.length >= 5) break;
    if (c.q.indexOf('______') < 0) continue;
    const pool = cand.filter(t => t !== c.a && isLatin(t) === isLatin(c.a));
    const distract = pool.sort(() => Math.random() - 0.5).slice(0, 3);
    if (distract.length < 3) continue;
    quiz.push({ q: c.q, options: [c.a, ...distract].sort(() => Math.random() - 0.5), answer: c.a });
  }

  return {
    brief, points, cards, quiz, mode: 'extractive',
    extra: extra.map(s => ({ title: s.title, url: s.url, site: s.site, year: s.year })),
    stats: { sources: usable.length, sentences: all.length, cards: cards.length, quiz: quiz.length },
    builtAt: Date.now(),
  };
}
