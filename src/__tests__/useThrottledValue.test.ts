import { renderHook, act } from '@testing-library/react-native';
import { useThrottledValue } from '../hooks/useThrottledValue';

describe('useThrottledValue', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });
  afterEach(() => {
    jest.useRealTimers();
  });

  it('returns the live value immediately when not throttled', async () => {
    const { result, rerender } = await renderHook(
      ({ v }: { v: number }) => useThrottledValue(v, null),
      { initialProps: { v: 1 } },
    );
    expect(result.current).toBe(1);
    await rerender({ v: 2 });
    expect(result.current).toBe(2);
  });

  it('holds the sampled value until the interval elapses', async () => {
    const { result, rerender } = await renderHook(
      ({ v }: { v: number }) => useThrottledValue(v, 100),
      { initialProps: { v: 1 } },
    );
    expect(result.current).toBe(1);

    await rerender({ v: 2 });
    await rerender({ v: 3 });
    expect(result.current).toBe(1); // not sampled yet

    await act(async () => {
      jest.advanceTimersByTime(100);
    });
    expect(result.current).toBe(3); // latest value wins at the sample tick
  });

  it('switching from throttled back to live returns the live value at once', async () => {
    const { result, rerender } = await renderHook(
      ({ v, i }: { v: number; i: number | null }) => useThrottledValue(v, i),
      { initialProps: { v: 1, i: 100 as number | null } },
    );
    await rerender({ v: 9, i: null });
    expect(result.current).toBe(9);
  });
});
