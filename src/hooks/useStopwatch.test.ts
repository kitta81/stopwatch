import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useStopwatch } from './useStopwatch';

describe('useStopwatch', () => {
  let now: number;

  beforeEach(() => {
    vi.useFakeTimers();
    now = 1000;
    vi.spyOn(performance, 'now').mockImplementation(() => now);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  function advance(ms: number) {
    now += ms;
    act(() => {
      vi.advanceTimersByTime(ms);
    });
  }

  it('初期状態は待機中・0・ラップなし', () => {
    const { result } = renderHook(() => useStopwatch());
    expect(result.current.status).toBe('idle');
    expect(result.current.elapsedMs).toBe(0);
    expect(result.current.laps).toEqual([]);
  });

  it('スタートすると経過時間が進む', () => {
    const { result } = renderHook(() => useStopwatch());
    act(() => result.current.start());
    expect(result.current.status).toBe('running');
    advance(1500);
    expect(result.current.elapsedMs).toBe(1500);
  });

  it('計測中の再スタートは無視される', () => {
    const { result } = renderHook(() => useStopwatch());
    act(() => result.current.start());
    advance(1000);
    act(() => result.current.start());
    advance(1000);
    expect(result.current.elapsedMs).toBe(2000);
  });

  it('ストップで一時停止し、再開で続きから計測する', () => {
    const { result } = renderHook(() => useStopwatch());
    act(() => result.current.start());
    advance(1000);
    act(() => result.current.stop());
    expect(result.current.status).toBe('paused');
    expect(result.current.elapsedMs).toBe(1000);
    advance(5000);
    expect(result.current.elapsedMs).toBe(1000);
    act(() => result.current.start());
    advance(500);
    expect(result.current.elapsedMs).toBe(1500);
  });

  it('計測していないときのストップは無視される', () => {
    const { result } = renderHook(() => useStopwatch());
    act(() => result.current.stop());
    expect(result.current.status).toBe('idle');
    expect(result.current.elapsedMs).toBe(0);
  });

  it('計測中にラップを記録できる', () => {
    const { result } = renderHook(() => useStopwatch());
    act(() => result.current.start());
    advance(10_000);
    act(() => result.current.lap());
    advance(15_000);
    act(() => result.current.lap());
    expect(result.current.laps).toEqual([
      { index: 1, splitMs: 10_000, lapMs: 10_000 },
      { index: 2, splitMs: 25_000, lapMs: 15_000 },
    ]);
  });

  it('計測していないときのラップは無視される', () => {
    const { result } = renderHook(() => useStopwatch());
    act(() => result.current.lap());
    expect(result.current.laps).toEqual([]);
    act(() => result.current.start());
    advance(1000);
    act(() => result.current.stop());
    act(() => result.current.lap());
    expect(result.current.laps).toEqual([]);
  });

  it('リセットで0・ラップなし・待機中に戻る（計測中でも）', () => {
    const { result } = renderHook(() => useStopwatch());
    act(() => result.current.start());
    advance(3000);
    act(() => result.current.lap());
    act(() => result.current.reset());
    expect(result.current.status).toBe('idle');
    expect(result.current.elapsedMs).toBe(0);
    expect(result.current.laps).toEqual([]);
    advance(1000);
    expect(result.current.elapsedMs).toBe(0);
  });
});
