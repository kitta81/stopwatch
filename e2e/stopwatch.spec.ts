import { expect, test } from '@playwright/test';

test('タイトルと初期表示（00:00.00・待機中）が表示される', async ({ page }) => {
  await page.goto('./');
  await expect(page.getByRole('heading', { name: 'ストップウォッチ' })).toBeVisible();
  await expect(page.getByLabel('経過時間', { exact: true })).toHaveText('00:00.00');
  await expect(page.getByLabel('計測状態', { exact: true })).toHaveText('待機中');
});

test('スタート→ラップ→ストップ→リセットができ、設定は再読み込みしても残る', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('button', { name: 'スタート', exact: true }).click();
  await expect(page.getByLabel('計測状態', { exact: true })).toHaveText('計測中');
  await page.waitForTimeout(1100);
  await page.getByRole('button', { name: 'ラップ', exact: true }).click();
  await expect(page.getByText('ラップ一覧（1件）')).toBeVisible();
  await page.getByRole('button', { name: 'ストップ', exact: true }).click();
  await expect(page.getByLabel('計測状態', { exact: true })).toHaveText('一時停止中');
  await expect(page.getByLabel('経過時間', { exact: true })).not.toHaveText('00:00.00');

  // 表示桁の設定は保存されるが、計測状態は保存されない
  await page.getByText('0.001秒').click();
  await page.reload();
  await expect(page.getByLabel('経過時間', { exact: true })).toHaveText('00:00.000');
  await expect(page.getByLabel('計測状態', { exact: true })).toHaveText('待機中');
  await expect(page.getByText(/ラップはまだありません/)).toBeVisible();
});
