import { Badge, Button, Group, Paper, Stack, Table, Text } from '@mantine/core';
import { useState } from 'react';
import {
  averageLapDiffMs,
  averageLapMs,
  cumulativeLapPercent,
  formatCumulativeLapPercent,
  fastestSlowest,
  formatElapsed,
  formatLapDiff,
  formatLapsCsv,
  formatLapsText,
  lapGoalProgress,
  lapRangeMs,
  lapStdDevMs,
  longestLapPercent,
  medianLapMs,
  orderLaps,
  previousLapDiffMs,
} from '../domain/logic';
import type { Lap, StopwatchSettings } from '../domain/types';

interface LapListProps {
  laps: Lap[];
  settings: StopwatchSettings;
  onRemoveLap: (lapIndex: number) => void;
}

/** ラップ一覧。ラップタイム・前ラップとの差・平均との差・スプリット・累計割合を表示し、最速・最遅にバッジを付ける。 */
export function LapList({ laps, settings, onRemoveLap }: LapListProps) {
  // コピー済み表示は「その内容をコピーしたとき」だけ出す（内容が変わると自動的に戻る）
  const [copiedText, setCopiedText] = useState<string | null>(null);
  const [copiedCsv, setCopiedCsv] = useState<string | null>(null);

  const goalProgress = lapGoalProgress(laps.length, settings.lapGoal);
  const goalText =
    goalProgress === null ? null : goalProgress.achieved ? (
      <Text fw={500} c="green" role="status" style={{ fontVariantNumeric: 'tabular-nums' }}>
        目標達成！ ラップ {goalProgress.count}件 / 目標 {goalProgress.goal}件
      </Text>
    ) : (
      <Text size="sm" c="dimmed" role="status" style={{ fontVariantNumeric: 'tabular-nums' }}>
        目標まであと{goalProgress.remaining}件（ラップ {goalProgress.count}件 / 目標{' '}
        {goalProgress.goal}件）
      </Text>
    );
  if (laps.length === 0) {
    return (
      <Stack gap="xs">
        {goalText}
        <Text c="dimmed" aria-label="ラップ一覧">
          ラップはまだありません。計測中に「ラップ」を押すと記録されます。
        </Text>
      </Stack>
    );
  }
  const { fastest, slowest } = fastestSlowest(laps);
  const average = averageLapMs(laps);
  const range = lapRangeMs(laps);
  const median = medianLapMs(laps);
  const stdDev = lapStdDevMs(laps);
  const longestPercent = longestLapPercent(laps);
  const ordered = orderLaps(laps, settings.lapOrder);
  const lapsText = formatLapsText(ordered, settings.precision);
  const copied = copiedText === lapsText;
  const lapsCsv = formatLapsCsv(ordered, settings.precision);
  const csvCopied = copiedCsv === lapsCsv;

  const copyToClipboard = async (text: string, setCopied: (value: string | null) => void) => {
    // 非セキュアなコンテキスト等では navigator.clipboard が無いことがある
    if (!navigator.clipboard) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(text);
    } catch {
      // コピーできなくても計測は続ける（表示は変えない）
      setCopied(null);
    }
  };

  return (
    <Paper withBorder p="md" radius="md">
      <Stack gap="xs">
        <Group justify="space-between" align="center">
          <Text fw={500}>ラップ一覧（{laps.length}件）</Text>
          <Group gap="xs">
            <Button
              variant="light"
              size="sm"
              onClick={() => void copyToClipboard(lapsText, setCopiedText)}
            >
              {copied ? 'コピーしました' : 'ラップをコピー'}
            </Button>
            <Button
              variant="light"
              size="sm"
              onClick={() => void copyToClipboard(lapsCsv, setCopiedCsv)}
            >
              {csvCopied ? 'CSVをコピーしました' : 'CSVをコピー'}
            </Button>
          </Group>
        </Group>
        {goalText}
        {average !== null && (
          <Text size="sm" c="dimmed" style={{ fontVariantNumeric: 'tabular-nums' }}>
            平均ラップタイム {formatElapsed(average, settings.precision)}
          </Text>
        )}
        {median !== null && (
          <Text size="sm" c="dimmed" style={{ fontVariantNumeric: 'tabular-nums' }}>
            ラップタイム中央値 {formatElapsed(median, settings.precision)}
          </Text>
        )}
        {stdDev !== null && (
          <Text size="sm" c="dimmed" style={{ fontVariantNumeric: 'tabular-nums' }}>
            ラップタイム標準偏差 {formatElapsed(stdDev, settings.precision)}
          </Text>
        )}
        {longestPercent !== null && (
          <Text size="sm" c="dimmed" style={{ fontVariantNumeric: 'tabular-nums' }}>
            最長ラップ割合 {formatCumulativeLapPercent(longestPercent)}
          </Text>
        )}
        {range !== null && (
          <Text size="sm" c="dimmed" style={{ fontVariantNumeric: 'tabular-nums' }}>
            最速・最遅の差 {formatElapsed(range, settings.precision)}
          </Text>
        )}
        <Table aria-label="ラップ一覧">
          <Table.Thead>
            <Table.Tr>
              <Table.Th>ラップ</Table.Th>
              <Table.Th style={{ textAlign: 'right' }}>ラップタイム</Table.Th>
              <Table.Th style={{ textAlign: 'right' }}>前ラップとの差</Table.Th>
              <Table.Th style={{ textAlign: 'right' }}>平均との差</Table.Th>
              <Table.Th style={{ textAlign: 'right' }}>スプリット</Table.Th>
              <Table.Th style={{ textAlign: 'right' }}>累計割合</Table.Th>
              <Table.Th style={{ textAlign: 'right' }}>操作</Table.Th>
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {ordered.map((lap) => (
              <Table.Tr key={lap.index}>
                <Table.Td>
                  <Group gap="xs">
                    <span>{lap.index}</span>
                    {lap.index === fastest && (
                      <Badge color="green" size="sm">
                        最速
                      </Badge>
                    )}
                    {lap.index === slowest && (
                      <Badge color="red" size="sm">
                        最遅
                      </Badge>
                    )}
                  </Group>
                </Table.Td>
                <Table.Td style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>
                  {formatElapsed(lap.lapMs, settings.precision)}
                </Table.Td>
                <Table.Td style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>
                  {formatLapDiff(previousLapDiffMs(laps, lap.index), settings.precision)}
                </Table.Td>
                <Table.Td style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>
                  {formatLapDiff(averageLapDiffMs(lap.lapMs, average), settings.precision)}
                </Table.Td>
                <Table.Td style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>
                  {formatElapsed(lap.splitMs, settings.precision)}
                </Table.Td>
                <Table.Td style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>
                  {formatCumulativeLapPercent(cumulativeLapPercent(laps, lap.index))}
                </Table.Td>
                <Table.Td style={{ textAlign: 'right' }}>
                  <Button
                    variant="light"
                    color="red"
                    size="xs"
                    aria-label={`ラップ${lap.index}を削除`}
                    onClick={() => onRemoveLap(lap.index)}
                  >
                    削除
                  </Button>
                </Table.Td>
              </Table.Tr>
            ))}
          </Table.Tbody>
        </Table>
      </Stack>
    </Paper>
  );
}
