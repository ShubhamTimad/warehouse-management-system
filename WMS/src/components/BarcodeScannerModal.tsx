import React, {useCallback, useEffect, useRef, useState} from 'react';
import {
  ActivityIndicator,
  Modal,
  PermissionsAndroid,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import {Camera, CameraType} from 'react-native-camera-kit';

type BarcodeScannerModalProps = {
  visible: boolean;
  title: string;
  subtitle?: string;
  isContinuous?: boolean;
  continuousCooldownMs?: number;
  onClose: () => void;
  onScan: (value: string) => Promise<boolean | void> | void;
};

let cachedCameraPermission: boolean | null = null;

async function requestCameraPermission(): Promise<boolean> {
  if (Platform.OS !== 'android') {
    return true;
  }

  if (cachedCameraPermission === true) {
    return true;
  }

  try {
    const granted = await PermissionsAndroid.request(
      PermissionsAndroid.PERMISSIONS.CAMERA,
      {
        title: 'Camera Permission',
        message: 'WMS needs camera access to scan QR codes and barcodes.',
        buttonPositive: 'Allow',
        buttonNegative: 'Deny',
      },
    );

    const isGranted = granted === PermissionsAndroid.RESULTS.GRANTED;
    cachedCameraPermission = isGranted;
    return isGranted;
  } catch (e) {
    return false;
  }
}

export function BarcodeScannerModal({
  visible,
  title,
  subtitle,
  isContinuous = false,
  continuousCooldownMs = 1000,
  onClose,
  onScan,
}: BarcodeScannerModalProps) {
  const [ready, setReady] = useState(cachedCameraPermission === true);
  const [permissionDenied, setPermissionDenied] = useState(false);
  const [lastScannedFeedback, setLastScannedFeedback] = useState<string | null>(null);
  const scannedRef = useRef(false);

  useEffect(() => {
    if (!visible) {
      setReady(cachedCameraPermission === true);
      setPermissionDenied(false);
      setLastScannedFeedback(null);
      scannedRef.current = false;
      return;
    }

    scannedRef.current = false;
    let cancelled = false;

    if (cachedCameraPermission === true) {
      setReady(true);
      return;
    }

    const prepareCamera = async () => {
      const allowed = await requestCameraPermission();
      if (cancelled) {
        return;
      }

      if (!allowed) {
        setPermissionDenied(true);
        setReady(false);
        return;
      }

      setPermissionDenied(false);
      setReady(true);
    };

    prepareCamera();

    return () => {
      cancelled = true;
    };
  }, [visible]);

  const handleReadCode = useCallback(
    async (event: {nativeEvent: {codeStringValue?: string}}) => {
      if (scannedRef.current) {
        return;
      }

      const value = event.nativeEvent.codeStringValue?.trim();
      if (!value) {
        return;
      }

      scannedRef.current = true;

      if (isContinuous) {
        setLastScannedFeedback('Processing scan...');
        try {
          await onScan(value);
          setLastScannedFeedback('✓ Scanned! Ready for next unit');
        } catch (e) {
          setLastScannedFeedback(null);
        }

        setTimeout(() => {
          scannedRef.current = false;
          setLastScannedFeedback(null);
        }, continuousCooldownMs);
      } else {
        // Do not await — parent closes the modal immediately; waiting on API
        // kept the camera open during slow putaway bin validation.
        Promise.resolve(onScan(value)).finally(() => {
          setTimeout(() => {
            scannedRef.current = false;
          }, 900);
        });
      }
    },
    [onScan, isContinuous, continuousCooldownMs],
  );

  return (
    <Modal
      visible={visible}
      animationType="slide"
      onRequestClose={onClose}>
      <View style={styles.container}>
        <View style={styles.header}>
          <View style={{flex: 1}}>
            <Text style={styles.title}>{title}</Text>
            {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
          </View>
          <TouchableOpacity
            style={styles.closeButton}
            onPress={onClose}>
            <Text style={styles.closeButtonText}>{isContinuous ? 'Done' : 'Close'}</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.cameraContainer}>
          {permissionDenied ? (
            <View style={styles.centered}>
              <Text style={styles.message}>
                Camera permission is required to scan QR codes.
              </Text>
              <TouchableOpacity
                style={styles.retryButton}
                onPress={onClose}>
                <Text style={styles.retryButtonText}>Go Back</Text>
              </TouchableOpacity>
            </View>
          ) : ready ? (
            <>
              <Camera
                style={styles.camera}
                cameraType={CameraType.Back}
                scanBarcode
                showFrame
                laserColor="#10B981"
                frameColor="#FFFFFF"
                onReadCode={handleReadCode}
              />
              {lastScannedFeedback && (
                <View style={styles.feedbackBanner}>
                  <Text style={styles.feedbackBannerText}>
                    {lastScannedFeedback}
                  </Text>
                </View>
              )}
            </>
          ) : (
            <View style={styles.centered}>
              <ActivityIndicator size="large" color="#1976D2" />
              <Text style={styles.message}>Opening camera...</Text>
            </View>
          )}
        </View>

        <View style={styles.bottomBar}>
          <Text style={styles.hint}>
            {isContinuous
              ? 'Continuous Mode: Scan serial barcodes one by one without closing camera.'
              : 'Align the QR code or barcode within the frame.'}
          </Text>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
  },
  header: {
    paddingTop: Platform.OS === 'ios' ? 56 : 16,
    paddingHorizontal: 16,
    paddingBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#111',
  },
  title: {
    color: '#FFF',
    fontSize: 18,
    fontWeight: '700',
  },
  subtitle: {
    color: '#34D399',
    fontSize: 13,
    fontWeight: '700',
    marginTop: 2,
  },
  closeButton: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: '#1D4ED8',
  },
  closeButtonText: {
    color: '#FFF',
    fontSize: 14,
    fontWeight: '700',
  },
  cameraContainer: {
    flex: 1,
    backgroundColor: '#000',
    position: 'relative',
  },
  camera: {
    flex: 1,
  },
  feedbackBanner: {
    position: 'absolute',
    top: 20,
    alignSelf: 'center',
    backgroundColor: 'rgba(16, 185, 129, 0.95)',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    elevation: 4,
  },
  feedbackBannerText: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 14,
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  message: {
    marginTop: 12,
    color: '#DDD',
    fontSize: 15,
    textAlign: 'center',
  },
  bottomBar: {
    paddingHorizontal: 20,
    paddingVertical: 14,
    backgroundColor: '#111',
  },
  hint: {
    color: '#CCC',
    fontSize: 13,
    textAlign: 'center',
  },
  retryButton: {
    marginTop: 16,
    backgroundColor: '#1976D2',
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  retryButtonText: {
    color: '#FFF',
    fontSize: 15,
    fontWeight: '600',
  },
});
