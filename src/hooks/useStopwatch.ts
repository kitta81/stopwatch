import { useCallback, useEffect, useRef, useState } from 'react';
import { addLap, removeLap } from '../domain/logic';
import type { Lap, StopwatchStatus } from '../domain/types';

/** 表示更新の間隔（ミリ秒）。経過時間自体は performance.now() の差分で求める。 */
export const TICK_MS = 16;

/**
 * ストップウォッチの計測状態。
 * 経過時間は「一時停止までの累計 + 今回開始からの performance.now() 差分」で求め、
 * タイマーの発火回数を数えないため、間引き・遅延があってもずれない。
 * 計測状態は保存しない（再読み込みでリセット）。
 */
export function useStopwatch() {
  const [status, setStatus] = useState<StopwatchStatus>('idle');
  const [elapsedMs, setElapsedMs] = useState(0);
  const [laps, setLaps] = useState<Lap[]>([]);
  const accumulatedRef = useRef(0);
  const startedAtRef = useRef<number | null>(null);

  const currentElapsed = useCallback((): number => {
    if (startedAtRef.current === null) return accumulatedRef.current;
    return accumulatedRef.current + (performance.now() - startedAtRef.current);
  }, []);

  useEffect(() => {
    if (status !== 'running') return;
    const id = setInterval(() => setElapsedMs(currentElapsed()), TICK_MS);
    return () => clearInterval(id);
  }, [status, currentElapsed]);

  const start = useCallback(() => {
    if (startedAtRef.current !== null) return;
    startedAtRef.current = performance.now();
    setStatus('running');
  }, []);

  const stop = useCallback(() => {
    if (startedAtRef.current === null) return;
    accumulatedRef.current = currentElapsed();
    startedAtRef.current = null;
    setElapsedMs(accumulatedRef.current);
    setStatus('paused');
  }, [currentElapsed]);

  const reset = useCallback(() => {
    accumulatedRef.current = 0;
    startedAtRef.current = null;
    setElapsedMs(0);
    setLaps([]);
    setStatus('idle');
  }, []);

  const lap = useCallback(() => {
    if (startedAtRef.current === null) return;
    const now = currentElapsed();
    setElapsedMs(now);
    setLaps((prev) => addLap(prev, now));
  }, [currentElapsed]);

  const removeLapByIndex = useCallback((lapIndex: number) => {
    setLaps((prev) => removeLap(prev, lapIndex));
  }, []);

  return { status, elapsedMs, laps, start, stop, reset, lap, removeLap: removeLapByIndex };
}
