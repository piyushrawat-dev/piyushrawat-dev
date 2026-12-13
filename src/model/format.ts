/** Format an integer with comma thousands separators, e.g. 1248 -> "1,248" (Req 7.4). */
export function groupThousands(n: number): string {
  const negative = n < 0;
  const digits = Math.trunc(Math.abs(n)).toString();
  const grouped = digits.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return negative ? `-${grouped}` : grouped;
}
