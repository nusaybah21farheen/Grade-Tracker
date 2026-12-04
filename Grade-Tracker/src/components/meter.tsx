import { fmt } from '@/lib/grade-calculations';

export function letterTone(letter: string) {
  const c = letter.charAt(0).toUpperCase();
  return c === 'A' ? 'a' : c === 'B' ? 'b' : c === 'C' ? 'c' : c === 'D' || c === 'F' ? 'd' : 'n';
}

/** Earned marks over the part that has been graded, against the full internal. */
export function Meter({ earned, gradedWorth, max, large }: { earned: number; gradedWorth: number; max: number; large?: boolean }) {
  const pct = (v: number) => (max > 0 ? Math.max(0, Math.min(100, (v / max) * 100)) : 0);
  return (
    <span className={`meter ${large ? 'large' : ''}`} role="img" aria-label={`${fmt(earned)} of ${fmt(max)} marks`}>
      <i className="meter-lost" style={{ width: `${pct(gradedWorth)}%` }} />
      <i className="meter-earned" style={{ width: `${pct(earned)}%` }} />
    </span>
  );
}
