// Keep offsets safely representable even for malformed, extremely large URLs.
export const parsePageNumber = (value: string) => {
  if (!/^\d+$/.test(value)) return 1;
  const page = Number(value);
  return Number.isSafeInteger(page) && page > 0 && page <= Math.floor(Number.MAX_SAFE_INTEGER / 1000) ? page : 1;
};

export const resultPage = (requested: number, total: number, pageSize: number) =>
  Math.min(Math.max(1, requested), Math.max(1, Math.ceil(total / pageSize)));

export const pageOffset = (requested: number, total: number, pageSize: number) =>
  (resultPage(requested, total, pageSize) - 1) * pageSize;
