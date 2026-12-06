// مراجعة متباعدة بسيطة (SM-2 مبسّط) — الفكرة إن البطاقة ترجع لك قبل ما تنسى.
export const GRADES = [
  { g: 0, key: 'again', label: 'تاني', hint: 'نسيتها' },
  { g: 1, key: 'hard', label: 'صعب', hint: 'بالعافية' },
  { g: 2, key: 'good', label: 'كويس', hint: 'فاكرها' },
  { g: 3, key: 'easy', label: 'سهل', hint: 'ثابتة' },
];

export function review(card, grade) {
  const c = { ...card };
  c.reps = (c.reps || 0) + 1;
  c.last = Date.now();
  let ease = c.ease || 2.5;
  if (grade === 0) { ease = Math.max(1.3, ease - 0.25); c.lapses = (c.lapses || 0) + 1; c.due = Date.now() + 10 * 60 * 1000; c.interval = 0; return c; }
  if (grade === 1) ease = Math.max(1.3, ease - 0.1);
  if (grade === 3) ease = Math.min(3.1, ease + 0.1);
  const prev = c.interval || 0;
  let next;
  if (c.reps === 1) next = grade === 1 ? 1 : grade === 2 ? 2 : 4;
  else if (c.reps === 2) next = grade === 1 ? 3 : grade === 2 ? 5 : 8;
  else next = Math.round(Math.max(prev + 1, prev * ease) * (grade === 1 ? 0.7 : grade === 3 ? 1.25 : 1));
  next = Math.min(next, 120);
  c.interval = next;
  c.ease = ease;
  c.due = Date.now() + next * 86400000;
  return c;
}

export function humanDue(ts) {
  const d = Math.round((ts - Date.now()) / 86400000);
  if (d <= 0) return 'دلوقتي';
  if (d === 1) return 'بكرة';
  if (d < 30) return `بعد ${d} يوم`;
  return `بعد ${Math.round(d / 30)} شهر`;
}
