import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { withColdStartRetry, type RequestPhase } from './cold-start';

describe('withColdStartRetry', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('returns immediately on success (loading → idle)', async () => {
    const phases: RequestPhase[] = [];
    const fn = vi.fn().mockResolvedValue('ok');
    const promise = withColdStartRetry(fn, { onPhase: (p) => phases.push(p) });
    await expect(promise).resolves.toBe('ok');
    expect(fn).toHaveBeenCalledTimes(1);
    expect(phases).toEqual(['loading', 'idle']);
  });

  it('retries with backoff until success', async () => {
    const phases: RequestPhase[] = [];
    const fn = vi
      .fn()
      .mockRejectedValueOnce(new Error('cold'))
      .mockRejectedValueOnce(new Error('cold'))
      .mockResolvedValue('ok');
    const promise = withColdStartRetry(fn, {
      retryDelaysMs: [100, 200],
      onPhase: (p) => phases.push(p),
    });
    await vi.advanceTimersByTimeAsync(300);
    await expect(promise).resolves.toBe('ok');
    expect(fn).toHaveBeenCalledTimes(3);
    expect(phases[0]).toBe('loading');
    expect(phases.at(-1)).toBe('idle');
  });

  it('switches to waking after 5s while the request is pending', async () => {
    const phases: RequestPhase[] = [];
    let resolve!: (value: string) => void;
    const fn = vi.fn().mockImplementation(
      () =>
        new Promise<string>((r) => {
          resolve = r;
        }),
    );
    const promise = withColdStartRetry(fn, { onPhase: (p) => phases.push(p) });
    await vi.advanceTimersByTimeAsync(5000);
    expect(phases).toEqual(['loading', 'waking']);
    resolve('ok');
    await expect(promise).resolves.toBe('ok');
    expect(phases.at(-1)).toBe('idle');
  });

  it('gives up after the retry budget and reports error', async () => {
    const phases: RequestPhase[] = [];
    const fn = vi.fn().mockRejectedValue(new Error('down'));
    const promise = withColdStartRetry(fn, {
      retryDelaysMs: [10, 20],
      onPhase: (p) => phases.push(p),
    });
    const assertion = expect(promise).rejects.toThrow('down');
    await vi.advanceTimersByTimeAsync(100);
    await assertion;
    expect(fn).toHaveBeenCalledTimes(3);
    expect(phases.at(-1)).toBe('error');
  });
});