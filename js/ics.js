// تصدير خطة المراجعة كملف تقويم — يفتح في Google Calendar أو Apple Calendar،
// والتذكير بيشتغل من التقويم نفسه (مجاني، ومن غير سيرفر بتاعنا).
function pad(n) { return String(n).padStart(2, '0'); }
function dt(d) {
  return `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}00Z`;
}
function esc(s = '') { return String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n'); }

export function buildICS(cards, profile = {}, days = 14) {
  const now = new Date();
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Naseej//Study Twin//AR', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH'];
  const perDay = {};
  for (const c of cards) {
    const d = new Date(Math.max(Date.now(), c.due || Date.now()));
    const day = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    perDay[day] = (perDay[day] || 0) + 1;
  }
  let n = 0;
  for (let i = 0; i < days; i++) {
    const d = new Date(now.getTime() + i * 86400000);
    const key = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    const count = perDay[key] || 0;
    if (!count && i > 3) continue;
    const start = new Date(d); start.setHours(19, 0, 0, 0);
    const end = new Date(start.getTime() + 20 * 60000);
    lines.push('BEGIN:VEVENT', `UID:naseej-${key}-${++n}@local`, `DTSTAMP:${dt(new Date())}`, `DTSTART:${dt(start)}`, `DTEND:${dt(end)}`,
      `SUMMARY:${esc(count ? `نسيج: راجع ${count} بطاقة` : 'نسيج: جلسة مذاكرة ٢٠ دقيقة')}`,
      `DESCRIPTION:${esc('بطاقات المراجعة المتباعدة' + (profile.name ? ' — ' + profile.name : ''))}`,
      'BEGIN:VALARM', 'TRIGGER:-PT10M', 'ACTION:DISPLAY', `DESCRIPTION:${esc('وقت المراجعة')}`, 'END:VALARM', 'END:VEVENT');
  }
  if (profile.examDate) {
    const ex = new Date(profile.examDate + 'T09:00:00');
    lines.push('BEGIN:VEVENT', `UID:naseej-exam@local`, `DTSTAMP:${dt(new Date())}`, `DTSTART;VALUE=DATE:${profile.examDate.replace(/-/g, '')}`,
      `SUMMARY:${esc('امتحان: ' + (profile.goal || 'الهدف'))}`, 'BEGIN:VALARM', 'TRIGGER:-P1D', 'ACTION:DISPLAY', 'DESCRIPTION:امتحان بكرة', 'END:VALARM', 'END:VEVENT');
  }
  lines.push('END:VCALENDAR');
  return lines.join('\r\n');
}
