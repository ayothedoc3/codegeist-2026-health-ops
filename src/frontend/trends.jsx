import React from 'react';
import { BarChart, DynamicTable, Heading, Stack, StackBarChart, Text } from '@forge/react';

export function Trends({ trends, patterns }) {
  const series = trends?.series || [];
  const weeks = trends?.weeks || [];
  const categories = trends?.categories || [];
  const priorities = patterns?.byPriority || [];
  if (!series.length && !priorities.length) return null;

  return (
    <Stack space="space.200" alignInline="start">
      <Heading size="medium">Trend</Heading>
      <Text>Incidents per week in this window, split by category, and the priority mix.</Text>
      {series.length > 0 && (
        <StackBarChart
          title="Incidents per week"
          subtitle="By category"
          data={series}
          xAccessor="week"
          yAccessor="count"
          colorAccessor="category"
          height={280}
          hideMenu
        />
      )}
      {weeks.length > 0 && categories.length > 0 && (
        <DynamicTable
          head={{
            cells: [
              { key: 'week', content: 'Week' },
              ...categories.map((category) => ({ key: category, content: category })),
            ],
          }}
          rows={weeks.map((row) => ({
            key: row.week,
            cells: [
              { key: 'week', content: <Text>{row.week}</Text> },
              ...categories.map((category) => ({
                key: category,
                content: <Text>{row[category] || 0}</Text>,
              })),
            ],
          }))}
        />
      )}
      {priorities.length > 0 && (
        <BarChart
          title="Priority"
          subtitle="Incidents in this window"
          data={priorities.map((item) => ({ priority: item.name, count: item.count }))}
          xAccessor="priority"
          yAccessor="count"
          height={220}
          hideMenu
        />
      )}
    </Stack>
  );
}
