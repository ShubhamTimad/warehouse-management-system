import React from 'react';
import {
  TouchableOpacity,
  Text,
  StyleSheet,
  View,
  ViewStyle,
} from 'react-native';

import {
  Colors,
  Shadows,
} from '../../constants';

interface Props {
  title: string;
  onPress: () => void;
  icon?: React.ReactNode;
  style?: ViewStyle;
}

const DashboardCard: React.FC<Props> = ({
  title,
  onPress,
  icon,
  style,
}) => {
  return (
    <TouchableOpacity
      activeOpacity={0.9}
      style={[styles.card, style]}
      onPress={onPress}>

      <View style={styles.iconPlaceholder}>
        {icon}
      </View>

      <Text
        numberOfLines={2}
        style={styles.title}>
        {title}
      </Text>

    </TouchableOpacity>
  );
};

export default DashboardCard;

const styles = StyleSheet.create({
  card: {
    width: '47%',
    height: 125,

    backgroundColor: Colors.primary,

    borderRadius: 16,

    justifyContent: 'space-between',
    alignItems: 'center',

    paddingVertical: 14,
    paddingHorizontal: 10,

    marginBottom: 16,

    ...Shadows.card,
  },

  iconPlaceholder: {
    width: 50,
    height: 50,

    borderRadius: 14,

    backgroundColor: 'rgba(255,255,255,0.18)',

    justifyContent: 'center',
    alignItems: 'center',
  },

  title: {
    color: Colors.white,
    textAlign: 'center',
    fontSize: 15,
    fontWeight: '600',
    lineHeight: 20,
  },
});