import React from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { Colors, Radius } from '../../constants';

type DetailSheetProps = {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
};

export function DetailSheet({ children, style }: DetailSheetProps) {
  return <View style={[styles.sheet, style]}>{children}</View>;
}

const styles = StyleSheet.create({
  sheet: {
    backgroundColor: Colors.white,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingHorizontal: 12,
    paddingTop: 14,
    paddingBottom: 12,
  },
});
