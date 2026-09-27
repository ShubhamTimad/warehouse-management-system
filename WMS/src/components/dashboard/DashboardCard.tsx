import React from 'react';
import {
  Pressable,
  Text,
  StyleSheet,
  View,
  ViewStyle,
} from 'react-native';

import {Colors, Radius, Shadows} from '../../constants';

type DashboardIconComponent = React.FC<{
  width?: number;
  height?: number;
  color?: string;
  fill?: string;
}>;

interface Props {
  title: string;
  subtitle?: string;
  onPress: () => void;
  icon?: DashboardIconComponent;
  accentColor?: string;
  style?: ViewStyle;
}

const ICON_SIZE = 22;

const DashboardCard: React.FC<Props> = ({
  title,
  subtitle,
  onPress,
  icon: Icon,
  accentColor = Colors.primary,
  style,
}) => {
  return (
    <Pressable
      onPress={onPress}
      style={({pressed}) => [
        styles.card,
        {
          borderColor: pressed ? accentColor : Colors.border,
          backgroundColor: pressed ? `${accentColor}0D` : Colors.surface,
          transform: [{scale: pressed ? 0.98 : 1}],
        },
        style,
      ]}>
      {({pressed}) => (
        <>
          <View
            style={[
              styles.iconBadge,
              {backgroundColor: `${accentColor}14`},
            ]}>
            {Icon ? (
              <Icon
                width={ICON_SIZE}
                height={ICON_SIZE}
                color={pressed ? accentColor : accentColor}
              />
            ) : (
              <Text style={[styles.fallbackLetter, {color: accentColor}]}>
                {title.charAt(0).toUpperCase()}
              </Text>
            )}
          </View>

          <Text numberOfLines={2} style={styles.title}>
            {title}
          </Text>
          {subtitle ? (
            <Text numberOfLines={1} style={styles.subtitle}>
              {subtitle}
            </Text>
          ) : null}
        </>
      )}
    </Pressable>
  );
};

export default DashboardCard;

const styles = StyleSheet.create({
  card: {
    width: '47%',
    minHeight: 96,
    borderRadius: Radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 10,
    marginBottom: 10,
    ...Shadows.card,
  },

  iconBadge: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },

  fallbackLetter: {
    fontSize: 20,
    fontWeight: '700',
  },

  title: {
    color: Colors.text,
    textAlign: 'center',
    fontSize: 14,
    fontWeight: '700',
    lineHeight: 20,
  },

  subtitle: {
    marginTop: 2,
    color: Colors.textSecondary,
    textAlign: 'center',
    fontSize: 11,
    fontWeight: '400',
    lineHeight: 15,
  },
});
