import React from 'react';
import {
  View,
  ActivityIndicator,
  Text,
  StyleSheet,
} from 'react-native';

import {
  Colors,
  Typography,
} from '../../constants';

interface Props {
  visible: boolean;
  message?: string;
}

const LoadingOverlay: React.FC<Props> = ({
  visible,
  message = 'Loading...',
}) => {
  if (!visible) {
    return null;
  }

  return (
    <View style={styles.overlay}>
      <ActivityIndicator
        size="large"
        color={Colors.primary}
      />

      <Text style={styles.text}>
        {message}
      </Text>
    </View>
  );
};

export default LoadingOverlay;

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,

    backgroundColor: 'rgba(255,255,255,0.85)',
    justifyContent: 'center',
    alignItems: 'center',
    },

  text: {
    marginTop: 15,
    color: Colors.text,
    ...Typography.body,
  },
});