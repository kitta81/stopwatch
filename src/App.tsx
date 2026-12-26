import {
  Button,
  Container,
  Group,
  MantineProvider,
  Paper,
  SegmentedControl,
  Stack,
  Text,
  Title,
} from '@mantine/core';
import { useEffect, useState } from 'react';
import { LapList } from './components/LapList';
import { formatElapsed, formatTotalTimeText } from './domain/logic';
import { loadSettings, saveSettings } from './domain/storage';
import type { DisplayPrecision, LapOrder, StopwatchSettings } from './domain/types';
import { useStopwatch } from './hooks/useStopwatch';

export default function App() {
  const [settings, setSettings] = useState<StopwatchSettings>(() => loadSettings());
  const { status, elapsedMs, laps, start, stop, reset, lap, removeLap } = useStopwatch();

  useEffect(() => {
    saveSettings(settings);
  }, [settings]);

  // コピー済み表示は2秒間出す（計測中は経過時間が変わり続けるため、
  // 内容との一致で判定すると表示が一瞬で消えてしまう）
  const [totalCopied, setTotalCopied] = useState(false);
  const totalText = formatTotalTimeText(elapsedMs, settings.precision);

  useEffect(() => {
    if (!totalCopied) return;
    const timer = setTimeout(() => setTotalCopied(false), 2_000);
    return () => clearTimeout(timer);
  }, [totalCopied]);

  const handleCopyTotal = async () => {
    // 非セキュアなコンテキスト等では navigator.clipboard が無いことがある
    if (!navigator.clipboard) return;
    try {
      await navigator.clipboard.writeText(totalText);
      setTotalCopied(true);
    } catch {
      // コピーできなくても計測は続ける（表示は変えない）
      setTotalCopied(false);
    }
  };

  const running = status === 'running';
  const startLabel = status === 'paused' ? '再開' : 'スタート';

  return (
    <MantineProvider defaultColorScheme="auto">
      <Container size="sm" py="xl">
        <Stack gap="lg">
          <div>
            <Title order={1}>ストップウォッチ</Title>
            <Text c="dimmed">
              ラップ記録付きのストップウォッチです。計測はブラウザ内だけで行われ、設定だけが保存されます。再読み込みすると計測はリセットされます。
            </Text>
          </div>

          <Paper withBorder p="lg" radius="md">
            <Stack gap="md" align="center">
              <Text
                aria-label="経過時間"
                ff="monospace"
                fw={700}
                style={{ fontSize: '3rem', lineHeight: 1.1, fontVariantNumeric: 'tabular-nums' }}
              >
                {formatElapsed(elapsedMs, settings.precision)}
              </Text>
              <Text c="dimmed" aria-label="計測状態">
                {status === 'running' ? '計測中' : status === 'paused' ? '一時停止中' : '待機中'}
              </Text>
              <Group grow style={{ width: '100%' }}>
                {running ? (
                  <Button size="lg" color="red" onClick={stop}>
                    ストップ
                  </Button>
                ) : (
                  <Button size="lg" onClick={start}>
                    {startLabel}
                  </Button>
                )}
                <Button size="lg" variant="light" onClick={lap} disabled={!running}>
                  ラップ
                </Button>
                <Button
                  size="lg"
                  variant="default"
                  onClick={reset}
                  disabled={status === 'idle' && elapsedMs === 0 && laps.length === 0}
                >
                  リセット
                </Button>
              </Group>
              <Button
                variant="light"
                onClick={handleCopyTotal}
                disabled={elapsedMs === 0}
                style={{ width: '100%' }}
              >
                {totalCopied ? '合計時間をコピーしました' : '合計時間をコピー'}
              </Button>
            </Stack>
          </Paper>

          <Group grow align="flex-start">
            <div>
              <Text size="sm" fw={500} mb={4}>
                表示桁
              </Text>
              <SegmentedControl
                aria-label="表示桁"
                fullWidth
                value={settings.precision}
                onChange={(value) =>
                  setSettings({ ...settings, precision: value as DisplayPrecision })
                }
                data={[
                  { value: 'centisecond', label: '0.01秒' },
                  { value: 'millisecond', label: '0.001秒' },
                ]}
              />
            </div>
            <div>
              <Text size="sm" fw={500} mb={4}>
                ラップの並び順
              </Text>
              <SegmentedControl
                aria-label="ラップの並び順"
                fullWidth
                value={settings.lapOrder}
                onChange={(value) => setSettings({ ...settings, lapOrder: value as LapOrder })}
                data={[
                  { value: 'newest', label: '新しい順' },
                  { value: 'oldest', label: '古い順' },
                ]}
              />
            </div>
          </Group>

          <LapList laps={laps} settings={settings} onRemoveLap={removeLap} />
        </Stack>
      </Container>
    </MantineProvider>
  );
}
