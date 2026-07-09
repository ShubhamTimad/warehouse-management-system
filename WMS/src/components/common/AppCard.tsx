import React from 'react';
import {
  View,
  StyleSheet,
  ViewStyle,
} from 'react-native';

import {
  Colors,
  Radius,
  Spacing,
  Shadows,
} from '../../constants';

interface Props {
  children: React.ReactNode;
  style?: ViewStyle;
}

const AppCard: React.FC<Props> = ({
  children,
  style,
}) => {
  return (
    <View style={[styles.card, style]}>
      {children}
    </View>
  );
};

export default AppCard;

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.white,
    borderRadius: Radius.lg,
    padding: Spacing.cardPadding,
    ...Shadows.card,
  },
});