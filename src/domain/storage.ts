import { DEFAULT_SETTINGS, normalizeSettings } from './logic';
import type { StopwatchSettings } from './types';

/**
 * 設定（表示桁・ラップの並び順・目標ラップ数）だけを localStorage に保存する。
 * 計測状態（経過時間・ラップ・実行中かどうか）は保存せず、
 * 再読み込みでリセットされる（spec.md「保存仕様」参照）。
 */
export const SETTINGS_KEY = 'stopwatch-settings';
export const SCHEMA_VERSION = 2;

interface StoredSettings {
  version: number;
  settings: StopwatchSettings;
}

export function loadSettings(): StopwatchSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<StoredSettings>;
    // v1（lapGoal なし）は lapGoal=0 として移行して読む。未知のバージョンは既定値
    if (parsed.version !== 1 && parsed.version !== SCHEMA_VERSION) {
      return { ...DEFAULT_SETTINGS };
    }
    if (typeof parsed.settings !== 'object' || parsed.settings === null) {
      return { ...DEFAULT_SETTINGS };
    }
    return normalizeSettings(parsed.settings);
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings: StopwatchSettings): void {
  const stored: StoredSettings = { version: SCHEMA_VERSION, settings: normalizeSettings(settings) };
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(stored));
  } catch {
    // 保存できなくても計測自体は続けられるので握りつぶす
  }
}
