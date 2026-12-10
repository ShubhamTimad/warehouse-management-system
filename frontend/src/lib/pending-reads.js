// Share concurrent reads only. Completed responses are never cached here.
export function createPendingReads() {
  const pending = new Map();
  return {
    read(key, load) {
      if (pending.has(key)) return pending.get(key);
      // Start immediately, so the API captures the same login token used by the
      // key even if the session changes before the next microtask.
      const promise = new Promise(resolve => resolve(load())).finally(() => {
        if (pending.get(key) === promise) pending.delete(key);
      });
      pending.set(key, promise);
      return promise;
    },
    clear() {
      // A successful write must allow new reads immediately. Old subscribers
      // still finish, with their component's normal stale-response checks.
      pending.clear();
    },
  };
}
