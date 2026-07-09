import React from 'react';
import {
  Text,
  View,
  StyleSheet,
} from 'react-native';

import {
  Colors,
  Radius,
  Typography,
} from '../../constants';

type Status =
  | 'Pending'
  | 'Completed'
  | 'In Progress'
  | 'Failed';

interface Props {
  status: Status;
}

const getColor = (status: Status) => {
  switch (status) {
    case 'Completed':
      return Colors.success;

    case 'Pending':
      return Colors.warning;

    case 'Failed':
      return Colors.danger;

    default:
      return Colors.info;
  }
};

const StatusChip: React.FC<Props> = ({status}) => {
  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: getColor(status),
        },
      ]}>
      <Text style={styles.text}>{status}</Text>
    </View>
  );
};

export default StatusChip;

const styles = StyleSheet.create({
  container: {
    alignSelf: 'flex-start',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: Radius.round,
  },

  text: {
    color: Colors.white,
    ...Typography.caption,
  },
});