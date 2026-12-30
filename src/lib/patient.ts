/** A fetch that gives up after a while, so one lost request cannot hold up everything behind it. */
export const patient = (ms: number, real: typeof fetch = fetch): typeof fetch => async (input, init = {}) => {
  const stop = new AbortController();
  let late = false;
  const timer = setTimeout(() => { late = true; stop.abort(); }, ms);
  const pass = () => stop.abort();
  init.signal?.addEventListener('abort', pass);
  try {
    return await real(input, { ...init, signal: stop.signal });
  } catch (e) {
    throw late ? new Error('The request timed out') : e;
  } finally {
    clearTimeout(timer);
    init.signal?.removeEventListener('abort', pass);
  }
};
