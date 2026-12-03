/** Shapes for the Today header landscape: mountain ridges and the pine tree line. */

/** Height of a ridge at x: a few sine waves of different sizes added together, like a real skyline. */
export function ridgeY(width: number, x: number, base: number, amp: number, seed: number): number {
  const u = x / width;
  return base - amp * (0.55 * Math.sin(u * 5.1 + seed) + 0.3 * Math.sin(u * 11.7 + seed * 2.3) + 0.15 * Math.sin(u * 23.3 + seed * 4.1));
}

/** SVG path of a mountain ridge, filled down to the bottom of the card. */
export function ridge(width: number, height: number, base: number, amp: number, seed: number, steps = 28): string {
  let d = `M0 ${height}`;
  for (let i = 0; i <= steps; i++) {
    const x = (i / steps) * width;
    d += ` L${x.toFixed(1)} ${ridgeY(width, x, base, amp, seed).toFixed(1)}`;
  }
  return `${d} L${width} ${height} Z`;
}

export interface Pine {
  x: number;
  /** Ground level under the tree. */
  y: number;
  h: number;
  w: number;
}

/** Pine trees standing on a ridge, in clumps with gaps like a real tree line. */
export function pineTrees(width: number, base: number, amp: number, seed: number): Pine[] {
  const out: Pine[] = [];
  const count = Math.round(width / 9);
  for (let i = 0; i < count; i++) {
    if (Math.sin(i * 0.9 + seed) + 0.6 * Math.sin(i * 2.7) < -0.5) continue;
    const x = (i + 0.5 * Math.sin(i * 3.1)) * (width / count);
    const h = 7 + 8 * Math.abs(Math.sin(i * 2.3 + 1));
    out.push({ x, y: ridgeY(width, x, base, amp, seed) + 2, h, w: h * 0.5 });
  }
  return out;
}

/** SVG path for the trees (one triangle each). */
export function pines(width: number, base: number, amp: number, seed: number): string {
  return pineTrees(width, base, amp, seed)
    .map(({ x, y, h, w }) => `M${x.toFixed(1)} ${(y - h).toFixed(1)} L${(x + w / 2).toFixed(1)} ${y.toFixed(1)} L${(x - w / 2).toFixed(1)} ${y.toFixed(1)} Z`)
    .join(' ');
}

/** Where the sun or moon is: a curve from x0 to x1, low at both ends (behind the hills) and highest at midday. */
export function bodyPosition(t: number, width: number, x0: number, x1: number, yBase: number, cy: number): { x: number; y: number } {
  const p = Math.min(1, Math.max(0, t));
  return {
    x: (1 - p) * (1 - p) * x0 + 2 * (1 - p) * p * (width / 2) + p * p * x1,
    y: (1 - p) * (1 - p) * yBase + 2 * (1 - p) * p * cy + p * p * yBase,
  };
}
