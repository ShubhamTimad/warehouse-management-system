import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
} from 'react-native';


import {
  Colors,
  Spacing,
  Typography,
} from '../../constants';

interface Props {
  title: string;
  onBack?: () => void;
}

const AppHeader: React.FC<Props> = ({
  title,
  onBack,
}) => {
  return (
    <View style={styles.container}>
      {onBack ? (
        <TouchableOpacity onPress={onBack}>
            <Text style={styles.backText}>←</Text>
        </TouchableOpacity>
      ) : (
        <View style={{width: 26}} />
      )}

      <Text style={styles.title}>{title}</Text>

      <View style={{width: 26}} />
    </View>
  );
};

export default AppHeader;

const styles = StyleSheet.create({
  container: {
    height: 60,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.screenPadding,
    backgroundColor: Colors.white,
  },

  title: {
    color: Colors.text,
    ...Typography.subHeading,
  },
  backText: {
    fontSize: 24,
    color: Colors.text,
    fontWeight: '600',
  },
});