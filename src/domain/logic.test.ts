import { describe, expect, it } from 'vitest';
import {
  addLap,
  cumulativeLapPercent,
  formatCumulativeLapPercent,
  averageLapDiffMs,
  averageLapMs,
  fastestSlowest,
  formatElapsed,
  formatLapDiff,
  formatLapsCsv,
  formatLapsText,
  formatTotalTimeText,
  lapGoalProgress,
  lapRangeMs,
  longestLapPercent,
  lapStdDevMs,
  medianLapMs,
  normalizeSettings,
  orderLaps,
  previousLapDiffMs,
  removeLap,
} from './logic';
import type { Lap } from './types';

describe('formatElapsed', () => {
  it('0は 00:00.00 になる', () => {
    expect(formatElapsed(0, 'centisecond')).toBe('00:00.00');
    expect(formatElapsed(0, 'millisecond')).toBe('00:00.000');
  });

  it('分:秒.百分秒で表示し、切り捨てる（四捨五入しない）', () => {
    expect(formatElapsed(61_234, 'centisecond')).toBe('01:01.23');
    expect(formatElapsed(61_239, 'centisecond')).toBe('01:01.23');
    expect(formatElapsed(9_999, 'centisecond')).toBe('00:09.99');
  });

  it('ミリ秒表示では3桁出す', () => {
    expect(formatElapsed(61_234, 'millisecond')).toBe('01:01.234');
    expect(formatElapsed(5, 'millisecond')).toBe('00:00.005');
  });

  it('1時間以上は時も表示する', () => {
    expect(formatElapsed(3_600_000, 'centisecond')).toBe('1:00:00.00');
    expect(formatElapsed(3_661_500, 'millisecond')).toBe('1:01:01.500');
    expect(formatElapsed(36_000_000, 'centisecond')).toBe('10:00:00.00');
  });

  it('負の値と非有限値は0として扱う', () => {
    expect(formatElapsed(-100, 'centisecond')).toBe('00:00.00');
    expect(formatElapsed(Number.NaN, 'centisecond')).toBe('00:00.00');
    expect(formatElapsed(Number.POSITIVE_INFINITY, 'millisecond')).toBe('00:00.000');
  });
});

describe('addLap', () => {
  it('最初のラップはスプリットとラップタイムが同じになる', () => {
    expect(addLap([], 10_000)).toEqual([{ index: 1, splitMs: 10_000, lapMs: 10_000 }]);
  });

  it('2件目以降は前回スプリットとの差がラップタイムになる', () => {
    const laps = addLap(addLap([], 10_000), 25_500);
    expect(laps[1]).toEqual({ index: 2, splitMs: 25_500, lapMs: 15_500 });
  });

  it('元の配列を書き換えない', () => {
    const before: Lap[] = [{ index: 1, splitMs: 1000, lapMs: 1000 }];
    addLap(before, 2000);
    expect(before).toHaveLength(1);
  });

  it('経過が前回以下でもラップタイムは負にならない', () => {
    const laps = addLap([{ index: 1, splitMs: 5000, lapMs: 5000 }], 4000);
    expect(laps[1]).toEqual({ index: 2, splitMs: 5000, lapMs: 0 });
  });
});

describe('removeLap', () => {
  const laps: Lap[] = [
    { index: 1, splitMs: 10_000, lapMs: 10_000 },
    { index: 2, splitMs: 15_000, lapMs: 5_000 },
    { index: 3, splitMs: 21_500, lapMs: 6_500 },
  ];

  it('指定したラップだけを消し、番号を振り直してラップタイムを再計算する', () => {
    expect(removeLap(laps, 2)).toEqual([
      { index: 1, splitMs: 10_000, lapMs: 10_000 },
      { index: 2, splitMs: 21_500, lapMs: 11_500 },
    ]);
  });

  it('1件目を消すと次のラップタイムはスプリットそのものになる', () => {
    expect(removeLap(laps, 1)[0]).toEqual({ index: 1, splitMs: 15_000, lapMs: 15_000 });
  });

  it('存在しない番号では何も変えず、元の配列も書き換えない', () => {
    expect(removeLap(laps, 99)).toBe(laps);
    expect(laps).toHaveLength(3);
  });
});

describe('fastestSlowest', () => {
  const lap = (index: number, lapMs: number): Lap => ({ index, splitMs: lapMs, lapMs });

  it('2件未満では強調しない', () => {
    expect(fastestSlowest([])).toEqual({ fastest: null, slowest: null });
    expect(fastestSlowest([lap(1, 1000)])).toEqual({ fastest: null, slowest: null });
  });

  it('最速と最遅のラップ番号を返す', () => {
    expect(fastestSlowest([lap(1, 3000), lap(2, 1000), lap(3, 2000)])).toEqual({
      fastest: 2,
      slowest: 1,
    });
  });

  it('全て同タイムなら強調しない', () => {
    expect(fastestSlowest([lap(1, 1000), lap(2, 1000)])).toEqual({
      fastest: null,
      slowest: null,
    });
  });

  it('同タイムが複数ある場合は最初のものを返す', () => {
    expect(fastestSlowest([lap(1, 1000), lap(2, 1000), lap(3, 2000)])).toEqual({
      fastest: 1,
      slowest: 3,
    });
  });
});

describe('averageLapMs', () => {
  const lap = (index: number, lapMs: number): Lap => ({ index, splitMs: lapMs, lapMs });

  it('ラップタイムの算術平均を返す', () => {
    expect(averageLapMs([lap(1, 10_000), lap(2, 5_000)])).toBe(7_500);
    expect(averageLapMs([lap(1, 1_000), lap(2, 2_000), lap(3, 2_000)])).toBeCloseTo(5_000 / 3);
  });

  it('ラップが1件ならそのラップタイムが平均になる', () => {
    expect(averageLapMs([lap(1, 3_210)])).toBe(3_210);
  });

  it('ラップ0件では null を返す', () => {
    expect(averageLapMs([])).toBeNull();
  });
});

describe('lapRangeMs（最速・最遅の差）', () => {
  const lap = (index: number, lapMs: number): Lap => ({ index, splitMs: lapMs, lapMs });

  it('最遅と最速のラップタイムの差を返す', () => {
    expect(lapRangeMs([lap(1, 10_000), lap(2, 5_000), lap(3, 6_500)])).toBe(5_000);
  });

  it('全て同タイムなら0を返す', () => {
    expect(lapRangeMs([lap(1, 5_000), lap(2, 5_000)])).toBe(0);
  });

  it('ラップが1件以下では null を返す', () => {
    expect(lapRangeMs([])).toBeNull();
    expect(lapRangeMs([lap(1, 5_000)])).toBeNull();
  });
});

describe('cumulativeLapPercent（累計割合）', () => {
  const laps: Lap[] = [
    { index: 1, splitMs: 1000, lapMs: 1000 },
    { index: 2, splitMs: 3000, lapMs: 2000 },
    { index: 3, splitMs: 4000, lapMs: 1000 },
  ];

  it('スプリットを最終スプリットで割った割合（%）を返す', () => {
    expect(cumulativeLapPercent(laps, 1)).toBe(25);
    expect(cumulativeLapPercent(laps, 2)).toBe(75);
    expect(cumulativeLapPercent(laps, 3)).toBe(100);
  });

  it('最終スプリットが0、または存在しない番号では null を返す', () => {
    expect(cumulativeLapPercent([{ index: 1, splitMs: 0, lapMs: 0 }], 1)).toBeNull();
    expect(cumulativeLapPercent(laps, 99)).toBeNull();
    expect(cumulativeLapPercent([], 1)).toBeNull();
  });

  it('小数第1位までの%表示に整形し、null は — になる', () => {
    expect(formatCumulativeLapPercent(25)).toBe('25.0%');
    expect(formatCumulativeLapPercent(100)).toBe('100.0%');
    expect(formatCumulativeLapPercent(100 / 3)).toBe('33.3%');
    expect(formatCumulativeLapPercent(null)).toBe('—');
  });
});

describe('longestLapPercent（最長ラップ割合）', () => {
  const lap = (index: number, lapMs: number): Lap => ({ index, splitMs: lapMs, lapMs });

  it('最長ラップタイムが全ラップ合計に占める割合（%）を返す', () => {
    // 合計4000、最長2000 → 50%
    expect(longestLapPercent([lap(1, 1000), lap(2, 2000), lap(3, 1000)])).toBe(50);
    // 合計3000、最長2000 → 66.66...%
    expect(longestLapPercent([lap(1, 1000), lap(2, 2000)])).toBeCloseTo(200 / 3);
  });

  it('ラップ1件では100を返す', () => {
    expect(longestLapPercent([lap(1, 5000)])).toBe(100);
  });

  it('ラップ0件・合計0では null を返す', () => {
    expect(longestLapPercent([])).toBeNull();
    expect(longestLapPercent([lap(1, 0)])).toBeNull();
    expect(longestLapPercent([lap(1, 0), lap(2, 0)])).toBeNull();
  });
});

describe('lapStdDevMs（ラップタイム標準偏差）', () => {
  const lap = (index: number, lapMs: number): Lap => ({ index, splitMs: lapMs, lapMs });

  it('母標準偏差（分散は件数で割る）を返す', () => {
    // 平均2000、偏差 ±1000 → 分散 (1000^2+1000^2)/2 = 1000^2
    expect(lapStdDevMs([lap(1, 1000), lap(2, 3000)])).toBe(1000);
    // 平均2000、偏差 -1000/0/+1000 → 分散 2,000,000/3
    expect(lapStdDevMs([lap(1, 1000), lap(2, 2000), lap(3, 3000)])).toBeCloseTo(
      Math.sqrt(2_000_000 / 3),
    );
  });

  it('全て同タイムなら0を返す', () => {
    expect(lapStdDevMs([lap(1, 5000), lap(2, 5000)])).toBe(0);
  });

  it('ラップが1件以下では null を返す', () => {
    expect(lapStdDevMs([])).toBeNull();
    expect(lapStdDevMs([lap(1, 5000)])).toBeNull();
  });
});

describe('orderLaps', () => {
  const laps: Lap[] = [
    { index: 1, splitMs: 1000, lapMs: 1000 },
    { index: 2, splitMs: 3000, lapMs: 2000 },
  ];

  it('新しい順は逆順、古い順はそのまま', () => {
    expect(orderLaps(laps, 'newest').map((l) => l.index)).toEqual([2, 1]);
    expect(orderLaps(laps, 'oldest').map((l) => l.index)).toEqual([1, 2]);
  });

  it('元の配列を書き換えない', () => {
    orderLaps(laps, 'newest');
    expect(laps.map((l) => l.index)).toEqual([1, 2]);
  });
});

describe('formatLapsText', () => {
  const laps: Lap[] = [
    { index: 1, splitMs: 10_000, lapMs: 10_000 },
    { index: 2, splitMs: 15_500, lapMs: 5_500 },
  ];

  it('見出しと各ラップを1行ずつのテキストにする（渡された並び順のまま）', () => {
    expect(formatLapsText(laps, 'centisecond')).toBe(
      [
        'ラップ一覧（2件）',
        '平均ラップタイム 00:07.75',
        '1: ラップタイム 00:10.00 / スプリット 00:10.00',
        '2: ラップタイム 00:05.50 / スプリット 00:15.50',
      ].join('\n'),
    );
    expect(formatLapsText(orderLaps(laps, 'newest'), 'centisecond')).toBe(
      [
        'ラップ一覧（2件）',
        '平均ラップタイム 00:07.75',
        '2: ラップタイム 00:05.50 / スプリット 00:15.50',
        '1: ラップタイム 00:10.00 / スプリット 00:10.00',
      ].join('\n'),
    );
  });

  it('表示桁（ミリ秒）を反映する', () => {
    expect(formatLapsText([laps[1]], 'millisecond')).toBe(
      [
        'ラップ一覧（1件）',
        '平均ラップタイム 00:05.500',
        '2: ラップタイム 00:05.500 / スプリット 00:15.500',
      ].join('\n'),
    );
  });

  it('平均が割り切れない場合は切り捨てて表示する（四捨五入しない）', () => {
    const uneven: Lap[] = [
      { index: 1, splitMs: 1_000, lapMs: 1_000 },
      { index: 2, splitMs: 3_000, lapMs: 2_000 },
      { index: 3, splitMs: 5_000, lapMs: 2_000 },
    ];
    // 平均 1666.66...ms は 00:01.66（百分秒）/ 00:01.666（ミリ秒）に切り捨てる
    expect(formatLapsText(uneven, 'centisecond')).toContain('平均ラップタイム 00:01.66');
    expect(formatLapsText(uneven, 'millisecond')).toContain('平均ラップタイム 00:01.666');
  });

  it('ラップ0件では見出しだけになる', () => {
    expect(formatLapsText([], 'centisecond')).toBe('ラップ一覧（0件）');
  });
});

describe('formatLapsCsv（ラップ一覧のCSVコピー用テキスト）', () => {
  it('見出し行と各ラップをカンマ区切りで並べる', () => {
    const laps: Lap[] = [
      { index: 2, splitMs: 15_000, lapMs: 5_000 },
      { index: 1, splitMs: 10_000, lapMs: 10_000 },
    ];
    expect(formatLapsCsv(laps, 'centisecond')).toBe(
      ['ラップ,ラップタイム,スプリット', '2,00:05.00,00:15.00', '1,00:10.00,00:10.00'].join('\n'),
    );
    expect(formatLapsCsv(laps, 'millisecond')).toContain('2,00:05.000,00:15.000');
  });
  it('ラップ0件では見出し行だけになる', () => {
    expect(formatLapsCsv([], 'centisecond')).toBe('ラップ,ラップタイム,スプリット');
  });
});

describe('formatTotalTimeText（合計時間のコピー用テキスト）', () => {
  it('合計時間をラベル付きで表示桁に合わせて整形する', () => {
    expect(formatTotalTimeText(61_234, 'centisecond')).toBe('合計時間 01:01.23');
    expect(formatTotalTimeText(61_234, 'millisecond')).toBe('合計時間 01:01.234');
    expect(formatTotalTimeText(0, 'centisecond')).toBe('合計時間 00:00.00');
  });
});

describe('normalizeSettings', () => {
  it('正しい値はそのまま返す', () => {
    expect(
      normalizeSettings({ precision: 'millisecond', lapOrder: 'oldest', lapGoal: 10 }),
    ).toEqual({
      precision: 'millisecond',
      lapOrder: 'oldest',
      lapGoal: 10,
    });
  });

  it('未知の値・欠落は既定値に寄せる', () => {
    expect(normalizeSettings({})).toEqual({
      precision: 'centisecond',
      lapOrder: 'newest',
      lapGoal: 0,
    });
    expect(
      normalizeSettings({
        precision: 'second' as never,
        lapOrder: 'random' as never,
        lapGoal: 7 as never,
      }),
    ).toEqual({ precision: 'centisecond', lapOrder: 'newest', lapGoal: 0 });
  });
});

describe('previousLapDiffMs / formatLapDiff（前ラップとの差）', () => {
  const laps: Lap[] = [
    { index: 1, splitMs: 10_000, lapMs: 10_000 },
    { index: 2, splitMs: 15_000, lapMs: 5_000 },
    { index: 3, splitMs: 21_500, lapMs: 6_500 },
    { index: 4, splitMs: 28_000, lapMs: 6_500 },
  ];

  it('1件目は前ラップがないため null になる', () => {
    expect(previousLapDiffMs(laps, 1)).toBeNull();
    expect(previousLapDiffMs([], 1)).toBeNull();
    expect(previousLapDiffMs(laps, 99)).toBeNull();
  });

  it('当該ラップタイムから前ラップタイムを引いた差を返す', () => {
    expect(previousLapDiffMs(laps, 2)).toBe(-5_000);
    expect(previousLapDiffMs(laps, 3)).toBe(1_500);
    expect(previousLapDiffMs(laps, 4)).toBe(0);
  });

  it('符号付きで整形し、同タイムは ±、前ラップなしは — になる', () => {
    expect(formatLapDiff(-5_000, 'centisecond')).toBe('-00:05.00');
    expect(formatLapDiff(1_500, 'centisecond')).toBe('+00:01.50');
    expect(formatLapDiff(0, 'centisecond')).toBe('±00:00.00');
    expect(formatLapDiff(null, 'centisecond')).toBe('—');
    expect(formatLapDiff(-1_234, 'millisecond')).toBe('-00:01.234');
  });
});

describe('averageLapDiffMs（平均ラップとの差）', () => {
  it('ラップタイムから平均ラップタイムを引いた差を返す', () => {
    // 平均 7.5秒: 10秒のラップは +2.5秒、5秒のラップは -2.5秒
    expect(averageLapDiffMs(10_000, 7_500)).toBe(2_500);
    expect(averageLapDiffMs(5_000, 7_500)).toBe(-2_500);
  });

  it('平均と同タイムでは0になる', () => {
    expect(averageLapDiffMs(7_500, 7_500)).toBe(0);
  });

  it('平均が null の場合は null を返す', () => {
    expect(averageLapDiffMs(10_000, null)).toBeNull();
  });
});

describe('medianLapMs（ラップタイム中央値）', () => {
  const lap = (index: number, lapMs: number): Lap => ({ index, splitMs: lapMs, lapMs });
  it('奇数件では中央の値、偶数件では中央2値の平均を返す', () => {
    expect(medianLapMs([lap(1, 10_000), lap(2, 5_000), lap(3, 6_500)])).toBe(6_500);
    expect(medianLapMs([lap(1, 10_000), lap(2, 5_000)])).toBe(7_500);
    expect(medianLapMs([lap(1, 3_210)])).toBe(3_210);
  });
  it('ラップ0件では null を返し、元の配列を変更しない', () => {
    const laps = [lap(1, 10_000), lap(2, 5_000), lap(3, 6_500)];
    medianLapMs(laps);
    expect(laps.map((l) => l.lapMs)).toEqual([10_000, 5_000, 6_500]);
    expect(medianLapMs([])).toBeNull();
  });
});

describe('lapGoalProgress（ラップ数の目標到達）', () => {
  it('目標未設定（0）では null を返す', () => {
    expect(lapGoalProgress(3, 0)).toBeNull();
  });

  it('未達では残り件数と未達成を返す', () => {
    expect(lapGoalProgress(0, 5)).toEqual({ goal: 5, count: 0, remaining: 5, achieved: false });
    expect(lapGoalProgress(3, 5)).toEqual({ goal: 5, count: 3, remaining: 2, achieved: false });
  });

  it('到達・超過では残り0で達成を返す', () => {
    expect(lapGoalProgress(5, 5)).toEqual({ goal: 5, count: 5, remaining: 0, achieved: true });
    expect(lapGoalProgress(7, 5)).toEqual({ goal: 5, count: 7, remaining: 0, achieved: true });
  });
});
