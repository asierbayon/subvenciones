// A route segment identifies one database row. Number() alone also accepts
// exponents, hex and fractional strings, and can round unsafe integers.
export const parseRecordId = (segment: string): number | null => {
  if (!/^[1-9]\d*$/.test(segment)) return null;
  const id = Number(segment);
  return Number.isSafeInteger(id) ? id : null;
};
