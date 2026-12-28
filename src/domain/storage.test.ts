import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_SETTINGS } from './logic';
import { SCHEMA_VERSION, SETTINGS_KEY, loadSettings, saveSettings } from './storage';

describe('storage', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('保存した設定を読み戻せる', () => {
    saveSettings({ precision: 'millisecond', lapOrder: 'oldest', lapGoal: 10 });
    expect(loadSettings()).toEqual({ precision: 'millisecond', lapOrder: 'oldest', lapGoal: 10 });
    const raw = JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? '{}') as { version: number };
    expect(raw.version).toBe(SCHEMA_VERSION);
  });

  it('未保存なら既定値を返す', () => {
    expect(loadSettings()).toEqual(DEFAULT_SETTINGS);
  });

  it('壊れたJSONは既定値を返す', () => {
    localStorage.setItem(SETTINGS_KEY, '{broken');
    expect(loadSettings()).toEqual(DEFAULT_SETTINGS);
  });

  it('未知のバージョンは既定値を返す', () => {
    localStorage.setItem(
      SETTINGS_KEY,
      JSON.stringify({ version: 999, settings: { precision: 'millisecond', lapOrder: 'oldest' } }),
    );
    expect(loadSettings()).toEqual(DEFAULT_SETTINGS);
  });

  it('settingsがオブジェクトでない場合は既定値を返す', () => {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify({ version: SCHEMA_VERSION, settings: null }));
    expect(loadSettings()).toEqual(DEFAULT_SETTINGS);
    localStorage.setItem(SETTINGS_KEY, JSON.stringify({ version: SCHEMA_VERSION, settings: 42 }));
    expect(loadSettings()).toEqual(DEFAULT_SETTINGS);
  });

  it('未知の設定値は正規化して読む', () => {
    localStorage.setItem(
      SETTINGS_KEY,
      JSON.stringify({
        version: SCHEMA_VERSION,
        settings: { precision: 'hour', lapOrder: 'oldest' },
      }),
    );
    expect(loadSettings()).toEqual({ precision: 'centisecond', lapOrder: 'oldest', lapGoal: 0 });
  });

  it('v1の保存データは lapGoal なし（0）として移行して読める', () => {
    localStorage.setItem(
      SETTINGS_KEY,
      JSON.stringify({ version: 1, settings: { precision: 'millisecond', lapOrder: 'oldest' } }),
    );
    expect(loadSettings()).toEqual({ precision: 'millisecond', lapOrder: 'oldest', lapGoal: 0 });
  });

  it('保存に失敗しても例外を投げない', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('quota');
    });
    expect(() => saveSettings(DEFAULT_SETTINGS)).not.toThrow();
  });

  it('読み込みに失敗しても既定値を返す', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('denied');
    });
    expect(loadSettings()).toEqual(DEFAULT_SETTINGS);
  });
});
