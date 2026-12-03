/** Longest value that fits a chart box at full size on a small (360 px) phone. */
export const STAT_FULL_SIZE_CHARS = 5;

/** True when any box in the row has a value too long for full size, so the whole row uses smaller text. */
export function statsNeedSmallText(values: string[]): boolean {
  return values.some((v) => v.length > STAT_FULL_SIZE_CHARS);
}
