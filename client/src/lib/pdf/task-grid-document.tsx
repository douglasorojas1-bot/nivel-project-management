import React from 'react';
import { Document, Page, View, Text, StyleSheet } from '@react-pdf/renderer';
import type { Task, Project } from '@shared/schema';
import { centsToMoney, parseMoneyToCents } from '@shared/money-utils';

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
    marginBottom: 16,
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
    backgroundColor: '#f1f5f9',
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
  statusPill: {
    fontSize: 8,
    color: '#ffffff',
    textTransform: 'uppercase',
    paddingHorizontal: 4,
    paddingVertical: 2,
    borderRadius: 3,
    alignSelf: 'flex-start',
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

const currency = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });

interface TaskGridDocumentProps {
  project: Project;
  tasks: Task[];
}

export const TaskGridDocument: React.FC<TaskGridDocumentProps> = ({ project, tasks }) => {
  const sortedTasks = [...tasks].sort((a, b) => new Date(a.startDate).getTime() - new Date(b.startDate).getTime());

  return (
    <Document>
      <Page size="A4" style={styles.page}>
        <View style={styles.header}>
          <Text style={styles.title}>Activity Grid — {project.name}</Text>
          <Text style={styles.subtitle}>Comprehensive activity list with schedule and budget details</Text>
        </View>

        <View style={styles.table}>
          <View style={styles.headerRow}>
            <View style={{ flex: 1.6 }}>
              <Text style={styles.headerCell}>Activity</Text>
            </View>
            <View style={{ flex: 0.8 }}>
              <Text style={styles.headerCell}>Status</Text>
            </View>
            <View style={{ flex: 0.7 }}>
              <Text style={styles.headerCell}>Progress</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.headerCell}>Schedule</Text>
            </View>
            <View style={{ flex: 0.9 }}>
              <Text style={styles.headerCell}>Budget</Text>
            </View>
          </View>

          {sortedTasks.map((task, index) => {
            const actualCost = centsToMoney(parseMoneyToCents(task.actualCost));
            const estimatedCost = centsToMoney(parseMoneyToCents(task.estimatedCost));
            const variance = actualCost - estimatedCost;
            return (
              <View key={task.id ?? index} style={styles.row} wrap={false}>
                <View style={{ flex: 1.6 }}>
                  <Text style={styles.cell}>{task.name}</Text>
                  {task.description ? (
                    <Text style={[styles.cell, { color: '#6b7280', marginTop: 2 }]}>{task.description}</Text>
                  ) : null}
                </View>
                <View style={{ flex: 0.8 }}>
                  <Text style={[styles.statusPill, { backgroundColor: statusColor(task.status) }]}>
                    {task.status?.replace('-', ' ') ?? 'scheduled'}
                  </Text>
                </View>
                <View style={{ flex: 0.7 }}>
                  <Text style={styles.cell}>{(task.progressPercent ?? 0).toFixed(0)}%</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.cell}>
                    {new Date(task.startDate || project.startDate || Date.now()).toLocaleDateString('en-US')} –{' '}
                    {new Date(task.endDate || task.startDate || project.endDate || Date.now()).toLocaleDateString('en-US')}
                  </Text>
                </View>
                <View style={{ flex: 0.9 }}>
                  <Text style={styles.cell}>{currency.format(actualCost)}</Text>
                  <Text
                    style={[styles.cell, { color: variance >= 0 ? '#ef4444' : '#10b981' }]}
                  >
                    Var {currency.format(variance)}
                  </Text>
                </View>
              </View>
            );
          })}
        </View>

        <Text style={styles.footer}>Generated by Nivel · Activity grid snapshot</Text>
      </Page>
    </Document>
  );
};

