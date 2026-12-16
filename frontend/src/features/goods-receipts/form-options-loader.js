/** Cache GR form masters briefly and share concurrent requests within a workspace. */
export function createFormOptionsLoader(fetchOptions, { ttl = 120_000, now = Date.now } = {}) {
  let value;
  let loadedAt = 0;
  let pending = null;
  const isFresh = () => value !== undefined && now() - loadedAt < ttl;
  return {
    isFresh,
    load() {
      if (isFresh()) return Promise.resolve(value);
      if (pending) return pending;
      pending = Promise.resolve().then(fetchOptions).then(result => {
        if (!result) throw new Error('Goods receipt form options were empty.');
        value = result;
        loadedAt = now();
        return result;
      }).finally(() => { pending = null; });
      return pending;
    },
  };
}
