export const shuffle = <T>(xs: readonly T[]): T[] => {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j]!, a[i]!]; }
  return a;
};
export const int = (lo: number, hi: number) => lo + Math.floor(Math.random() * (hi - lo + 1));
export const clamp = (n: number) => Math.round(Math.min(100, Math.max(5, n)));
export const columns = (n: number) => ({ gridTemplateColumns: `repeat(${n}, 1fr)` });
