import React, { useEffect, useRef, useState } from 'react';
import {
  Dimensions,
  LayoutChangeEvent,
  NativeScrollEvent,
  NativeSyntheticEvent,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';

import { Colors, Radius } from '../../constants';
import type { LabelSizeKey, PreviewLabelItem } from '../../utils/label-print';
import { WarehouseLabelCard } from './WarehouseLabelCard';

type LabelPreviewCarouselProps = {
  labels: PreviewLabelItem[];
  materialCode: string;
  materialName: string;
  documentNo?: string | null;
  uom: string;
  serialNumber?: string | null;
  batchCode?: string | null;
  suNo?: string | null;
  qrPayload?: string;
  codeFormat?: 'QR_CODE' | 'BARCODE' | 'RFID';
  isSerialManaged: boolean;
  labelSize: LabelSizeKey;
  metaText: string;
};

export function LabelPreviewCarousel({
  labels,
  materialCode,
  materialName,
  documentNo,
  uom,
  serialNumber,
  batchCode,
  suNo,
  qrPayload,
  codeFormat = 'QR_CODE',
  isSerialManaged,
  labelSize,
  metaText,
}: LabelPreviewCarouselProps) {
  const scrollRef = useRef<ScrollView>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [slideWidth, setSlideWidth] = useState(
    () => Math.max(240, Math.floor(Dimensions.get('window').width - 60)),
  );

  useEffect(() => {
    setActiveIndex(0);
    scrollRef.current?.scrollTo({ x: 0, animated: false });
  }, [labels.length, materialCode, documentNo]);

  const handleLayout = (event: LayoutChangeEvent) => {
    const width = Math.floor(event.nativeEvent.layout.width);
    if (width > 0 && width !== slideWidth) {
      setSlideWidth(width);
    }
  };

  const goToIndex = (nextIndex: number) => {
    const clamped = Math.max(0, Math.min(labels.length - 1, nextIndex));
    setActiveIndex(clamped);
    if (slideWidth > 0) {
      scrollRef.current?.scrollTo({ x: clamped * slideWidth, animated: true });
    }
  };

  const handleMomentumEnd = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (slideWidth <= 0) {
      return;
    }
    const index = Math.round(event.nativeEvent.contentOffset.x / slideWidth);
    setActiveIndex(Math.max(0, Math.min(labels.length - 1, index)));
  };

  const currentLabel = labels[activeIndex] ?? labels[0];

  return (
    <View style={styles.container} onLayout={handleLayout}>
      <ScrollView
        ref={scrollRef}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={handleMomentumEnd}
        scrollEventThrottle={16}>
        {labels.map((entry, index) => (
          <View
            key={entry.key}
            style={[styles.slide, slideWidth > 0 ? { width: slideWidth } : null]}>
            {Math.abs(index - activeIndex) <= 1 ? (
              <WarehouseLabelCard
                materialCode={materialCode}
                materialName={materialName}
                documentNo={documentNo}
                quantity={entry.quantity}
                uom={uom}
                serialNumber={entry.serialNumber ?? serialNumber}
                batchCode={batchCode}
                suNo={suNo}
                qrPayload={entry.qrPayload || qrPayload || ''}
                barcodeValue={entry.barcodeValue}
                labelNo={entry.labelNo}
                codeFormat={codeFormat}
                isSerialManaged={isSerialManaged}
                labelSize={labelSize}
              />
            ) : null}
          </View>
        ))}
      </ScrollView>

      {labels.length > 1 ? (
        <View style={styles.navRow}>
          <View style={styles.navGroup}>
            <TouchableOpacity
              style={[styles.navBtn, activeIndex === 0 && styles.navBtnDisabled]}
              disabled={activeIndex === 0}
              activeOpacity={0.75}
              onPress={() => goToIndex(0)}>
              <Text
                style={[
                  styles.navBtnText,
                  activeIndex === 0 && styles.navBtnTextDisabled,
                ]}>
                {'<<'}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.navBtn, activeIndex === 0 && styles.navBtnDisabled]}
              disabled={activeIndex === 0}
              activeOpacity={0.75}
              onPress={() => goToIndex(activeIndex - 1)}>
              <Text
                style={[
                  styles.navBtnText,
                  activeIndex === 0 && styles.navBtnTextDisabled,
                ]}>
                {'<'}
              </Text>
            </TouchableOpacity>
          </View>

          <Text style={styles.navCounter} numberOfLines={1}>
            {currentLabel?.labelRef || `${activeIndex + 1} of ${labels.length}`}
          </Text>

          <View style={styles.navGroup}>
            <TouchableOpacity
              style={[
                styles.navBtn,
                activeIndex === labels.length - 1 && styles.navBtnDisabled,
              ]}
              disabled={activeIndex === labels.length - 1}
              activeOpacity={0.75}
              onPress={() => goToIndex(activeIndex + 1)}>
              <Text
                style={[
                  styles.navBtnText,
                  activeIndex === labels.length - 1 && styles.navBtnTextDisabled,
                ]}>
                {'>'}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.navBtn,
                activeIndex === labels.length - 1 && styles.navBtnDisabled,
              ]}
              disabled={activeIndex === labels.length - 1}
              activeOpacity={0.75}
              onPress={() => goToIndex(labels.length - 1)}>
              <Text
                style={[
                  styles.navBtnText,
                  activeIndex === labels.length - 1 && styles.navBtnTextDisabled,
                ]}>
                {'>>'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      ) : null}

      <Text style={styles.previewMeta}>{metaText}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
  },
  slide: {
    justifyContent: 'center',
  },
  navRow: {
    marginTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  navGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  navBtn: {
    minWidth: 36,
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: Radius.sm,
    borderWidth: 1,
    borderColor: Colors.primary,
    backgroundColor: '#EFF6FF',
  },
  navBtnDisabled: {
    borderColor: Colors.border,
    backgroundColor: '#F3F4F6',
  },
  navBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.primary,
  },
  navBtnTextDisabled: {
    color: Colors.textSecondary,
  },
  navCounter: {
    flex: 1,
    textAlign: 'center',
    fontSize: 13,
    fontWeight: '600',
    color: Colors.text,
  },
  previewMeta: {
    marginTop: 10,
    fontSize: 12,
    fontWeight: '500',
    color: Colors.textSecondary,
    letterSpacing: 0,
  },
});
