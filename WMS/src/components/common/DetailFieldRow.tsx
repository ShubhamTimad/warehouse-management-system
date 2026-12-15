import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

type DetailFieldRowProps = {
  label: string;
  children: React.ReactNode;
  compact?: boolean;
  required?: boolean;
};

export function DetailValue({
  children,
  compact = false,
}: {
  children: React.ReactNode;
  compact?: boolean;
}) {
  return (
    <Text style={[styles.detailValue, compact && styles.detailValueCompact]}>
      {children}
    </Text>
  );
}

export function DetailFieldRow({
  label,
  children,
  compact = false,
  required = false,
}: DetailFieldRowProps) {
  return (
    <View style={[styles.detailRow, compact && styles.detailRowCompact]}>
      <Text style={[styles.detailLabel, compact && styles.detailLabelCompact]}>
        {label}
        {required ? <Text style={styles.requiredAsterisk}> *</Text> : null}
      </Text>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  detailRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    paddingVertical: 6,
  },
  detailLabel: {
    width: 132,
    marginTop: 12,
    fontSize: 13,
    lineHeight: 18,
    color: '#6B7280',
    flexShrink: 0,
  },
  requiredAsterisk: {
    color: '#DC2626',
    fontWeight: '700',
  },
  detailValue: {
    flex: 1,
    minWidth: 0,
    marginTop: 12,
    fontSize: 14,
    lineHeight: 18,
    fontWeight: '600',
    color: '#1A1A1A',
  },
  detailRowCompact: {
    alignItems: 'center',
    gap: 10,
    paddingVertical: 7,
  },
  detailLabelCompact: {
    marginTop: 0,
  },
  detailValueCompact: {
    marginTop: 0,
  },
});
