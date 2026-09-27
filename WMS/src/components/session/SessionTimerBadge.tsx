import React, {useEffect, useState} from 'react';
import {StyleSheet, Text, TouchableOpacity} from 'react-native';

import {
  getIdleRemainingMs,
  markSessionActivity,
} from '../../session/sessionManager';

function formatCountdown(ms: number) {
  const totalSeconds = Math.ceil(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

type SessionTimerBadgeProps = {
  variant?: 'light' | 'onDark';
};

export function SessionTimerBadge({variant = 'light'}: SessionTimerBadgeProps) {
  const [remainingMs, setRemainingMs] = useState(getIdleRemainingMs);

  useEffect(() => {
    const id = setInterval(() => {
      setRemainingMs(getIdleRemainingMs());
    }, 1000);
    return () => clearInterval(id);
  }, []);

  const warning = remainingMs <= 60 * 1000;
  const onDark = variant === 'onDark';

  return (
    <TouchableOpacity
      style={[
        styles.badge,
        onDark && styles.badgeOnDark,
        warning && (onDark ? styles.badgeOnDarkWarning : styles.badgeWarning),
      ]}
      activeOpacity={0.85}
      onPress={markSessionActivity}
      accessibilityRole="button"
      accessibilityLabel="Session idle timer. Tap to extend.">
      <Text
        style={[
          styles.label,
          onDark && styles.labelOnDark,
          warning && (onDark ? styles.labelOnDarkWarning : styles.labelWarning),
        ]}>
        {formatCountdown(remainingMs)}
      </Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  badge: {
    alignSelf: 'center',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor: '#E3F2FD',
    borderWidth: 1,
    borderColor: '#BBDEFB',
  },
  badgeOnDark: {
    backgroundColor: 'rgba(255,255,255,0.16)',
    borderColor: 'rgba(255,255,255,0.28)',
  },
  badgeWarning: {
    backgroundColor: '#FEF3C7',
    borderColor: '#F59E0B',
  },
  badgeOnDarkWarning: {
    backgroundColor: 'rgba(245, 158, 11, 0.28)',
    borderColor: '#F59E0B',
  },
  label: {
    fontSize: 11,
    fontWeight: '700',
    color: '#1565C0',
    includeFontPadding: false,
  },
  labelOnDark: {
    color: '#E3F2FD',
  },
  labelWarning: {
    color: '#B45309',
  },
  labelOnDarkWarning: {
    color: '#FDE68A',
  },
});
