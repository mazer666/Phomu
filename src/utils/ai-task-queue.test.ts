import { describe, expect, it, vi } from 'vitest';
import { processAITaskQueue, type AITask } from './ai-task-queue';

/** A task of the fixture. */
function task(
  id: string,
  overrides: Partial<AITask<{ id: string }>> = {}
): AITask<{ id: string }> {
  return {
    id,
    payload: { id },
    attempts: 0,
    maxAttempts: 3,
    status: 'pending',
    ...overrides,
  };
}

describe('processAITaskQueue', () => {
  it('processes successful tasks', async () => {
    const out = await processAITaskQueue([task('1')], {
      handler: async () => {},
    });

    expect(out[0]?.status).toBe('done');
    expect(out[0]?.id).toBe('1');
  });

  it('retries and ends in failed when maxAttempts is reached', async () => {
    const out = await processAITaskQueue(
      [task('2', { maxAttempts: 1 })],
      {
        retryDelayMs: 1,
        handler: async () => {
          throw new Error('boom');
        },
      }
    );

    expect(out[0]?.status).toBe('failed');
    expect(out[0]?.lastError).toContain('boom');
  });

  it('retries a task until it succeeds', async () => {
    let calls = 0;
    const out = await processAITaskQueue([task('3')], {
      retryDelayMs: 1,
      handler: async () => {
        calls += 1;
        if (calls < 3) throw new Error('not yet');
      },
    });

    expect(calls).toBe(3);
    expect(out[0]?.status).toBe('done');
    expect(out[0]?.attempts).toBe(2);
  });

  it('counts the attempts of the task that was retried', async () => {
    const out = await processAITaskQueue([task('4', { maxAttempts: 2 })], {
      retryDelayMs: 1,
      handler: async () => {
        throw new Error('always');
      },
    });

    expect(out[0]?.status).toBe('failed');
    expect(out[0]?.attempts).toBe(2);
    expect(out[0]?.lastError).toBe('always');
  });

  it('reports a failure that is not an error', async () => {
    const out = await processAITaskQueue(
      [task('5', { maxAttempts: 1 })],
      {
        retryDelayMs: 1,
        handler: async () => {
          throw 'a plain string';
        },
      }
    );

    expect(out[0]?.status).toBe('failed');
    expect(out[0]?.lastError).toBe('a plain string');
  });

  it('waits longer with every attempt', async () => {
    vi.useFakeTimers();
    try {
      const handler = vi.fn(async () => {
        throw new Error('always');
      });
      const finished = processAITaskQueue(
        [task('6', { maxAttempts: 3 })],
        { retryDelayMs: 1000, handler }
      );

      // The first attempt happens at once.
      await vi.advanceTimersByTimeAsync(0);
      expect(handler).toHaveBeenCalledTimes(1);

      // The second attempt waits one delay.
      await vi.advanceTimersByTimeAsync(1000);
      expect(handler).toHaveBeenCalledTimes(2);

      // The third attempt waits two delays.
      await vi.advanceTimersByTimeAsync(2000);
      expect(handler).toHaveBeenCalledTimes(3);

      await vi.advanceTimersByTimeAsync(0);
      await expect(finished).resolves.toHaveLength(1);
    } finally {
      vi.useRealTimers();
    }
  });

  it('runs the tasks of the queue with the given concurrency', async () => {
    const running: number[] = [];
    let active = 0;
    let peak = 0;

    const out = await processAITaskQueue(
      [task('a'), task('b'), task('c'), task('d')],
      {
        concurrency: 2,
        handler: async () => {
          active += 1;
          peak = Math.max(peak, active);
          running.push(active);
          await new Promise((resolve) => setTimeout(resolve, 5));
          active -= 1;
        },
      }
    );

    expect(peak).toBe(2);
    expect(out).toHaveLength(4);
    expect(out.every((entry) => entry.status === 'done')).toBe(true);
  });

  it('runs the tasks of the queue one after another by default', async () => {
    let active = 0;
    let peak = 0;

    await processAITaskQueue([task('a'), task('b')], {
      handler: async () => {
        active += 1;
        peak = Math.max(peak, active);
        await new Promise((resolve) => setTimeout(resolve, 5));
        active -= 1;
      },
    });

    expect(peak).toBe(1);
  });

  it('returns nothing for a queue without tasks', async () => {
    const out = await processAITaskQueue([], { handler: async () => {} });

    expect(out).toEqual([]);
  });

  it('keeps the tasks apart from the queue that was handed in', async () => {
    const tasks = [task('a'), task('b')];
    const out = await processAITaskQueue(tasks, { handler: async () => {} });

    expect(tasks[0]?.status).toBe('pending');
    expect(out.map((entry) => entry.id).sort()).toEqual(['a', 'b']);
  });
});
