import React from 'react';
import {StyleSheet, View} from 'react-native';
import QRCode from 'react-native-qrcode-svg';

type LabelQrPreviewProps = {
  value: string;
  size?: number;
};

export function LabelQrPreview({value, size = 200}: LabelQrPreviewProps) {
  if (!value.trim()) {
    return null;
  }

  return (
    <View style={styles.container}>
      <QRCode value={value} size={size} backgroundColor="#FFFFFF" color="#101018" />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: 8,
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E0E0E0',
  },
});
