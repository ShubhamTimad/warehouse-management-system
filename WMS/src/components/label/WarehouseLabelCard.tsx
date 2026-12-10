import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { LabelBarcodePreview } from './LabelBarcodePreview';
import { LabelQrPreview } from './LabelQrPreview';
import {
  formatLabelQuantity,
  isItemSerialManaged,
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
    showDescription: boolean;
    showQuantity: boolean;
    qrOnly: boolean;
  }
> = {
  micro: {
    qrSize: 150,
    showDescription: false,
    showQuantity: false,
    qrOnly: true,
  },
  small: {
    qrSize: 100,
    showDescription: false,
    showQuantity: false,
    qrOnly: false,
  },
  medium: {
    qrSize: 105,
    showDescription: true,
    showQuantity: true,
    qrOnly: false,
  },
  large: {
    qrSize: 110,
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
  suNo,
  qrPayload,
  barcodeValue,
  labelNo,
  codeFormat = 'QR_CODE',
  isSerialManaged: propIsSerial,
  labelSize = 'large',
}: WarehouseLabelCardProps) {
  const isBarcode = codeFormat === 'BARCODE';
  const effectiveBarcodeValue = barcodeValue || labelNo || serialNumber || batchCode || materialCode;
  const isSerial =
    propIsSerial ??
    isItemSerialManaged({
      material_code: materialCode,
      serial_number: serialNumber,
      is_serial_managed: propIsSerial,
    });

  const layout = SIZE_LAYOUT[labelSize] ?? SIZE_LAYOUT.large;
  const displayQuantity = isSerial ? 1 : quantity;
  const quantityFormatted = formatLabelQuantity(displayQuantity, uom);
  const displaySerialOrBatch = isSerial
    ? serialNumber || 'SN-000237'
    : batchCode || suNo || '-';

  if (layout.qrOnly) {
    return (
      <View style={[styles.cardContainer, styles.microCard]}>
        {isBarcode ? (
          <LabelBarcodePreview
            value={effectiveBarcodeValue}
            labelNo={labelNo}
            width={210}
            height={72}
          />
        ) : (
          <LabelQrPreview value={qrPayload} size={layout.qrSize} />
        )}
        <Text style={[styles.fieldLabel, { marginTop: 8 }]}>
          {isSerial ? 'SERIAL NO.' : 'BATCH'}
        </Text>
        <Text style={styles.bottomValueText} numberOfLines={1}>
          {displaySerialOrBatch}
        </Text>
      </View>
    );
  }

  return (
    <View style={styles.cardContainer}>
      {isBarcode ? (
        <View style={{ marginBottom: 10 }}>
          <LabelBarcodePreview
            value={effectiveBarcodeValue}
            labelNo={labelNo}
            width={240}
            height={74}
          />
        </View>
      ) : null}
      <View style={styles.topSection}>
        {!isBarcode ? (
          <View style={styles.qrWrapper}>
            <LabelQrPreview value={qrPayload} size={layout.qrSize} />
          </View>
        ) : null}

        <View style={styles.materialDetails}>
          <Text style={styles.fieldLabel}>MATERIAL CODE</Text>
          <Text style={styles.materialCodeText} numberOfLines={1}>
            {materialCode}
          </Text>

          {layout.showDescription ? (
            <>
              <Text style={[styles.fieldLabel, { marginTop: 6 }]}>
                MATERIAL DESCRIPTION
              </Text>
              <Text style={styles.materialDescText} numberOfLines={2}>
                {materialName || '-'}
              </Text>
            </>
          ) : (
            <>
              <Text style={[styles.fieldLabel, { marginTop: 10 }]}>
                {isSerial ? 'SERIAL NO.' : 'BATCH'}
              </Text>
              <Text style={styles.materialDescText} numberOfLines={1}>
                {displaySerialOrBatch}
              </Text>
            </>
          )}
        </View>
      </View>

      {layout.showQuantity || layout.showDescription ? (
        <View style={styles.bottomSection}>
          <View style={styles.bottomLeftCol}>
            <Text style={styles.fieldLabel}>
              {isSerial ? 'SERIAL NO.' : 'BATCH'}
            </Text>
            <Text style={styles.bottomValueText} numberOfLines={1}>
              {displaySerialOrBatch}
            </Text>
          </View>

          {layout.showQuantity ? (
            <View style={styles.bottomRightCol}>
              <Text style={styles.fieldLabel}>QUANTITY</Text>
              <Text style={styles.bottomValueText} numberOfLines={1}>
                {quantityFormatted}
              </Text>
            </View>
          ) : null}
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
    paddingVertical: 18,
    paddingHorizontal: 16,
    alignSelf: 'center',
    minWidth: 200,
  },
  topSection: {
    flexDirection: 'row',
    borderBottomWidth: 2,
    borderBottomColor: '#111827',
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
    fontSize: 10,
    fontWeight: '700',
    color: '#111827',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  materialCodeText: {
    fontSize: 18,
    fontWeight: '700',
    color: '#111827',
  },
  materialDescText: {
    fontSize: 12,
    color: '#111827',
    lineHeight: 16,
  },
  bottomSection: {
    flexDirection: 'row',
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
    fontSize: 14,
    fontWeight: '700',
    color: '#111827',
  },
});
