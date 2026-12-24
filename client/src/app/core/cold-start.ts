export type RequestPhase = 'idle' | 'loading' | 'waking' | 'error';

export interface ColdStartOptions {
  /** Show the "waking" phase after this long without a result. */
  wakeAfterMs?: number;
  /** Backoff delays between retries; the number of entries is the retry budget. */
  retryDelaysMs?: number[];
  onPhase?: (phase: RequestPhase) => void;
}

const DEFAULT_RETRY_DELAYS_MS = [2000, 5000, 10000, 15000, 20000];

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/**
 * Runs a request with cold-start awareness: Render free web services sleep
 * after 15 min idle and take ~1 min to wake. We retry with backoff and expose
 * a "waking" phase after 5s so the UI can show an honest banner.
 */
export async function withColdStartRetry<T>(
  fn: () => Promise<T>,
  options: ColdStartOptions = {},
): Promise<T> {
  const { wakeAfterMs = 5000, retryDelaysMs = DEFAULT_RETRY_DELAYS_MS, onPhase } = options;
  let settled = false;
  let woke = false;
  const wakeTimer = setTimeout(() => {
    if (!settled) {
      woke = true;
      onPhase?.('waking');
    }
  }, wakeAfterMs);

  onPhase?.('loading');
  try {
    for (let attempt = 0; ; attempt++) {
      try {
        const result = await fn();
        settled = true;
        onPhase?.('idle');
        return result;
      } catch (error) {
        if (attempt >= retryDelaysMs.length) {
          settled = true;
          onPhase?.('error');
          throw error;
        }
        await sleep(retryDelaysMs[attempt]!);
        if (woke) onPhase?.('waking');
      }
    }
  } finally {
    clearTimeout(wakeTimer);
  }
}