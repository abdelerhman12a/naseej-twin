import { store } from './store.js?v=13';
import { humanDue } from './srs.js?v=13';
import { PLANS } from './gym.js?v=13';

export const esc = (s = '') => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function todayLine() {
  try { return new Intl.DateTimeFormat('ar-EG', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date()); }
  catch { return ''; }
}

export function daysTo(dateStr) {
  if (!dateStr) return null;
  const d = new Date(dateStr + 'T00:00:00');
  if (isNaN(d)) return null;
  return Math.ceil((d - new Date()) / 86400000);
}

export function coachLocal() {
  const due = store.dueCards().length;
  const st = store.streak();
  const p = store.data.profile;
  const tone = store.data.twin.tone || 'balanced';
  const d = daysTo(p.examDate);
  let line = '';
  if (due > 0) line = `عندك ${due} بطاقة مستحقة. عشر دقايق وتخلص.`;
  else if (!store.data.topics.length) line = 'ابدأ بموضوع واحد النهارده، وأنا أجهزلك باقي الحكاية.';
  else if (d !== null && d >= 0) line = `فاضل ${d} يوم على امتحانك. نبدأ؟`;
  else line = 'مفيش مستحق. تحب نفتح موضوع جديد؟';
  if (tone === 'tough' && due > 0) line = `${due} بطاقة مستحقة. مفيش أعذار، ابدأ.`;
  if (tone === 'warm' && due > 0) line = `${due} بطاقة صغيرة وخلصنا. أنا معاك.`;
  if (st >= 3) line += ` ${st} يوم ورا بعض.`;
  return line;
}

const badge = (t) => t === 'wiki' ? '<span class="badge wiki">ويكيبيديا</span>'
  : t === 'pmc' ? '<span class="badge pmc">ورقة علمية</span>'
  : t === 'oa' ? '<span class="badge oa">OpenAlex</span>'
  : '<span class="badge">ملاحظاتك</span>';

/* ───────────── الرئيسية ───────────── */
export function home(ui) {
  const s = store.data;
  const due = store.dueCards().length;
  const st = store.streak();
  const week = store.week();
  const name = (s.profile.name || '').trim();
  const recent = s.topics.slice(0, 3);
  const weak = (s.profile.weak || []).slice(0, 4);
  const d = daysTo(s.profile.examDate);
  const onboarded = !!(name || s.profile.year);
  const nextDue = s.cards.filter(c => (c.due || 0) > Date.now()).sort((a, b) => a.due - b.due)[0];
  const weakCards = s.cards.filter(c => (c.lapses || 0) > 0 || (c.ease || 2.5) < 2.2).slice(0, 6);

  return `
  <header class="hero">
    <div class="kicker">${esc(todayLine())}</div>
    <h1>${name ? `أهلاً يا ${esc(name)}` : 'أهلاً بيك'}</h1>
    <p class="sub">${esc(coachLocal())}</p>
  </header>

  ${store.needsBackup() ? `<div class="card tight" style="border-color:rgba(245,194,107,.35)">
    <div class="between"><span class="small">مفيش نسخة احتياطية قريبة. الذاكرة على المتصفح بس.</span>
    <button class="btn sm amber" data-act="export">نزّل نسخة</button></div></div>` : ''}
  ${store.isIOS() && !(s.flags && s.flags.iosHint) ? `<div class="card tight">
    <div class="between"><span class="small">على الآيفون: ثبّت نسيج من زر المشاركة ← «إضافة إلى الشاشة الرئيسية»، عشان سفاري ميمسحش البيانات.</span>
    <button class="btn sm ghost" data-act="dismiss-ios">تمام</button></div></div>` : ''}

  ${!onboarded ? `
  <div class="card" style="border-color:rgba(245,194,107,.35)">
    <h3>قبل أي حاجة: عرّف التوأم عليك</h3>
    <p>الاسم، السنة، وامتحانك الجاي. تلات حقول وخلاص — وبعدها كل حاجة تبقى على مقاسك.</p>
    <button class="btn amber wide" style="margin-top:12px" data-act="goto" data-route="twin">عرّفه عليّا</button>
  </div>` : ''}

  <div class="card">
    <div class="between">
      <h3 style="margin:0">النهارده</h3>
      <span class="chip ${due ? 'mint' : 'ghost'}">${due ? due + ' مستحق' : 'مفيش مستحق'}</span>
    </div>
    <div class="stats" style="margin-top:14px">
      <div class="stat"><b>${st}</b><span>يوم متواصل</span></div>
      <div class="stat"><b>${s.cards.length}</b><span>بطاقة</span></div>
      <div class="stat"><b>${s.topics.length}</b><span>موضوع</span></div>
    </div>
    <div class="week">${week.map(w => `<div class="day ${w.on ? 'on' : ''}" role="img" aria-label="${esc(w.label)}: ${w.on ? 'فيه مذاكرة' : 'مفيش'}"><i></i>${w.label}</div>`).join('')}</div>
    <button class="btn primary wide" style="margin-top:16px" data-act="${due ? 'start-review' : 'goto'}" data-route="study">
      ${due ? `راجع ${due} بطاقة` : 'ابدأ جلسة مذاكرة'}
    </button>
    ${due ? `<button class="btn ghost wide" style="margin-top:8px" data-act="goto" data-route="study">موضوع جديد بدل كده</button>` : ''}
  </div>

  <div class="card tight">
    <div class="between"><span class="muted small">المراجعة الجاية</span><b>${nextDue ? humanDue(nextDue.due) : 'لسه مفيش'}</b></div>
    ${d !== null && d >= 0 ? `<div class="kv" style="margin-top:6px"><span class="muted small">أقرب امتحان</span><b>${d === 0 ? 'النهارده' : 'فاضل ' + d + ' يوم'}</b></div>` : ''}
    <button class="btn ghost sm wide" style="margin-top:10px" data-act="ics">ضيف خطة المراجعة للتقويم</button>
  </div>

  <div class="card">
    <h3>التوأم فاكر</h3>
    ${recent.length ? `<div class="row wrap">${recent.map(t => `<button class="chip" data-act="open-topic" data-id="${t.id}">${esc(t.title)}</button>`).join('')}</div>`
      : '<p>لسه مفيش مواضيع. أول موضوع تذاكره هيتسجل هنا، وأنا مش هنساه.</p>'}
    ${weak.length ? `<div class="row wrap" style="margin-top:10px">${weak.map(w => `<span class="chip rose">ضعف: ${esc(w)}</span>`).join('')}</div>` : ''}
    <button class="btn ghost sm" style="margin-top:12px" data-act="goto" data-route="twin">افتح الذاكرة</button>
  </div>

  ${weakCards.length ? `<div class="card">
    <h3>محتاج تركيز</h3>
    <p class="small">بطاقات غلطت فيها أو جاوبتها بصعوبة. دي اللي تستاهل جلسة لوحدها.</p>
    <div class="row wrap" style="margin-top:10px">${weakCards.map(c => `<button class="chip rose" data-act="drill" data-id="${c.id}">${esc((c.a || '').slice(0, 18))}</button>`).join('')}</div>
  </div>` : ''}

  <div class="card">
    <div class="between"><h3 style="margin:0">الجيم</h3><span class="chip ghost">التوأم بيتمرن معاك</span></div>
    <p style="margin-top:8px">خطة، مؤقت راحة، وتسجيل. من غير ما تفتح تطبيق تاني.</p>
    <button class="btn wide" style="margin-top:12px" data-act="goto" data-route="gym">افتح خطة تمرين</button>
  </div>`;
}

/* ───────────── ذاكر ───────────── */
const SUGGEST = ['Infection & Immunity', 'Pharmacology', 'Pathology', 'Anatomy', 'Physiology', 'Microbiology'];

export function study(ui) {
  const st = ui.study;
  const suggestions = [...new Set([...(store.data.profile.weak || []), ...store.data.topics.map(t => t.title), ...SUGGEST])].slice(0, 8);
  const items = st.items || [];
  return `
  <header class="hero">
    <div class="kicker">ذاكر مع التوأم</div>
    <h1>اكتب الموضوع</h1>
    <p class="sub">أنا هجمع المصادر، أرتّبها، وأصوغها على مستواك — وانت تراجع بس.</p>
  </header>

  <div class="card">
    <label for="topic">الموضوع</label>
    <input id="topic" value="${esc(st.topic)}" placeholder="مثال: acute inflammation" autocomplete="off">
    <div class="row wrap" style="margin-top:10px">
      ${suggestions.map(x => `<button class="chip" data-act="suggest" data-topic="${esc(x)}">${esc(x)}</button>`).join('')}
    </div>
    <button class="btn ghost sm" style="margin-top:10px" data-act="sample">مش عارف تبدأ؟ شوف مثال جاهز</button>
    <div class="field" style="margin-top:14px">
      <label>لغة الصياغة</label>
      <div class="row wrap">
        <button class="chip ${st.lang === 'ar' ? 'mint' : ''}" data-act="set-lang" data-v="ar">عربي + مصطلحات إنجليزي</button>
        <button class="chip ${st.lang === 'en' ? 'mint' : ''}" data-act="set-lang" data-v="en">إنجليزي</button>
      </div>
    </div>
    <div class="field" style="margin-top:14px">
      <label>العمق</label>
      <div class="row wrap">
        <button class="chip ${st.depth === 'quick' ? 'mint' : ''}" data-act="set-depth" data-v="quick">سريع · ٨ مصادر</button>
        <button class="chip ${st.depth === 'deep' ? 'mint' : ''}" data-act="set-depth" data-v="deep">عميق · ١٤ مصدر</button>
      </div>
    </div>
    <button class="btn primary wide" style="margin-top:16px" data-act="gather" ${st.busy ? 'disabled' : ''}>
      ${st.busy ? '<span class="spin"></span> بجمع المصادر…' : 'اجمع المصادر'}
    </button>
    ${st.err ? `<p class="small" style="color:var(--rose);margin-top:10px">${esc(st.err)}</p>` : ''}
  </div>

  ${(st.status || []).length ? `
  <div class="card tight">
    <div class="row wrap">
      ${st.status.map(s => `<span class="chip ${s.ok ? 'mint' : 'ghost'}">${esc(s.name)}${s.ok ? ' · ' + s.n : ' · ' + esc(s.note || 'مفيش')}</span>`).join('')}
    </div>
    ${st.queryUsed ? `<p class="small dim" style="margin-top:8px">بحثت في المصادر العلمية بـ: <b>${esc(st.queryUsed)}</b>${st.cached ? ' · من الكاش' : ''}</p>` : ''}
    ${st.arabicOnly ? `<p class="small" style="color:var(--amber);margin-top:6px">مقدرتش أطلع مصطلح إنجليزي من الكلام العربي، فالمصادر العلمية اتخطت. اكتب المصطلح بالإنجليزي (مثال: acute inflammation) للمصادر الأكاديمية.</p>` : ''}
  </div>` : ''}

  ${items.length ? `
  <div class="card">
    <div class="between"><h3 style="margin:0">المصادر (${items.length})</h3><span class="tag">مرتّبة بالأهمية ليك</span></div>
    <div style="margin-top:12px">
      ${items.map((s, i) => `
        <div class="src">
          <div class="top">
            <div class="title">${esc(s.title)}</div>
            ${badge(s.type)}
          </div>
          <div class="why">${esc((s.why || []).join(' · '))}${s.journal ? ' · ' + esc(s.journal) : ''}${s.year ? ' · ' + s.year : ''}</div>
          ${s.url ? `<a class="small" href="${esc(s.url)}" target="_blank" rel="noopener">افتح المصدر ↗</a>` : ''}
        </div>`).join('')}
    </div>
    <div class="row" style="margin-top:14px">
      <button class="btn primary grow" data-act="build-pack">اصنع الحزمة</button>
      ${store.data.twin.apiKey ? `<button class="btn amber" data-act="build-twin">بوضع التوأم</button>` : ''}
    </div>
    ${!store.data.twin.apiKey ? `<p class="small dim" style="margin-top:10px">وضع التوأم (صياغة وترجمة بالـ AI) محتاج مفتاح Gemini مجاني — تقدر تضيفه من تاب التوأم.</p>` : ''}
  </div>` : ''}

  <details>
    <summary>عندك محاضرة أو PDF؟ الصق النص هنا</summary>
    <p class="small">مش محتاج نت. الصق الكلام وأنا أطلع منه بطاقات وكويز.</p>
    <textarea id="paste-text" placeholder="الصق نص المحاضرة هنا…"></textarea>
    <input id="paste-title" placeholder="عنوان المحاضرة" style="margin-top:10px">
    <button class="btn wide" style="margin-top:10px" data-act="paste-source">ضيفها كمصدر</button>
  </details>`;
}

/* ───────────── الحزمة ───────────── */
export function packView(ui) {
  const p = ui.pack;
  if (!p) return `<div class="card"><p>مفيش حزمة. ابدأ من تاب «ذاكر».</p></div>`;
  const q = ui.quiz || { answers: {} };
  return `
  <header class="hero">
    <div class="kicker">${p.mode === 'twin' ? 'بصياغة التوأم' : 'صياغة استخراجية'}</div>
    <h1>${esc(ui.packTopic)}</h1>
    <p class="sub">${p.stats ? `${p.stats.sources} مصدر · ${p.cards.length} بطاقة · ${p.quiz.length} سؤال` : ''}</p>
  </header>

  <div class="card tight" style="border-color:rgba(247,140,160,.3)">
    <p class="small">للدراسة بس. مش مرجع إكلينيكي، ومش بديل عن المحاضرة أو قرار الطبيب.</p>
  </div>

  <div class="card">
    <h3>الخلاصة في ٣٠ ثانية</h3>
    <p class="lead">${esc(p.brief)}</p>
  </div>

  <div class="card">
    <h3>النقاط اللي تستاهل</h3>
    <ul class="points">
      ${p.points.map(x => `<li>${esc(x.text)}${x.from ? `<span class="from">— ${esc(x.from)}${x.url ? ` · <a href="${esc(x.url)}" target="_blank" rel="noopener">المصدر</a>` : ''}</span>` : ''}</li>`).join('')}
    </ul>
  </div>

  <div class="row" style="margin-top:12px">
    <button class="btn primary grow" data-act="save-pack">احفظ ${p.cards.length} بطاقة</button>
    <button class="btn" data-act="start-review">راجع</button>
  </div>

  ${p.quiz.length ? `
  <div class="card">
    <div class="between"><h3 style="margin:0">اختبر نفسك</h3><span class="tag">${Object.keys(q.answers).length}/${p.quiz.length}</span></div>
    <div style="margin-top:12px">
      ${p.quiz.map((x, i) => {
        const picked = q.answers[i];
        return `<div class="q-item">
          <div>${i + 1}. ${esc(x.q)}</div>
          <div class="opts">
            ${x.options.map(o => {
              const cls = picked == null ? '' : (o === x.answer ? 'right' : (o === picked ? 'wrong' : ''));
              return `<button class="opt ${cls}" data-act="quiz-answer" data-i="${i}" data-opt="${esc(o)}">${esc(o)}</button>`;
            }).join('')}
          </div>
        </div>`;
      }).join('')}
    </div>
  </div>` : ''}

  <details>
    <summary>إزاي التوأم وصل للحزمة دي؟</summary>
    <p>${p.mode === 'twin'
      ? 'المصادر اتقرأت بواسطة Gemini (مفتاحك المجاني)، وطلع منها خلاصة ونقاط وبطاقات بالعامية المصرية مع الحفاظ على المصطلح الطبي إنجليزي.'
      : 'الحزمة دي استخراجية: اختارت أهم الجمل من المصادر بناءً على كلمات الموضوع، ورتّبتها، وحوّلت الكلمات المفتاحية لبطاقات. مفيش أي معلومة من برّه المصادر.'}</p>
  </details>`;
}

/* ───────────── البطاقات ───────────── */
export function cardsView(ui) {
  const r = ui.review;
  const all = store.data.cards.length;
  if (!all) {
    return `<header class="hero"><div class="kicker">مراجعة</div><h1>لسه مفيش بطاقات</h1>
      <p class="sub">كل موضوع بتذاكره بيطلّع بطاقات، والبطاقة بترجع لك في الوقت اللي هتنساها فيه.</p></header>
      <button class="btn primary wide" data-act="goto" data-route="study">ابدأ موضوع</button>`;
  }
  if (r.done && r.i >= r.queue.length) {
    return `<header class="hero"><div class="kicker">خلصت</div><h1>${r.queue.length} بطاقة</h1>
      <p class="sub">${r.right} صح من ${r.queue.length}. ${r.right === r.queue.length ? 'كده تمام.' : 'اللي غلطت فيه رجع تاني بعد شوية.'}</p></header>
      <div class="card"><div class="stats">
        <div class="stat"><b>${r.right}</b><span>صح</span></div>
        <div class="stat"><b>${r.queue.length - r.right}</b><span>محتاج مراجعة</span></div>
        <div class="stat"><b>${store.streak()}</b><span>يوم متواصل</span></div>
      </div></div>
      <button class="btn primary wide" style="margin-top:12px" data-act="goto" data-route="home">تمام</button>`;
  }
  const c = r.queue[r.i];
  if (!c) {
    return `<header class="hero"><div class="kicker">مراجعة</div><h1>مفيش مستحق</h1><p class="sub">كل بطاقاتك مراجَعة. ارتاح أو ابدأ موضوع جديد.</p></header>
      <button class="btn primary wide" data-act="goto" data-route="study">موضوع جديد</button>`;
  }
  const pct = Math.round((r.i / Math.max(1, r.queue.length)) * 100);
  const typeLabel = { def: 'تعريف', cloze: 'مصطلح', why: 'سبب ونتيجة' };
  return `
  <header class="hero">
    <div class="kicker">${esc(c.topic || 'مراجعة')}${c.type ? ' · ' + (typeLabel[c.type] || '') : ''}</div>
    <h1>${r.i + 1} من ${r.queue.length}</h1>
  </header>
  <div class="bar" style="margin-bottom:14px"><i style="width:${pct}%"></i></div>

  <div class="flash" data-act="flip">
    <div class="q">${esc(c.q)}</div>
    ${r.flipped ? `<div class="a">${esc(c.a)}</div>` : `<div class="hint">دوس على البطاقة تشوف الجواب</div>`}
  </div>

  ${r.flipped ? `
  <div class="grades">
    <button class="btn danger" data-act="grade" data-g="0"><b>تاني</b><span>نسيتها</span></button>
    <button class="btn" data-act="grade" data-g="1"><b>صعب</b><span>بالعافية</span></button>
    <button class="btn" data-act="grade" data-g="2"><b>كويس</b><span>فاكرها</span></button>
    <button class="btn primary" data-act="grade" data-g="3"><b>سهل</b><span>ثابتة</span></button>
  </div>` : `<button class="btn primary wide" style="margin-top:12px" data-act="flip">اقلب البطاقة</button>`}

  <p class="small dim center" style="margin-top:14px">${store.data.cards.filter(x => x.due <= Date.now()).length} بطاقة مستحقة دلوقتي</p>`;
}

/* ───────────── الجيم ───────────── */
export function gymView(ui) {
  const g = ui.gym || {};
  if (!g.plan) {
    const logs = store.data.gym.slice(0, 3);
    return `
    <header class="hero"><div class="kicker">الجيم</div><h1>النهارده إيه؟</h1>
      <p class="sub">اختار، وأنا أمشي معاك مجموعة مجموعة.</p></header>
    ${Object.entries(PLANS).map(([k, p]) => `
      <div class="card tight">
        <div class="between">
          <div><b>${esc(p.name)}</b><div class="small muted">${p.items.length} تمارين · ${p.minutes} دقيقة</div></div>
          <button class="btn sm primary" data-act="gym-plan" data-plan="${k}">ابدأ</button>
        </div>
      </div>`).join('')}
    ${logs.length ? `<div class="card"><h3>آخر تمارين</h3>${logs.map(l => `<div class="kv"><span>${esc(l.plan)}</span><span class="muted small">${new Date(l.ts).toLocaleDateString('ar-EG')}</span></div>`).join('')}</div>` : ''}`;
  }
  const p = PLANS[g.plan];
  const i = g.i || 0;
  if (i >= p.items.length) {
    return `<header class="hero"><div class="kicker">خلصت</div><h1>${esc(p.name)}</h1><p class="sub">التمرين خلص. ده اللي اتعمل النهارده.</p></header>
      <div class="card">${p.items.map(x => `<div class="kv"><span>${esc(x.n)}</span><span class="muted">${esc(x.s)}</span></div>`).join('')}</div>
      <button class="btn primary wide" style="margin-top:12px" data-act="gym-finish">سجّل التمرين</button>`;
  }
  const ex = p.items[i];
  return `
  <header class="hero"><div class="kicker">${esc(p.name)}</div><h1>${esc(ex.n)}</h1><p class="sub">${esc(ex.s)}</p></header>
  <div class="bar" style="margin-bottom:14px"><i style="width:${Math.round(i / p.items.length * 100)}%"></i></div>
  <div class="card">
    <p class="lead">${esc(ex.cue)}</p>
    <div class="row" style="margin-top:14px">
      <button class="btn primary grow" data-act="gym-done">خلّصت المجموعة</button>
      <button class="btn" data-act="gym-rest">راحة ${ex.rest}ث</button>
    </div>
    <div id="rest" class="timer" hidden>00:00</div>
  </div>
  <div class="row" style="margin-top:12px">
    <button class="btn ghost grow" data-act="gym-skip">تخطى</button>
    <button class="btn ghost" data-act="gym-exit">خروج</button>
  </div>
  <p class="small dim center" style="margin-top:14px">${esc(p.items.map(x => x.n).join(' · '))}</p>`;
}

/* ───────────── التوأم ───────────── */
export function twinView(ui) {
  const s = store.data;
  const p = s.profile, t = s.twin;
  const mem = s.memory.slice(0, 14);
  return `
  <header class="hero"><div class="kicker">التوأم</div><h1>${esc(t.name || 'نسيج')}</h1>
    <p class="sub">الذاكرة هي الرابط بينك وبينه. مفيش سيرفر بتاعنا بيقراها — ولو ضفت مفتاح، الصياغة بتحصل على جوجل مباشرة.</p></header>

  <div class="card">
    <h3>مين انت</h3>
    <div class="field"><label for="p-name">الاسم</label><input id="p-name" value="${esc(p.name)}" placeholder="عبدالرحمن"></div>
    <div class="field"><label for="p-year">السنة / المرحلة</label><input id="p-year" value="${esc(p.year)}" placeholder="تانية طب"></div>
    <div class="field"><label for="p-uni">الجامعة</label><input id="p-uni" value="${esc(p.uni)}" placeholder="جامعة…"></div>
    <div class="field"><label for="p-exam">أقرب امتحان</label><input id="p-exam" type="date" value="${esc(p.examDate)}"></div>
    <div class="field"><label for="p-goal">هدفك دلوقتي</label><input id="p-goal" value="${esc(p.goal)}" placeholder="أخلص Infection & Immunity"></div>
    <div class="field"><label for="p-weak">نقاط ضعفك (بفاصلة)</label><input id="p-weak" value="${esc((p.weak || []).join('، '))}" placeholder="Pharmacology, ECG"></div>
    <button class="btn primary wide" style="margin-top:14px" data-act="save-profile">احفظ</button>
  </div>

  <div class="card">
    <h3>شخصية التوأم</h3>
    <label>نبرة الكلام</label>
    <div class="row wrap">
      <button class="chip ${t.tone === 'tough' ? 'rose' : ''}" data-act="set-tone" data-v="tough">حازم</button>
      <button class="chip ${t.tone === 'balanced' ? 'mint' : ''}" data-act="set-tone" data-v="balanced">متوازن</button>
      <button class="chip ${t.tone === 'warm' ? 'amber' : ''}" data-act="set-tone" data-v="warm">دافئ</button>
    </div>
    <div class="field" style="margin-top:14px"><label for="t-name">اسمه</label><input id="t-name" value="${esc(t.name)}" placeholder="نسيج"></div>
    <div class="field">
      <label for="t-key">مفتاح Gemini المجاني (اختياري)</label>
      <input id="t-key" type="password" value="${esc(t.apiKey)}" placeholder="AIza…" autocomplete="off">
      <p class="small dim" style="margin-top:6px">بيتخزن على جهازك بس. من <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener">AI Studio</a> — الخطة المجانية كفاية. اعمل مفتاح مخصص لنسيج، ومتستخدمش مفتاحك الأساسي.</p>
    </div>
    <button class="btn wide" style="margin-top:10px" data-act="save-twin">احفظ إعدادات التوأم</button>
    <button class="btn ghost wide" style="margin-top:8px" data-act="test-key">${t.apiKey ? 'اختبر المفتاح' : 'اختبر من غير مفتاح'}</button>
    ${t.apiKey ? `<button class="btn ghost sm wide danger" style="margin-top:8px" data-act="clear-key">امسح المفتاح من الجهاز</button>` : ''}
  </div>

  <div class="card">
    <div class="between"><h3 style="margin:0">الذاكرة</h3><span class="tag">${s.memory.length} سطر</span></div>
    <div class="row" style="margin-top:10px">
      <input id="mem-text" placeholder="اكتب حاجة عايز التوأم يفتكرها…">
      <button class="btn sm" data-act="add-note">ضيف</button>
    </div>
    <div class="timeline" style="margin-top:16px">
      ${mem.length ? mem.map(m => `<div class="tl"><div class="t">${new Date(m.ts).toLocaleString('ar-EG', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</div><div class="x">${esc(m.text)}</div></div>`).join('')
        : '<p class="small muted">لسه فاضية. أول جلسة مذاكرة هتكتب أول سطر.</p>'}
    </div>
  </div>

  <div class="card">
    <h3>النسخ والاحتفاظ</h3>
    <p>الملف ده هو التوأم نفسه. احتفظ بيه، وانقله لأي جهاز، وارجع بيه في أي وقت.</p>
    <div class="row wrap" style="margin-top:12px">
      <button class="btn sm" data-act="export">نزّل نسخة</button>
      <button class="btn sm" data-act="import">استورد نسخة</button>
      <button class="btn sm" data-act="ics">الخطة للتقويم</button>
      <button class="btn sm danger" data-act="reset">امسح كل حاجة</button>
    </div>
    <p class="small dim" style="margin-top:10px">آخر نسخة: ${s.lastExportAt ? new Date(s.lastExportAt).toLocaleDateString('ar-EG') : 'لسه مفيش'}. خد نسخة كل أسبوع — المتصفح ممكن يمسح البيانات لوحده.</p>
    <input id="import-file" type="file" accept="application/json" hidden>
  </div>

  <details>
    <summary>الطبقات: فين التوأم بيعيش؟</summary>
    <p><b>دلوقتي:</b> على الموبايل كتطبيق ويب — ثبّته من المتصفح (زر المشاركة ← إضافة للشاشة الرئيسية) وبيشتغل من غير نت للبطاقات والمراجعة.</p>
    <p><b>جوجل:</b> صدّر خطة المذاكرة كـ تقويم (.ics) تدخل على Google Calendar، والنسخة الاحتياطية ترفعها على Drive. مفيش ربط تلقائي لسه.</p>
    <p><b>نضارة / Ray-Ban:</b> الطبقة الجاية — تصوير لحظة المذاكرة وتحويلها لبطاقة. مفيش API مفتوح لده دلوقتي، فالمسار الحالي: صوّر والصق النص.</p>
    <p><b>اللي مش موجود:</b> مفيش حساب، مفيش سيرفر، مفيش متابعة من برّه. وده مقصود.</p>
  </details>`;
}

/* ───────────── الفكرة ───────────── */
export function aboutView() {
  return `
  <header class="hero"><div class="kicker">الفكرة</div><h1>نسيج</h1>
    <p class="sub">توأم رقمي بيعمل مهمة واحدة كويس: يذاكر معاك.</p></header>

  <div class="card"><h3>ليه مهمة واحدة؟</h3>
    <p>اللي حاول يبيع «نسخة كاملة منك» مات: Character.ai، Humane، Inflection. اللي عاش بيبيع مهمة يومية واضحة: Beeminder، Finch، Plaud، Duolingo. عشان كده نسيج مش بيوعد بكل حاجة — بيبدأ بالمذاكرة، والشخصية طبقة فوقها.</p></div>

  <div class="card"><h3>إزاي بيشتغل</h3>
    <ul class="points">
      <li>بتكتب الموضوع، وهو يجمع من ويكيبيديا وEurope PMC وOpenAlex — كلها مجانية ومن غير مفتاح.<span class="from">مصادر حقيقية، مش تأليف</span></li>
      <li>بيرتّب بالمهم: صلة بالموضوع، اقتباسات، حداثة، ونوع المصدر.<span class="from">وكل مصدر مكتوب جنبه ليه اتختار</span></li>
      <li>بيصوغ: خلاصة، نقاط، بطاقات، وكويز — بالعامية والمصطلح الطبي إنجليزي.</li>
      <li>بيفتكر: كل جلسة بتتكتب في الذاكرة، والبطاقات بترجع بمراجعة متباعدة.</li>
    </ul></div>

  <div class="card"><h3>اللي بيشتغل دلوقتي</h3>
    <div class="kv"><span>جمع المصادر وترتيبها</span><span class="chip mint">شغال</span></div>
    <div class="kv"><span>حزمة استخراجية (بدون مفتاح)</span><span class="chip mint">شغال</span></div>
    <div class="kv"><span>بطاقات + مراجعة متباعدة</span><span class="chip mint">شغال</span></div>
    <div class="kv"><span>وضع التوأم (Gemini بمفتاحك)</span><span class="chip amber">اختياري</span></div>
    <div class="kv"><span>جيم + مؤقت</span><span class="chip mint">شغال</span></div>
    <div class="kv"><span>تصدير الذاكرة والنسخ</span><span class="chip mint">شغال</span></div>
    <div class="kv"><span>ربط تقويم جوجل تلقائي</span><span class="chip ghost">الجاي</span></div>
    <div class="kv"><span>نضارة / تصوير لحظي</span><span class="chip ghost">الجاي</span></div>
  </div>

  <div class="card"><h3>الخصوصية</h3><p>مفيش حساب ومفيش سيرفر بتاعنا: الموقع ملفات ثابتة على GitHub Pages، وكل بياناتك في متصفحك. المصادر بتتجاب من مواقعها مباشرة (ويكيبيديا، Europe PMC، OpenAlex). لو ضفت مفتاح Gemini، الصياغة بتبعت المصادر لجوجل، والمفتاح بيتخزن عندك بس.</p></div>

  <div class="card"><h3>حدود لازم تعرفها</h3>
    <p>· الصياغة الاستخراجية بتختار جمل من المصادر، فممكن تبقى جافة أو ناقصة ربط. وضع التوأم أحسن بس بيفضل محتاج مراجعة منك.</p>
    <p>· المصادر عامة (مش سلايدات كليتك). الصق المحاضرة لو الامتحان على كلام الدكتور.</p>
    <p>· البيانات محلية: مسح بيانات المتصفح = ضياع الذاكرة. نزّل نسخة.</p>
    <p>· مفيش إشعارات push من غير سيرفر — التذكير عن طريق ملف التقويم.</p>
  </div>

  <p class="small dim center" style="margin-top:18px">اتبنى في ليلة واحدة، واتعاد مراجعته ٥٠ مرة.</p>`;
}
