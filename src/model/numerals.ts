/** Formal Japanese numerals (Daiji) 1..10, in order (Req 1.6). */
export const DAIJI = ["壱", "弐", "参", "肆", "伍", "陸", "漆", "捌", "玖", "拾"] as const;

/** The Daiji numeral for a zero-based index (0 -> 壱 ... 9 -> 拾). */
export function daiji(index0: number): string {
  if (!Number.isInteger(index0) || index0 < 0 || index0 >= DAIJI.length) {
    throw new RangeError(`daiji: index ${index0} is out of range 0..${DAIJI.length - 1}`);
  }
  return DAIJI[index0];
}

export interface NumberedSection<T> {
  section: T;
  numeral: string;
  index: number;
}

/** Assign Daiji numerals to sections sequentially in display order (Req 1.6). */
export function assignSectionNumerals<T>(sections: T[]): NumberedSection<T>[] {
  return sections.map((section, index) => ({ section, numeral: daiji(index), index }));
}
