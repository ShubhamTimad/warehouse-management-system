import React, { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { SvgXml } from 'react-native-svg';

import LabelService from '../../api/labelService';
import { Colors } from '../../constants';

type LabelBarcodePreviewProps = {
  value?: string | null;
  labelNo?: string | null;
  width?: number;
  height?: number;
};

export function LabelBarcodePreview({
  value,
  labelNo,
  width = 220,
  height = 76,
}: LabelBarcodePreviewProps) {
  const [svgXml, setSvgXml] = useState<string>('');
  const [loading, setLoading] = useState(false);

  const normalizedLabelNo = String(labelNo || '').trim();
  const normalizedValue = String(value || '').trim();

  useEffect(() => {
    if (!normalizedLabelNo && !normalizedValue) {
      setSvgXml('');
      return;
    }

    let active = true;
    setLoading(true);

    const request = normalizedLabelNo
      ? LabelService.getLabelBarcodeSvg(normalizedLabelNo)
      : LabelService.getBarcodeSvg(normalizedValue);

    request
      .then(xml => {
        if (active) {
          setSvgXml(xml);
        }
      })
      .catch(error => {
        console.log('Barcode SVG load error:', error);
        if (active) {
          setSvgXml('');
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [normalizedLabelNo, normalizedValue]);

  if (!normalizedLabelNo && !normalizedValue) {
    return null;
  }

  return (
    <View style={[styles.container, { minHeight: height }]}>
      {loading && !svgXml ? (
        <ActivityIndicator size="small" color={Colors.primary} />
      ) : svgXml ? (
        <SvgXml xml={svgXml} width={width} height={height} />
      ) : (
        <Text style={styles.fallbackText} numberOfLines={1}>
          {normalizedLabelNo || normalizedValue}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
    paddingVertical: 6,
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E0E0E0',
    width: '100%',
  },
  fallbackText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#101018',
  },
});
