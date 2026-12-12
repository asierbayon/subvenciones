// Keep offsets safely representable even for malformed, extremely large URLs.
export const parsePageNumber = (value: string) => {
  if (!/^\d+$/.test(value)) return 1;
  const page = Number(value);
  return Number.isSafeInteger(page) && page > 0 && page <= Math.floor(Number.MAX_SAFE_INTEGER / 1000) ? page : 1;
};
