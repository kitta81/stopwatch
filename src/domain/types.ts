/** ストップウォッチの状態。idle=未計測（0）、running=計測中、paused=一時停止中。 */
export type StopwatchStatus = 'idle' | 'running' | 'paused';

/** 経過時間の表示桁。centisecond=0.01秒まで、millisecond=0.001秒まで。 */
export type DisplayPrecision = 'centisecond' | 'millisecond';

/** ラップ一覧の並び順。newest=新しい順、oldest=古い順。 */
export type LapOrder = 'newest' | 'oldest';

/** ラップ1件。splitMs は開始からの累計、lapMs は前回ラップからの区間。 */
export interface Lap {
  /** 1始まりのラップ番号 */
  index: number;
  /** スプリット（開始からの累計ミリ秒） */
  splitMs: number;
  /** ラップタイム（区間ミリ秒） */
  lapMs: number;
}

/** 目標ラップ数。0=目標なし。選択肢は 5・10・20 件。 */
export type LapGoal = 0 | 5 | 10 | 20;

/** 保存する設定。計測状態（経過時間・ラップ）は保存しない。 */
export interface StopwatchSettings {
  precision: DisplayPrecision;
  lapOrder: LapOrder;
  lapGoal: LapGoal;
}
