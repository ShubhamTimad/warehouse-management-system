import React from 'react';
import {StyleSheet, Text, View} from 'react-native';
import {LabelQrPreview} from './LabelQrPreview';
import {
  formatLabelQuantity,
  isItemSerialManaged,
} from '../utils/label-print';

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
  isSerialManaged?: boolean;
};

export function WarehouseLabelCard({
  materialCode,
  materialName,
  documentNo,
  quantity,
  uom,
  serialNumber,
  batchCode,
  suNo,
  qrPayload,
  isSerialManaged: propIsSerial,
}: WarehouseLabelCardProps) {
  const isSerial =
    propIsSerial ??
    isItemSerialManaged({
      material_code: materialCode,
      serial_number: serialNumber,
      is_serial_managed: propIsSerial,
    });

  const displayQuantity = isSerial ? 1 : quantity;
  const quantityFormatted = formatLabelQuantity(displayQuantity, uom);

  const displaySerialOrBatch = isSerial
    ? serialNumber || 'SN-000237'
    : batchCode || suNo || '-';

  return (
    <View style={styles.cardContainer}>
      {/* Top Section */}
      <View style={styles.topSection}>
        {/* QR Code */}
        <View style={styles.qrWrapper}>
          <LabelQrPreview value={qrPayload} size={110} />
        </View>

        {/* Material Details */}
        <View style={styles.materialDetails}>
          <Text style={styles.fieldLabel}>MATERIAL CODE</Text>
          <Text style={styles.materialCodeText} numberOfLines={1}>
            {materialCode}
          </Text>

          <Text style={[styles.fieldLabel, {marginTop: 6}]}>
            MATERIAL DESCRIPTION
          </Text>
          <Text style={styles.materialDescText} numberOfLines={2}>
            {materialName || '-'}
          </Text>
        </View>
      </View>

      {/* Bottom Section */}
      <View style={styles.bottomSection}>
        {/* Serial No. or Batch */}
        <View style={styles.bottomLeftCol}>
          <Text style={styles.fieldLabel}>
            {isSerial ? 'SERIAL NO.' : 'BATCH'}
          </Text>
          <Text style={styles.bottomValueText} numberOfLines={1}>
            {displaySerialOrBatch}
          </Text>
        </View>

        {/* Quantity */}
        <View style={styles.bottomRightCol}>
          <Text style={styles.fieldLabel}>QUANTITY</Text>
          <Text style={styles.bottomValueText} numberOfLines={1}>
            {quantityFormatted}
          </Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  cardContainer: {
    backgroundColor: '#FFFFFF',
    borderWidth: 2,
    borderColor: '#000000',
    borderRadius: 16,
    overflow: 'hidden',
    alignSelf: 'stretch',
    shadowColor: '#000',
    shadowOffset: {width: 0, height: 2},
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 3,
    marginBottom: 8,
  },
  topSection: {
    flexDirection: 'row',
    borderBottomWidth: 2,
    borderBottomColor: '#000000',
  },
  qrWrapper: {
    padding: 10,
    borderRightWidth: 2,
    borderRightColor: '#000000',
    alignItems: 'center',
    justifyContent: 'center',
  },
  materialDetails: {
    flex: 1,
    padding: 10,
    justifyContent: 'center',
  },
  fieldLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: '#000000',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    marginBottom: 2,
  },
  materialCodeText: {
    fontSize: 18,
    fontWeight: '800',
    color: '#000000',
    lineHeight: 22,
  },
  materialDescText: {
    fontSize: 13,
    fontWeight: '400',
    color: '#111827',
    lineHeight: 17,
  },
  bottomSection: {
    flexDirection: 'row',
  },
  bottomLeftCol: {
    flex: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRightWidth: 2,
    borderRightColor: '#000000',
  },
  bottomRightCol: {
    flex: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  bottomValueText: {
    fontSize: 16,
    fontWeight: '800',
    color: '#000000',
    fontFamily: 'monospace',
    marginTop: 2,
  },
});
