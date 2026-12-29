import type { DisplayPrecision, Lap, LapGoal, StopwatchSettings } from './types';

export const DEFAULT_SETTINGS: StopwatchSettings = {
  precision: 'centisecond',
  lapOrder: 'newest',
  lapGoal: 0,
};

function pad(value: number, width: number): string {
  return String(value).padStart(width, '0');
}

/**
 * 経過ミリ秒を表示文字列にする。切り捨て（四捨五入しない）。
 * 1時間未満は `MM:SS.cc`（または `.mmm`）、1時間以上は `H:MM:SS.cc`。
 * 負の値・非有限値は 0 として扱う。
 */
export function formatElapsed(ms: number, precision: DisplayPrecision): string {
  const safe = Number.isFinite(ms) && ms > 0 ? ms : 0;
  const totalSeconds = Math.floor(safe / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const fraction =
    precision === 'millisecond'
      ? pad(Math.floor(safe % 1000), 3)
      : pad(Math.floor((safe % 1000) / 10), 2);
  const mmss = `${pad(minutes, 2)}:${pad(seconds, 2)}.${fraction}`;
  return hours > 0 ? `${hours}:${mmss}` : mmss;
}

/**
 * 現在の経過時間でラップを1件追加した新しい配列を返す（イミュータブル）。
 * ラップタイムは前回スプリットとの差。経過が前回以下でも負にはしない。
 */
export function addLap(laps: Lap[], elapsedMs: number): Lap[] {
  const previousSplit = laps.length > 0 ? laps[laps.length - 1].splitMs : 0;
  const splitMs = Math.max(elapsedMs, previousSplit);
  return [...laps, { index: laps.length + 1, splitMs, lapMs: splitMs - previousSplit }];
}

/**
 * 指定した番号のラップを1件削除した新しい配列を返す（イミュータブル）。
 * スプリットは変えず、残りの番号を1から振り直し、ラップタイムは
 * 残りの前回スプリットとの差で再計算する。存在しない番号では内容を変えない。
 */
export function removeLap(laps: Lap[], lapIndex: number): Lap[] {
  // 存在しない番号では元の配列をそのまま返し、不要な再レンダリングを避ける
  if (!laps.some((lap) => lap.index === lapIndex)) return laps;
  const remaining = laps.filter((lap) => lap.index !== lapIndex);
  let previousSplit = 0;
  return remaining.map((lap, i) => {
    const lapMs = lap.splitMs - previousSplit;
    previousSplit = lap.splitMs;
    return { index: i + 1, splitMs: lap.splitMs, lapMs };
  });
}

/**
 * 最速・最遅ラップの番号を返す。ラップが2件未満、または全て同タイムの場合は
 * どちらも null（強調しない）。同タイムが複数ある場合は最初のものを返す。
 */
export function fastestSlowest(laps: Lap[]): { fastest: number | null; slowest: number | null } {
  if (laps.length < 2) return { fastest: null, slowest: null };
  let fastest = laps[0];
  let slowest = laps[0];
  for (const lap of laps) {
    if (lap.lapMs < fastest.lapMs) fastest = lap;
    if (lap.lapMs > slowest.lapMs) slowest = lap;
  }
  if (fastest.lapMs === slowest.lapMs) return { fastest: null, slowest: null };
  return { fastest: fastest.index, slowest: slowest.index };
}

/**
 * ラップタイム（区間）の算術平均（ミリ秒）を返す。
 * ラップが0件のときは null（平均を表示しない）。
 */
export function averageLapMs(laps: Lap[]): number | null {
  if (laps.length === 0) return null;
  return laps.reduce((sum, lap) => sum + lap.lapMs, 0) / laps.length;
}

/**
 * ラップタイム（区間）の中央値（ミリ秒）を返す。
 * 昇順に並べ、奇数件では中央の値、偶数件では中央2値の平均。
 * ラップが0件のときは null（中央値を表示しない）。元の配列は変更しない。
 */
export function medianLapMs(laps: Lap[]): number | null {
  if (laps.length === 0) return null;
  const sorted = laps.map((lap) => lap.lapMs).sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

/**
 * 最速・最遅ラップのラップタイムの差（ミリ秒）を返す。
 * ラップが1件以下のときは null（差を表示しない）。全て同タイムなら0。
 */
export function lapRangeMs(laps: Lap[]): number | null {
  if (laps.length < 2) return null;
  let min = laps[0].lapMs;
  let max = laps[0].lapMs;
  for (const lap of laps) {
    if (lap.lapMs < min) min = lap.lapMs;
    if (lap.lapMs > max) max = lap.lapMs;
  }
  return max - min;
}

/**
 * ラップタイム（区間）の母標準偏差（ミリ秒）を返す。記録済みラップ全体を
 * 母集団とし、分散は件数で割る（不偏標準偏差ではない）。
 * ラップが1件以下のときは null（標準偏差を表示しない）。全て同タイムなら0。
 */
export function lapStdDevMs(laps: Lap[]): number | null {
  if (laps.length < 2) return null;
  const average = laps.reduce((sum, lap) => sum + lap.lapMs, 0) / laps.length;
  const variance = laps.reduce((sum, lap) => sum + (lap.lapMs - average) ** 2, 0) / laps.length;
  return Math.sqrt(variance);
}

/**
 * 指定したラップと前ラップのラップタイムの差（ミリ秒）を返す。
 * 正なら前ラップより遅く、負なら速い。1件目・存在しない番号では null。
 * laps は記録順（ラップ番号順）であることを前提とし、表示の並び順には依存しない。
 */
export function previousLapDiffMs(laps: Lap[], lapIndex: number): number | null {
  // laps は記録順で index が1始まりの連番のため、位置は lapIndex - 1 で引ける
  const position = lapIndex - 1;
  if (position <= 0 || position >= laps.length) return null;
  return laps[position].lapMs - laps[position - 1].lapMs;
}

/**
 * ラップの差（前ラップとの差・平均との差）を符号付きで整形する。同タイムは ±、差がない（null）場合は —。
 * 表示桁は formatElapsed と同じ切り捨て。
 */
export function formatLapDiff(diffMs: number | null, precision: DisplayPrecision): string {
  if (diffMs === null) return '—';
  const sign = diffMs > 0 ? '+' : diffMs < 0 ? '-' : '±';
  return `${sign}${formatElapsed(Math.abs(diffMs), precision)}`;
}

/**
 * 指定したラップタイムと平均ラップタイムの差（ミリ秒）を返す。
 * 正なら平均より遅く、負なら速い。平均が null の場合は null。
 * 平均は呼び出し側で1回だけ求めて渡す（ラップごとの再計算を避ける）。
 */
export function averageLapDiffMs(lapMs: number, averageMs: number | null): number | null {
  if (averageMs === null) return null;
  return lapMs - averageMs;
}

/**
 * 指定したラップの累計割合（%）を返す。そのラップのスプリットを
 * 最終ラップのスプリット（全ラップの合計時間）で割った値で、最終ラップは100になる。
 * 最終スプリットが0、または存在しない番号では null。
 * laps は記録順（ラップ番号順）であることを前提とし、表示の並び順には依存しない。
 */
export function cumulativeLapPercent(laps: Lap[], lapIndex: number): number | null {
  if (laps.length === 0) return null;
  const totalSplitMs = laps[laps.length - 1].splitMs;
  if (totalSplitMs <= 0) return null;
  const lap = laps[lapIndex - 1];
  if (!lap || lap.index !== lapIndex) return null;
  return (lap.splitMs / totalSplitMs) * 100;
}

/**
 * 最長ラップ（ラップタイム最大）が全ラップ合計時間に占める割合（%）を返す。
 * ラップ1件では100。ラップ0件・合計0では null（割合を表示しない）。
 * 並び順によらず全ラップから求める。
 */
export function longestLapPercent(laps: Lap[]): number | null {
  if (laps.length === 0) return null;
  let totalMs = 0;
  let longestMs = 0;
  for (const lap of laps) {
    totalMs += lap.lapMs;
    if (lap.lapMs > longestMs) {
      longestMs = lap.lapMs;
    }
  }
  if (totalMs <= 0) return null;
  return (longestMs / totalMs) * 100;
}

/** 累計割合を小数第1位までの%表示にする。null は —。 */
export function formatCumulativeLapPercent(percent: number | null): string {
  if (percent === null) return '—';
  return `${percent.toFixed(1)}%`;
}

/** 表示用に並び替えたラップ配列を返す（元の配列は変えない）。 */
export function orderLaps(laps: Lap[], order: StopwatchSettings['lapOrder']): Lap[] {
  return order === 'newest' ? [...laps].reverse() : [...laps];
}

/**
 * ラップ一覧をコピー用のテキストにする。渡された並び順のまま、
 * 見出し・平均ラップタイム（1件以上のとき）と各ラップ
 * （番号・ラップタイム・スプリット）を1行ずつ並べる。
 */
export function formatLapsText(laps: Lap[], precision: DisplayPrecision): string {
  const lines = laps.map(
    (lap) =>
      `${lap.index}: ラップタイム ${formatElapsed(lap.lapMs, precision)} / スプリット ${formatElapsed(lap.splitMs, precision)}`,
  );
  const average = averageLapMs(laps);
  const averageLine =
    average === null ? [] : [`平均ラップタイム ${formatElapsed(average, precision)}`];
  return [`ラップ一覧（${laps.length}件）`, ...averageLine, ...lines].join('\n');
}

/**
 * ラップ一覧をCSV形式のテキストにする。渡された並び順のまま、
 * 見出し行と各ラップ（番号・ラップタイム・スプリット）をカンマ区切りで並べる。
 * 値にカンマや改行は含まれないため引用符は付けない。
 */
export function formatLapsCsv(laps: Lap[], precision: DisplayPrecision): string {
  const lines = laps.map(
    (lap) =>
      `${lap.index},${formatElapsed(lap.lapMs, precision)},${formatElapsed(lap.splitMs, precision)}`,
  );
  return ['ラップ,ラップタイム,スプリット', ...lines].join('\n');
}

/** 合計時間（経過時間）をコピー用のテキストにする。表示桁に合わせる。 */
export function formatTotalTimeText(elapsedMs: number, precision: DisplayPrecision): string {
  return `合計時間 ${formatElapsed(elapsedMs, precision)}`;
}

/** ラップ数の目標に対する進捗。 */
export interface LapGoalProgress {
  goal: LapGoal;
  count: number;
  remaining: number;
  achieved: boolean;
}

/**
 * ラップ数と目標ラップ数から進捗を返す。目標未設定（0）では null（表示しない）。
 * 到達・超過では remaining は0で achieved が true になる。
 */
export function lapGoalProgress(lapCount: number, goal: LapGoal): LapGoalProgress | null {
  if (goal === 0) return null;
  const count = Math.max(0, lapCount);
  return { goal, count, remaining: Math.max(0, goal - count), achieved: count >= goal };
}

/** 設定を正規化する。未知の値は既定値に寄せる。 */
export function normalizeSettings(input: Partial<StopwatchSettings>): StopwatchSettings {
  return {
    precision: input.precision === 'millisecond' ? 'millisecond' : 'centisecond',
    lapOrder: input.lapOrder === 'oldest' ? 'oldest' : 'newest',
    lapGoal:
      input.lapGoal === 5 || input.lapGoal === 10 || input.lapGoal === 20 ? input.lapGoal : 0,
  };
}
