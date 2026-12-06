// وضع التوأم الكامل: اختياري. بيستخدم مفتاح Gemini المجاني بتاعك، وبيتخزن على جهازك بس.
const ENDPOINT = (model) => `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;

export class TwinError extends Error {
  constructor(code, msg) { super(msg || code); this.code = code; }
}

async function call(prompt, { key, model = 'gemini-flash-latest', json = false, temperature = 0.55, maxTokens = 2600 } = {}) {
  if (!key) throw new TwinError('nokey', 'مفيش مفتاح');
  const body = {
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
    generationConfig: { temperature, maxOutputTokens: maxTokens, ...(json ? { responseMimeType: 'application/json' } : {}) },
  };
  let r;
  try {
    r = await fetch(ENDPOINT(model), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(60000),
    });
  } catch (e) {
    throw new TwinError('net', 'الشبكة قطعت. جرّب تاني.');
  }
  if (!r.ok) {
    let msg = '';
    try { const j = await r.json(); msg = (j.error && j.error.message) || ''; } catch (_) {}
    if (r.status === 400 && /API key/i.test(msg)) throw new TwinError('badkey', 'المفتاح مش مقبول');
    if (r.status === 403) throw new TwinError('badkey', 'المفتاح مش مسموح');
    if (r.status === 429) throw new TwinError('quota', 'الحد المجاني خلص مؤقتاً');
    throw new TwinError('http', msg || `خطأ ${r.status}`);
  }
  const j = await r.json();
  const parts = (j.candidates && j.candidates[0] && j.candidates[0].content && j.candidates[0].content.parts) || [];
  const text = parts.map(p => p.text || '').join('').trim();
  if (!text) throw new TwinError('empty', 'التوأم مرجعش حاجة');
  return text;
}

function parseJSON(text) {
  let t = text.trim().replace(/^```(?:json)?/i, '').replace(/```$/, '').trim();
  const a = t.indexOf('{'), b = t.lastIndexOf('}');
  if (a >= 0 && b > a) t = t.slice(a, b + 1);
  return JSON.parse(t);
}

export function hasKey(s) { return !!(s.twin && s.twin.apiKey && s.twin.apiKey.trim()); }

export async function shapePack(topic, sources, profile, settings) {
  const src = sources.map((s, i) => `[${i + 1}] ${s.title} — ${s.site}${s.year ? ' (' + s.year + ')' : ''}\n${(s.text || '').slice(0, 1400)}`).join('\n\n');
  const prompt = `انت «${settings.name || 'نسيج'}»، توأم رقمي لطالب طب مصري. بتتكلم مصري بسيط وواضح، وبتحافظ على المصطلحات الطبية بالإنجليزي زي ما هي (مثلاً: "inflammatory response" تفضل إنجليزي).
مهمتك: تحوّل المصادر دي لحزمة مذاكرة على مقاسه هو بالظبط.
${profile ? 'معلومات عنه: ' + profile : ''}

قواعد صارمة:
1. استخدم المصادر دي بس. لو حاجة مش موجودة فيها، متخترعهاش.
2. مفيش حشو ولا مقدمات. كل جملة فيها معلومة.
3. الخلاصة تشرح الفكرة كأنك بتشرحها لصاحبك في ٣٠ ثانية.
4. البطاقات سؤال قصير وجواب مباشر (سطرين بالكتير).
5. الكويز ٤ اختيارات، إجابة واحدة صح، والغلط يكون قريب من الصح مش هزار.
6. اللغة: عربي مصري + المصطلح الطبي إنجليزي.

الموضوع: ${topic}

المصادر:
${src}

رجّع JSON بالشكل ده بالظبط:
{"brief":"...","points":[{"text":"...","source":1}],"cards":[{"q":"...","a":"..."}],"quiz":[{"q":"...","options":["..","..","..",".."],"answer":"..","why":".."}]}
brief أقصى ٧٥٠ حرف. points من ٥ لـ٧. cards من ٨ لـ١٢. quiz من ٤ لـ٦.`;

  const text = await call(prompt, { key: settings.apiKey, model: settings.model, json: true, maxTokens: 3200 });
  const d = parseJSON(text);
  const pack = {
    brief: String(d.brief || '').trim(),
    points: (d.points || []).map(p => ({
      text: String(p.text || '').trim(),
      from: (sources[(Number(p.source) || 1) - 1] || {}).title || '',
      url: (sources[(Number(p.source) || 1) - 1] || {}).url || '',
      site: (sources[(Number(p.source) || 1) - 1] || {}).site || '',
    })).filter(p => p.text),
    cards: (d.cards || []).map(c => ({ q: String(c.q || '').trim(), a: String(c.a || '').trim() })).filter(c => c.q && c.a),
    quiz: (d.quiz || []).map(q => ({
      q: String(q.q || '').trim(),
      options: (q.options || []).map(String).slice(0, 4),
      answer: String(q.answer || '').trim(),
    })).filter(q => q.q && q.options.length === 4 && q.answer),
    mode: 'twin',
    builtAt: Date.now(),
    stats: { sources: sources.length, cards: (d.cards || []).length, quiz: (d.quiz || []).length },
  };
  if (!pack.brief || !pack.cards.length) throw new TwinError('shape', 'الرد مش مكتمل');
  return pack;
}

export async function coachLine(ctx, settings) {
  const prompt = `انت توأم رقمي شخصي. اكتب سطر واحد بس (أقصى ١٤ كلمة) بالعامية المصرية، نبرتك ${settings.tone === 'tough' ? 'حازمة وحماسية' : settings.tone === 'warm' ? 'دافئة ومشجعة' : 'متوازنة، صاحب مش مدرب'}.
السياق: ${ctx}
مفيش مقدمات ولا علامات تنصيص. السطر بس.`;
  const text = await call(prompt, { key: settings.apiKey, model: settings.model, temperature: 0.9, maxTokens: 120 });
  return text.replace(/^["'«]|["'»]$/g, '').split('\n')[0].slice(0, 160);
}
