import React from 'react';
import {
  View,
  Text,
  StyleSheet,
} from 'react-native';


import {
  Colors,
  Typography,
} from '../../constants';

interface Props {
  title?: string;
  subtitle?: string;
}

const EmptyState: React.FC<Props> = ({
  title = 'No Data Found',
  subtitle = 'Nothing to display.',
}) => {
  return (
    <View style={styles.container}>
      <Text style={styles.icon}>📦</Text>

      <Text style={styles.title}>
        {title}
      </Text>

      <Text style={styles.subtitle}>
        {subtitle}
      </Text>
    </View>
  );
};

export default EmptyState;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },

  title: {
    marginTop: 20,
    color: Colors.text,
    ...Typography.heading,
  },

  subtitle: {
    marginTop: 8,
    color: Colors.textSecondary,
    textAlign: 'center',
    ...Typography.body,
  },
  icon: {
    fontSize: 60,
  },
});