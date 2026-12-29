import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from './App';
import { SETTINGS_KEY } from './domain/storage';

describe('App', () => {
  let now: number;

  beforeEach(() => {
    localStorage.clear();
    vi.useFakeTimers({ shouldAdvanceTime: false });
    now = 1000;
    vi.spyOn(performance, 'now').mockImplementation(() => now);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  // fake timers 下では userEvent が計測タイマーと競合して待機するため、
  // pomodoro-timer と同様に fireEvent で同期的に操作する
  function setup() {
    render(<App />);
  }

  function click(el: HTMLElement) {
    fireEvent.click(el);
  }

  function advance(ms: number) {
    now += ms;
    act(() => {
      vi.advanceTimersByTime(ms);
    });
  }

  it('タイトルと初期表示（00:00.00・待機中）が出る', () => {
    setup();
    expect(screen.getByRole('heading', { name: 'ストップウォッチ' })).toBeInTheDocument();
    expect(screen.getByLabelText('経過時間')).toHaveTextContent('00:00.00');
    expect(screen.getByLabelText('計測状態')).toHaveTextContent('待機中');
    expect(screen.getByText(/ラップはまだありません/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'ラップ' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'リセット' })).toBeDisabled();
  });

  it('スタート→ストップ→再開→リセットができる', () => {
    setup();
    click(screen.getByRole('button', { name: 'スタート' }));
    expect(screen.getByLabelText('計測状態')).toHaveTextContent('計測中');
    advance(61_234);
    expect(screen.getByLabelText('経過時間')).toHaveTextContent('01:01.23');

    click(screen.getByRole('button', { name: 'ストップ' }));
    expect(screen.getByLabelText('計測状態')).toHaveTextContent('一時停止中');
    advance(10_000);
    expect(screen.getByLabelText('経過時間')).toHaveTextContent('01:01.23');

    click(screen.getByRole('button', { name: '再開' }));
    advance(1000);
    expect(screen.getByLabelText('経過時間')).toHaveTextContent('01:02.23');

    click(screen.getByRole('button', { name: 'リセット' }));
    expect(screen.getByLabelText('経過時間')).toHaveTextContent('00:00.00');
    expect(screen.getByLabelText('計測状態')).toHaveTextContent('待機中');
  });

  it('ラップを記録し、ラップタイムとスプリット・最速/最遅が表示される', () => {
    setup();
    click(screen.getByRole('button', { name: 'スタート' }));
    advance(10_000);
    click(screen.getByRole('button', { name: 'ラップ' }));
    advance(5_000);
    click(screen.getByRole('button', { name: 'ラップ' }));

    expect(screen.getByText('ラップ一覧（2件）')).toBeInTheDocument();
    expect(screen.getByText('平均ラップタイム 00:07.50')).toBeInTheDocument();
    expect(screen.getByText('最速・最遅の差 00:05.00')).toBeInTheDocument();
    expect(screen.getByText('ラップタイム中央値 00:07.50')).toBeInTheDocument();
    // 最長10秒 / 合計15秒 = 66.7%
    expect(screen.getByText('最長ラップ割合 66.7%')).toBeInTheDocument();
    // 新しい順（既定）: ラップ2（区間5秒・累計15秒）が先
    const rows = screen.getAllByRole('row');
    expect(rows[1]).toHaveTextContent('00:05.00');
    expect(rows[1]).toHaveTextContent('00:15.00');
    expect(rows[1]).toHaveTextContent('最速');
    expect(rows[2]).toHaveTextContent('00:10.00');
    expect(rows[2]).toHaveTextContent('最遅');
  });

  it('ラップを1件削除でき、残りの番号とラップタイムが振り直される', () => {
    setup();
    click(screen.getByRole('button', { name: 'スタート' }));
    advance(10_000);
    click(screen.getByRole('button', { name: 'ラップ' }));
    advance(5_000);
    click(screen.getByRole('button', { name: 'ラップ' }));
    advance(6_500);
    click(screen.getByRole('button', { name: 'ラップ' }));

    click(screen.getByRole('button', { name: 'ラップ2を削除' }));
    expect(screen.getByText('ラップ一覧（2件）')).toBeInTheDocument();
    expect(screen.getByLabelText('計測状態')).toHaveTextContent('計測中');
    const rows = screen.getAllByRole('row');
    // 新しい順: 旧ラップ3がラップ2になり、区間は21.50-10.00=11.50秒
    expect(rows[1]).toHaveTextContent('00:11.50');
    expect(rows[1]).toHaveTextContent('00:21.50');
    expect(screen.queryByRole('button', { name: 'ラップ3を削除' })).not.toBeInTheDocument();

    click(screen.getByRole('button', { name: 'ラップ2を削除' }));
    click(screen.getByRole('button', { name: 'ラップ1を削除' }));
    expect(screen.getByText(/ラップはまだありません/)).toBeInTheDocument();
  });

  it('最速・最遅の差はラップ1件では表示されず、同タイムでは0になる', () => {
    setup();
    click(screen.getByRole('button', { name: 'スタート' }));
    advance(5_000);
    click(screen.getByRole('button', { name: 'ラップ' }));
    expect(screen.queryByText(/最速・最遅の差/)).not.toBeInTheDocument();
    advance(5_000);
    click(screen.getByRole('button', { name: 'ラップ' }));
    expect(screen.getByText('最速・最遅の差 00:00.00')).toBeInTheDocument();
  });

  it('ラップ一覧に前ラップとの差が表示される（新しい順でも向きは変わらない）', () => {
    setup();
    click(screen.getByRole('button', { name: 'スタート' }));
    advance(10_000);
    click(screen.getByRole('button', { name: 'ラップ' }));
    advance(5_000);
    click(screen.getByRole('button', { name: 'ラップ' }));
    advance(6_500);
    click(screen.getByRole('button', { name: 'ラップ' }));

    expect(screen.getByRole('columnheader', { name: '前ラップとの差' })).toBeInTheDocument();
    const rows = screen.getAllByRole('row');
    // 新しい順: ラップ3（+1.50秒）、ラップ2（-5.00秒）、ラップ1（—）
    expect(rows[1]).toHaveTextContent('+00:01.50');
    expect(rows[2]).toHaveTextContent('-00:05.00');
    expect(rows[3]).toHaveTextContent('—');
  });

  it('ラップ一覧に平均ラップとの差が表示される', () => {
    setup();
    click(screen.getByRole('button', { name: 'スタート' }));
    advance(10_000);
    click(screen.getByRole('button', { name: 'ラップ' }));
    advance(5_000);
    click(screen.getByRole('button', { name: 'ラップ' }));

    expect(screen.getByRole('columnheader', { name: '平均との差' })).toBeInTheDocument();
    const rows = screen.getAllByRole('row');
    // 新しい順・平均7.50秒: ラップ2（-2.50秒）、ラップ1（+2.50秒）
    expect(rows[1]).toHaveTextContent('-00:02.50');
    expect(rows[2]).toHaveTextContent('+00:02.50');
  });

  it('ラップ一覧に累計割合が表示される（最終ラップは100.0%）', () => {
    setup();
    click(screen.getByRole('button', { name: 'スタート' }));
    advance(1_000);
    click(screen.getByRole('button', { name: 'ラップ' }));
    advance(2_000);
    click(screen.getByRole('button', { name: 'ラップ' }));
    advance(1_000);
    click(screen.getByRole('button', { name: 'ラップ' }));

    expect(screen.getByRole('columnheader', { name: '累計割合' })).toBeInTheDocument();
    const rows = screen.getAllByRole('row');
    // 新しい順: ラップ3（100.0%）、ラップ2（75.0%）、ラップ1（25.0%）
    expect(rows[1]).toHaveTextContent('100.0%');
    expect(rows[2]).toHaveTextContent('75.0%');
    expect(rows[3]).toHaveTextContent('25.0%');
  });

  it('ラップタイム標準偏差はラップ1件では表示されず、2件以上で表示される', () => {
    setup();
    click(screen.getByRole('button', { name: 'スタート' }));
    advance(1_000);
    click(screen.getByRole('button', { name: 'ラップ' }));
    expect(screen.queryByText(/ラップタイム標準偏差/)).not.toBeInTheDocument();
    advance(3_000);
    click(screen.getByRole('button', { name: 'ラップ' }));
    // ラップ 1秒・3秒の母標準偏差は1秒
    expect(screen.getByText('ラップタイム標準偏差 00:01.00')).toBeInTheDocument();
  });

  it('表示桁を0.001秒に変えるとミリ秒まで表示され、設定が保存される', () => {
    setup();
    click(screen.getByRole('button', { name: 'スタート' }));
    advance(1234);
    click(screen.getByText('0.001秒'));
    expect(screen.getByLabelText('経過時間')).toHaveTextContent('00:01.234');
    const stored = JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? '{}') as {
      settings: { precision: string };
    };
    expect(stored.settings.precision).toBe('millisecond');
  });

  it('ラップの並び順を古い順に変えられる', () => {
    setup();
    click(screen.getByRole('button', { name: 'スタート' }));
    advance(10_000);
    click(screen.getByRole('button', { name: 'ラップ' }));
    advance(5_000);
    click(screen.getByRole('button', { name: 'ラップ' }));
    click(screen.getByText('古い順'));
    const rows = screen.getAllByRole('row');
    expect(rows[1]).toHaveTextContent('00:10.00');
    expect(rows[2]).toHaveTextContent('00:05.00');
  });

  it('ラップ一覧をテキストでコピーでき、内容が変わると表示が戻る', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    setup();
    // ラップ0件ではコピーボタンが出ない
    expect(screen.queryByRole('button', { name: 'ラップをコピー' })).not.toBeInTheDocument();

    click(screen.getByRole('button', { name: 'スタート' }));
    advance(10_000);
    click(screen.getByRole('button', { name: 'ラップ' }));
    advance(5_000);
    click(screen.getByRole('button', { name: 'ラップ' }));

    await act(async () => {
      click(screen.getByRole('button', { name: 'ラップをコピー' }));
    });
    // 既定の新しい順・0.01秒表示のままコピーされる
    expect(writeText).toHaveBeenCalledWith(
      [
        'ラップ一覧（2件）',
        '平均ラップタイム 00:07.50',
        '2: ラップタイム 00:05.00 / スプリット 00:15.00',
        '1: ラップタイム 00:10.00 / スプリット 00:10.00',
      ].join('\n'),
    );
    expect(screen.getByRole('button', { name: 'コピーしました' })).toBeInTheDocument();

    // ラップが増えて内容が変わると表示が戻る
    advance(3_000);
    click(screen.getByRole('button', { name: 'ラップ' }));
    expect(screen.getByRole('button', { name: 'ラップをコピー' })).toBeInTheDocument();
  });

  it('ラップ一覧をCSVでコピーでき、内容が変わると表示が戻る', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    setup();
    expect(screen.queryByRole('button', { name: 'CSVをコピー' })).not.toBeInTheDocument();
    click(screen.getByRole('button', { name: 'スタート' }));
    advance(10_000);
    click(screen.getByRole('button', { name: 'ラップ' }));
    advance(5_000);
    click(screen.getByRole('button', { name: 'ラップ' }));
    await act(async () => {
      click(screen.getByRole('button', { name: 'CSVをコピー' }));
    });
    expect(writeText).toHaveBeenCalledWith(
      ['ラップ,ラップタイム,スプリット', '2,00:05.00,00:15.00', '1,00:10.00,00:10.00'].join('\n'),
    );
    expect(screen.getByRole('button', { name: 'CSVをコピーしました' })).toBeInTheDocument();
    advance(3_000);
    click(screen.getByRole('button', { name: 'ラップ' }));
    expect(screen.getByRole('button', { name: 'CSVをコピー' })).toBeInTheDocument();
  });

  it('コピーに失敗しても計測は止まらず、ボタン表示は変わらない', async () => {
    const writeText = vi.fn().mockRejectedValue(new Error('denied'));
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    setup();
    click(screen.getByRole('button', { name: 'スタート' }));
    advance(10_000);
    click(screen.getByRole('button', { name: 'ラップ' }));

    await act(async () => {
      click(screen.getByRole('button', { name: 'ラップをコピー' }));
    });
    expect(screen.getByRole('button', { name: 'ラップをコピー' })).toBeInTheDocument();
    expect(screen.getByLabelText('計測状態')).toHaveTextContent('計測中');
  });

  it('クリップボードが使えない環境でも落ちず、ボタン表示は変わらない', async () => {
    Object.defineProperty(navigator, 'clipboard', { value: undefined, configurable: true });
    setup();
    click(screen.getByRole('button', { name: 'スタート' }));
    advance(10_000);
    click(screen.getByRole('button', { name: 'ラップ' }));

    await act(async () => {
      click(screen.getByRole('button', { name: 'ラップをコピー' }));
    });
    expect(screen.getByRole('button', { name: 'ラップをコピー' })).toBeInTheDocument();
    expect(screen.getByLabelText('計測状態')).toHaveTextContent('計測中');
  });

  it('合計時間をコピーでき、コピー済み表示は2秒後に戻る', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    setup();
    // 経過0ではコピーできない
    expect(screen.getByRole('button', { name: '合計時間をコピー' })).toBeDisabled();

    click(screen.getByRole('button', { name: 'スタート' }));
    advance(15_000);
    click(screen.getByRole('button', { name: 'ストップ' }));
    await act(async () => {
      click(screen.getByRole('button', { name: '合計時間をコピー' }));
    });
    expect(writeText).toHaveBeenCalledWith('合計時間 00:15.00');
    expect(screen.getByRole('button', { name: '合計時間をコピーしました' })).toBeInTheDocument();

    // 再開して計測中でも2秒間はコピー済み表示が残り、その後戻る
    click(screen.getByRole('button', { name: '再開' }));
    advance(1_000);
    expect(screen.getByRole('button', { name: '合計時間をコピーしました' })).toBeInTheDocument();
    advance(1_000);
    expect(screen.getByRole('button', { name: '合計時間をコピー' })).toBeInTheDocument();
  });

  it('合計時間のコピーに失敗しても計測は止まらず、ボタン表示は変わらない', async () => {
    const writeText = vi.fn().mockRejectedValue(new Error('denied'));
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    setup();
    click(screen.getByRole('button', { name: 'スタート' }));
    advance(5_000);
    await act(async () => {
      click(screen.getByRole('button', { name: '合計時間をコピー' }));
    });
    expect(screen.getByRole('button', { name: '合計時間をコピー' })).toBeInTheDocument();
    expect(screen.getByLabelText('計測状態')).toHaveTextContent('計測中');
  });

  it('クリップボードが使えない環境でも合計時間のコピーで落ちない', async () => {
    Object.defineProperty(navigator, 'clipboard', { value: undefined, configurable: true });
    setup();
    click(screen.getByRole('button', { name: 'スタート' }));
    advance(5_000);
    await act(async () => {
      click(screen.getByRole('button', { name: '合計時間をコピー' }));
    });
    expect(screen.getByRole('button', { name: '合計時間をコピー' })).toBeInTheDocument();
    expect(screen.getByLabelText('計測状態')).toHaveTextContent('計測中');
  });

  it('スペースキーで開始・停止・再開でき、案内文が出る', () => {
    setup();
    expect(screen.getByText(/スペースキーでも開始・停止できます/)).toBeInTheDocument();
    fireEvent.keyDown(window, { key: ' ', code: 'Space' });
    expect(screen.getByLabelText('計測状態')).toHaveTextContent('計測中');
    advance(5_000);
    fireEvent.keyDown(window, { key: ' ', code: 'Space' });
    expect(screen.getByLabelText('計測状態')).toHaveTextContent('一時停止中');
    expect(screen.getByLabelText('経過時間')).toHaveTextContent('00:05.00');
    fireEvent.keyDown(window, { key: ' ', code: 'Space' });
    expect(screen.getByLabelText('計測状態')).toHaveTextContent('計測中');
  });

  it('スペースキーの長押し繰り返し・修飾キー併用では切り替わらない', () => {
    setup();
    fireEvent.keyDown(window, { key: ' ', code: 'Space', repeat: true });
    expect(screen.getByLabelText('計測状態')).toHaveTextContent('待機中');
    fireEvent.keyDown(window, { key: ' ', code: 'Space', ctrlKey: true });
    expect(screen.getByLabelText('計測状態')).toHaveTextContent('待機中');
    fireEvent.keyDown(window, { key: ' ', code: 'Space', metaKey: true });
    expect(screen.getByLabelText('計測状態')).toHaveTextContent('待機中');
    fireEvent.keyDown(window, { key: 'a', code: 'KeyA' });
    expect(screen.getByLabelText('計測状態')).toHaveTextContent('待機中');
  });

  it('ボタンにフォーカスがある場合はスペースキーで切り替わらない', () => {
    setup();
    const startButton = screen.getByRole('button', { name: 'スタート' });
    startButton.focus();
    fireEvent.keyDown(startButton, { key: ' ', code: 'Space' });
    expect(screen.getByLabelText('計測状態')).toHaveTextContent('待機中');
  });

  it('保存済み設定が復元される（計測状態は復元されない）', () => {
    localStorage.setItem(
      SETTINGS_KEY,
      JSON.stringify({ version: 1, settings: { precision: 'millisecond', lapOrder: 'oldest' } }),
    );
    setup();
    expect(screen.getByLabelText('経過時間')).toHaveTextContent('00:00.000');
    expect(screen.getByLabelText('計測状態')).toHaveTextContent('待機中');
  });
  it('目標ラップ数を設定すると進捗と目標達成が表示される', () => {
    setup();
    expect(screen.queryByText(/目標まであと/)).not.toBeInTheDocument();
    expect(screen.queryByText(/目標達成/)).not.toBeInTheDocument();

    click(screen.getByRole('radio', { name: '5件' }));
    expect(screen.getByText('目標まであと5件（ラップ 0件 / 目標 5件）')).toBeInTheDocument();

    click(screen.getByRole('button', { name: 'スタート' }));
    for (let i = 0; i < 3; i += 1) {
      advance(1000);
      click(screen.getByRole('button', { name: 'ラップ' }));
    }
    expect(screen.getByText('目標まであと2件（ラップ 3件 / 目標 5件）')).toBeInTheDocument();

    for (let i = 0; i < 2; i += 1) {
      advance(1000);
      click(screen.getByRole('button', { name: 'ラップ' }));
    }
    expect(screen.getByText('目標達成！ ラップ 5件 / 目標 5件')).toBeInTheDocument();

    const saved = JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? '{}') as {
      version: number;
      settings: { lapGoal: number };
    };
    expect(saved.version).toBe(2);
    expect(saved.settings.lapGoal).toBe(5);
  });
});
