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

const ICON_SIZE = 28;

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
          backgroundColor: pressed ? `${accentColor}12` : Colors.surface,
          transform: [{scale: pressed ? 0.98 : 1}],
        },
        style,
      ]}>
      {({pressed}) => (
        <>
          <View
            style={[
              styles.iconBadge,
              {
                backgroundColor: pressed ? accentColor : `${accentColor}16`,
              },
            ]}>
            {Icon ? (
              <Icon
                width={ICON_SIZE}
                height={ICON_SIZE}
                color={pressed ? Colors.white : accentColor}
              />
            ) : (
              <Text
                style={[
                  styles.fallbackLetter,
                  {color: pressed ? Colors.white : accentColor},
                ]}>
                {title.charAt(0).toUpperCase()}
              </Text>
            )}
          </View>

          <Text numberOfLines={2} style={styles.title}>
            {title}
          </Text>
          {subtitle ? (
            <Text numberOfLines={2} style={styles.subtitle}>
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
    minHeight: 132,
    borderRadius: Radius.lg,
    borderWidth: 1.5,
    justifyContent: 'flex-start',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 10,
    marginBottom: 14,
    ...Shadows.card,
  },

  iconBadge: {
    width: 56,
    height: 56,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },

  fallbackLetter: {
    fontSize: 22,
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
    marginTop: 4,
    color: Colors.textSecondary,
    textAlign: 'center',
    fontSize: 11,
    fontWeight: '500',
    lineHeight: 15,
  },
});
