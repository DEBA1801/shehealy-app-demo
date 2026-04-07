/**
 * Race a promise against a timeout. Unlike a naïve `Promise.race` with
 * `setTimeout`, this version **clears** the timer as soon as the original
 * promise settles, avoiding leaked timers and unnecessary GC pressure.
 */
export function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error('Supabase request timed out.'));
    }, timeoutMs);

    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}
