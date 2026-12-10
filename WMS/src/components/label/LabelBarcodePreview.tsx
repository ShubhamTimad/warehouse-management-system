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
  width = 230,
  height = 56,
}: LabelBarcodePreviewProps) {
  const normalizedValue = String(value || labelNo || '').trim();
  const [svgXml, setSvgXml] = useState<string>(
    () => (normalizedValue ? LabelService.getCachedBarcodeSvg(normalizedValue) || '' : ''),
  );
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!normalizedValue) {
      setSvgXml('');
      return;
    }

    const cached = LabelService.getCachedBarcodeSvg(normalizedValue);
    if (cached) {
      setSvgXml(cached);
      setLoading(false);
      return;
    }

    let active = true;
    setLoading(true);

    LabelService.getBarcodeSvg(normalizedValue)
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
  }, [normalizedValue]);

  if (!normalizedValue) {
    return null;
  }

  return (
    <View style={[styles.container, { height }]}>
      {loading && !svgXml ? (
        <ActivityIndicator size="small" color={Colors.primary} />
      ) : svgXml ? (
        <SvgXml
          xml={svgXml}
          width={width}
          height={height}
          preserveAspectRatio="xMidYMid meet"
        />
      ) : (
        <Text style={styles.fallbackText} numberOfLines={1}>
          {normalizedValue}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
    backgroundColor: '#FFFFFF',
  },
  fallbackText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#101018',
  },
});
