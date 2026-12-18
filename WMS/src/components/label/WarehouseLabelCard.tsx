import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { LabelBarcodePreview } from './LabelBarcodePreview';
import { LabelQrPreview } from './LabelQrPreview';
import {
  formatLabelQuantity,
  isItemSerialManaged,
  resolveLabelBarcodeValue,
  resolveLabelUniqueCode,
  type LabelSizeKey,
} from '../../utils/label-print';

type WarehouseLabelCardProps = {
  materialCode: string;
  materialName: string;
  documentNo?: string | null;
  quantity: number | string;
  uom: string;
  serialNumber?: string | null;
  batchCode?: string | null;
  suNo?: string | null;
  qrPayload: string;
  barcodeValue?: string | null;
  labelNo?: string | null;
  codeFormat?: 'QR_CODE' | 'BARCODE' | 'RFID';
  isSerialManaged?: boolean;
  labelSize?: LabelSizeKey | string;
};

const SIZE_LAYOUT: Record<
  string,
  {
    qrSize: number;
    qrWrapperWidth: number;
    showDescription: boolean;
    showQuantity: boolean;
    qrOnly: boolean;
  }
> = {
  micro: {
    qrSize: 150,
    qrWrapperWidth: 170,
    showDescription: false,
    showQuantity: false,
    qrOnly: true,
  },
  small: {
    qrSize: 120,
    qrWrapperWidth: 144,
    showDescription: false,
    showQuantity: false,
    qrOnly: false,
  },
  medium: {
    qrSize: 135,
    qrWrapperWidth: 160,
    showDescription: true,
    showQuantity: true,
    qrOnly: false,
  },
  large: {
    qrSize: 145,
    qrWrapperWidth: 170,
    showDescription: true,
    showQuantity: true,
    qrOnly: false,
  },
};

export function WarehouseLabelCard({
  materialCode,
  materialName,
  documentNo: _documentNo,
  quantity,
  uom,
  serialNumber,
  batchCode,
  suNo: _suNo,
  qrPayload,
  barcodeValue,
  labelNo,
  codeFormat = 'QR_CODE',
  isSerialManaged: propIsSerial,
  labelSize = 'large',
}: WarehouseLabelCardProps) {
  const isBarcode = codeFormat === 'BARCODE';
  const isSerial =
    propIsSerial ??
    isItemSerialManaged({
      material_code: materialCode,
      serial_number: serialNumber,
      is_serial_managed: propIsSerial,
    });
  const uniqueCode = resolveLabelUniqueCode({
    material_code: materialCode,
    serial_number: serialNumber,
    batch_code: batchCode,
    is_serial_managed: isSerial,
  });
  // Standard materials use material code as the unique id — already shown in
  // the top MATERIAL CODE field on small/medium/large, so use description there.
  const isStandardMaterial = uniqueCode.label === 'MATERIAL CODE';
  const secondaryLabel = isStandardMaterial
    ? 'MATERIAL DESCRIPTION'
    : uniqueCode.label;
  const secondaryValue = isStandardMaterial
    ? String(materialName || '').trim() || '—'
    : uniqueCode.value;
  const effectiveBarcodeValue =
    resolveLabelBarcodeValue({
      material_code: materialCode,
      serial_number: serialNumber,
      is_serial_managed: isSerial,
    }) ||
    barcodeValue ||
    labelNo ||
    materialCode;

  const layout = SIZE_LAYOUT[labelSize] ?? SIZE_LAYOUT.large;
  const displayQuantity = isSerial ? 1 : quantity;
  const quantityFormatted = formatLabelQuantity(displayQuantity, uom);

  if (layout.qrOnly) {
    // Micro has no separate MATERIAL CODE field — unique code (material for
    // standard) is the only identifier under the QR/barcode.
    return (
      <View style={[styles.cardContainer, styles.microCard]}>
        {isBarcode ? (
          <View style={styles.microBarcodeWrap}>
            <LabelBarcodePreview
              value={effectiveBarcodeValue}
              labelNo={labelNo}
              width={240}
              height={68}
            />
          </View>
        ) : (
          <LabelQrPreview value={qrPayload} size={layout.qrSize} />
        )}
        <Text style={[styles.fieldLabel, { marginTop: 6 }]}>
          {uniqueCode.label}
        </Text>
        <Text style={styles.microValueText} numberOfLines={1}>
          {uniqueCode.value}
        </Text>
      </View>
    );
  }

  const hideBottomBorder = !layout.showQuantity || isBarcode;

  return (
    <View style={styles.cardContainer}>
      {isBarcode ? (
        <View style={styles.barcodeBanner}>
          <LabelBarcodePreview
            value={effectiveBarcodeValue}
            labelNo={labelNo}
            width={260}
            height={68}
          />
        </View>
      ) : null}
      <View
        style={[
          styles.topSection,
          hideBottomBorder && styles.topSectionNoBottom,
        ]}>
        {!isBarcode ? (
          <View style={[styles.qrWrapper, { width: layout.qrWrapperWidth }]}>
            <LabelQrPreview value={qrPayload} size={layout.qrSize} />
          </View>
        ) : null}

        <View style={styles.materialDetails}>
          <Text style={styles.fieldLabel}>MATERIAL CODE</Text>
          <Text style={styles.materialCodeText} numberOfLines={1}>
            {materialCode}
          </Text>

          {layout.showQuantity ? (
            <>
              <Text style={[styles.fieldLabel, { marginTop: 12 }]}>
                QUANTITY
              </Text>
              <Text style={styles.bottomValueText} numberOfLines={1}>
                {quantityFormatted}
              </Text>
            </>
          ) : (
            <>
              <Text style={[styles.fieldLabel, { marginTop: 12 }]}>
                {secondaryLabel}
              </Text>
              <Text style={styles.materialDescText} numberOfLines={2}>
                {secondaryValue}
              </Text>
            </>
          )}
        </View>
      </View>

      {layout.showQuantity ? (
        <View style={styles.bottomSection}>
          <View style={styles.bottomFullCol}>
            <Text style={styles.fieldLabel}>{secondaryLabel}</Text>
            <Text style={styles.bottomValueText} numberOfLines={2}>
              {secondaryValue}
            </Text>
          </View>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  cardContainer: {
    backgroundColor: '#FFFFFF',
    borderWidth: 2,
    borderColor: '#111827',
    borderRadius: 16,
    overflow: 'hidden',
  },
  microCard: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    paddingHorizontal: 14,
    alignSelf: 'center',
    minWidth: 260,
  },
  microBarcodeWrap: {
    width: 244,
    alignItems: 'center',
  },
  microValueText: {
    marginTop: 2,
    fontSize: 12.5,
    fontWeight: '700',
    color: '#111827',
  },
  barcodeBanner: {
    width: '100%',
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 2,
    borderBottomColor: '#111827',
  },
  topSection: {
    flexDirection: 'row',
    borderBottomWidth: 2,
    borderBottomColor: '#111827',
  },
  topSectionNoBottom: {
    borderBottomWidth: 0,
  },
  qrWrapper: {
    width: 130,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 10,
    borderRightWidth: 2,
    borderRightColor: '#111827',
  },
  materialDetails: {
    flex: 1,
    padding: 12,
    justifyContent: 'center',
    backgroundColor: '#F8FAFC',
  },
  fieldLabel: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#4B5563',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
  },
  materialCodeText: {
    marginTop: 2,
    fontSize: 15,
    fontWeight: '700',
    color: '#111827',
  },
  materialDescText: {
    marginTop: 2,
    fontSize: 13.5,
    fontWeight: '700',
    color: '#111827',
    lineHeight: 18,
  },
  bottomSection: {
    flexDirection: 'row',
  },
  bottomFullCol: {
    flex: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  bottomLeftCol: {
    flex: 1,
    padding: 12,
    borderRightWidth: 2,
    borderRightColor: '#111827',
  },
  bottomRightCol: {
    flex: 1,
    padding: 12,
  },
  bottomValueText: {
    marginTop: 2,
    fontSize: 15,
    fontWeight: '700',
    color: '#111827',
  },
});
