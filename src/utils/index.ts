export function sortObjectKeys(obj: unknown): unknown {
    if (obj === null || typeof obj !== 'object') {
    return obj;
  }
   if (Array.isArray(obj)) {
    return obj.map(sortObjectKeys);
  }

  const objectAsRecord = obj as Record<string, unknown>

  return Object.keys(obj).sort().reduce<Record<string, unknown>>((sorted, key) => {
    sorted[key] = sortObjectKeys(objectAsRecord[key]);
    return sorted;
  }, {})
}