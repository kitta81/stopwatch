import { Badge, Group, Paper, Stack, Table, Text } from '@mantine/core';
import { fastestSlowest, formatElapsed, orderLaps } from '../domain/logic';
import type { Lap, StopwatchSettings } from '../domain/types';

interface LapListProps {
  laps: Lap[];
  settings: StopwatchSettings;
}

/** ラップ一覧。ラップタイムとスプリットを表示し、最速・最遅にバッジを付ける。 */
export function LapList({ laps, settings }: LapListProps) {
  if (laps.length === 0) {
    return (
      <Text c="dimmed" aria-label="ラップ一覧">
        ラップはまだありません。計測中に「ラップ」を押すと記録されます。
      </Text>
    );
  }
  const { fastest, slowest } = fastestSlowest(laps);
  const ordered = orderLaps(laps, settings.lapOrder);
  return (
    <Paper withBorder p="md" radius="md">
      <Stack gap="xs">
        <Text fw={500}>ラップ一覧（{laps.length}件）</Text>
        <Table aria-label="ラップ一覧">
          <Table.Thead>
            <Table.Tr>
              <Table.Th>ラップ</Table.Th>
              <Table.Th style={{ textAlign: 'right' }}>ラップタイム</Table.Th>
              <Table.Th style={{ textAlign: 'right' }}>スプリット</Table.Th>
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
                  {formatElapsed(lap.splitMs, settings.precision)}
                </Table.Td>
              </Table.Tr>
            ))}
          </Table.Tbody>
        </Table>
      </Stack>
    </Paper>
  );
}
