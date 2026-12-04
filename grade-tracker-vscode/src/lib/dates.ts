export const pad = (n: number) => String(n).padStart(2, '0');
export const dateKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const todayKey = () => dateKey(new Date());
const parse = (key: string) => new Date(`${key}T12:00:00`);

export function dueLabel(due: string): { text: string; overdue: boolean } {
  const today = todayKey();
  const tomorrow = dateKey(new Date(Date.now() + 86400000));
  if (due === today) return { text: 'Due today', overdue: false };
  if (due === tomorrow) return { text: 'Due tomorrow', overdue: false };
  const label = parse(due).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' });
  return due < today ? { text: `Was due ${label}`, overdue: true } : { text: `Due ${label}`, overdue: false };
}
export const longDate = (key: string) => parse(key).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' });
