import React from 'react';
import { Document, Page, View, Text, StyleSheet, Svg, Rect } from '@react-pdf/renderer';
import type { Task, Project } from '@shared/schema';

const TIMELINE_WIDTH = 420;

const styles = StyleSheet.create({
  page: {
    paddingTop: 36,
    paddingBottom: 36,
    paddingHorizontal: 32,
    backgroundColor: '#ffffff',
    fontFamily: 'Helvetica',
    color: '#1f2937',
  },
  header: {
    marginBottom: 18,
  },
  title: {
    fontSize: 20,
    fontWeight: 'bold',
  },
  subtitle: {
    fontSize: 10,
    color: '#6b7280',
  },
  table: {
    borderWidth: 1,
    borderColor: '#e5e7eb',
    borderRadius: 4,
    overflow: 'hidden',
  },
  headerRow: {
    display: 'flex',
    flexDirection: 'row',
    backgroundColor: '#e0f2fe',
    paddingVertical: 6,
    paddingHorizontal: 8,
  },
  headerCell: {
    fontSize: 9,
    fontWeight: 600,
    color: '#1f2937',
  },
  row: {
    display: 'flex',
    flexDirection: 'row',
    paddingVertical: 6,
    paddingHorizontal: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  cell: {
    fontSize: 9,
    color: '#1f2937',
  },
  chartCell: {
    flex: 2.2,
    paddingLeft: 6,
  },
  footer: {
    marginTop: 10,
    fontSize: 8,
    color: '#9ca3af',
    textAlign: 'right',
  },
});

const statusColor = (status?: string) => {
  switch (status) {
    case 'complete':
      return '#10b981';
    case 'active':
      return '#3b82f6';
    case 'at-risk':
      return '#f97316';
    case 'overdue':
      return '#ef4444';
    default:
      return '#94a3b8';
  }
};

interface GanttDocumentProps {
  project: Project;
  tasks: Task[];
}

export const GanttDocument: React.FC<GanttDocumentProps> = ({ project, tasks }) => {
  const sortedTasks = [...tasks].sort((a, b) => {
    const aDate = new Date(a.startDate || project.startDate || Date.now()).getTime();
    const bDate = new Date(b.startDate || project.startDate || Date.now()).getTime();
    return aDate - bDate;
  });

  const projectStart = sortedTasks.length
    ? Math.min(...sortedTasks.map((task) => new Date(task.startDate || project.startDate || Date.now()).getTime()))
    : new Date(project.startDate || Date.now()).getTime();
  const projectEnd = sortedTasks.length
    ? Math.max(...sortedTasks.map((task) => new Date(task.endDate || task.startDate || project.endDate || Date.now()).getTime()))
    : new Date(project.endDate || Date.now()).getTime();
  const totalDuration = Math.max(1, projectEnd - projectStart);

  return (
    <Document>
      <Page size="A4" style={styles.page}>
        <View style={styles.header}>
          <Text style={styles.title}>Schedule Gantt — {project.name}</Text>
          <Text style={styles.subtitle}>
            Timeline {new Date(project.startDate).toLocaleDateString('en-US')} – {new Date(project.endDate).toLocaleDateString('en-US')}
          </Text>
        </View>

        <View style={styles.table}>
          <View style={styles.headerRow}>
            <View style={{ flex: 1.3 }}>
              <Text style={styles.headerCell}>Task</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.headerCell}>Dates</Text>
            </View>
            <View style={{ flex: 0.6 }}>
              <Text style={styles.headerCell}>Progress</Text>
            </View>
            <View style={styles.chartCell}>
              <Text style={[styles.headerCell, { textAlign: 'center' }]}>Timeline</Text>
            </View>
          </View>

          {sortedTasks.map((task, index) => {
            const start = new Date(task.startDate || project.startDate || Date.now()).getTime();
            const end = new Date(task.endDate || task.startDate || project.endDate || Date.now()).getTime();
            const clampedStart = Math.max(projectStart, start);
            const clampedEnd = Math.max(clampedStart + 86_400_000, Math.min(projectEnd, end));
            const offsetRatio = (clampedStart - projectStart) / totalDuration;
            const widthRatio = (clampedEnd - clampedStart) / totalDuration;
            const label = `${new Date(start).toLocaleDateString('en-US')} – ${new Date(end).toLocaleDateString('en-US')}`;

            return (
              <View key={task.id ?? index} style={styles.row}>
                <View style={{ flex: 1.3 }}>
                  <Text style={styles.cell}>{task.name}</Text>
                  {task.phase ? <Text style={[styles.cell, { color: '#6b7280', marginTop: 2 }]}>{task.phase}</Text> : null}
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.cell}>{label}</Text>
                </View>
                <View style={{ flex: 0.6 }}>
                  <Text style={styles.cell}>{(task.progressPercent ?? 0).toFixed(0)}%</Text>
                </View>
                <View style={styles.chartCell}>
                  <Svg width={TIMELINE_WIDTH} height={20}>
                    <Rect x={0} y={8} width={TIMELINE_WIDTH} height={4} fill="#e5e7eb" />
                    <Rect
                      x={offsetRatio * TIMELINE_WIDTH}
                      y={4}
                      width={Math.max(4, widthRatio * TIMELINE_WIDTH)}
                      height={12}
                      fill={statusColor(task.status)}
                      rx={3}
                      ry={3}
                    />
                  </Svg>
                </View>
              </View>
            );
          })}
        </View>

        <Text style={styles.footer}>Generated by Nivel · Gantt snapshot</Text>
      </Page>
    </Document>
  );
};

