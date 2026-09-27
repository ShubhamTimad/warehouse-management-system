import React, { useCallback, useEffect, useRef, useState } from 'react';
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
import { Camera, CameraType } from 'react-native-camera-kit';

type BarcodeScannerModalProps = {
  visible: boolean;
  title: string;
  subtitle?: string;
  /** Bottom hint under the camera. Defaults by scan mode. */
  hint?: string;
  isContinuous?: boolean;
  /** Re-arm delay after a continuous scan. Keep low for rapid material/serial picking. */
  continuousCooldownMs?: number;
  onClose: () => void;
  /** Return false to show a mismatch banner; true/void for success. */
  onScan: (value: string) => Promise<boolean | void> | boolean | void;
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
  } catch {
    return false;
  }
}

export function BarcodeScannerModal({
  visible,
  title,
  subtitle,
  hint,
  isContinuous = false,
  continuousCooldownMs = 250,
  onClose,
  onScan,
}: BarcodeScannerModalProps) {
  const [ready, setReady] = useState(cachedCameraPermission === true);
  const [permissionDenied, setPermissionDenied] = useState(false);
  const [lastScannedFeedback, setLastScannedFeedback] = useState<string | null>(
    null,
  );
  /** Bumps every open so Camera fully remounts — stale sessions stopped scanning. */
  const [cameraSession, setCameraSession] = useState(0);

  const scannedRef = useRef(false);
  const lastValueRef = useRef<string | null>(null);
  const visibleRef = useRef(visible);
  const rearmTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const onScanRef = useRef(onScan);
  onScanRef.current = onScan;
  visibleRef.current = visible;

  const clearRearmTimer = () => {
    if (rearmTimerRef.current) {
      clearTimeout(rearmTimerRef.current);
      rearmTimerRef.current = null;
    }
  };

  const resetScanLock = () => {
    scannedRef.current = false;
    lastValueRef.current = null;
  };

  useEffect(() => {
    if (!visible) {
      clearRearmTimer();
      resetScanLock();
      setLastScannedFeedback(null);
      setPermissionDenied(false);
      // Drop ready briefly so Camera unmounts while closed (see render).
      setReady(false);
      return;
    }

    clearRearmTimer();
    resetScanLock();
    setLastScannedFeedback(null);
    setCameraSession(prev => prev + 1);

    let cancelled = false;

    const prepareCamera = async () => {
      if (cachedCameraPermission === true) {
        if (!cancelled) {
          setReady(true);
        }
        return;
      }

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
      clearRearmTimer();
    };
  }, [visible]);

  const handleReadCode = useCallback(
    (event: { nativeEvent: { codeStringValue?: string } }) => {
      // Ignore ghost events while modal is closing / closed (kept Camera alive before).
      if (!visibleRef.current) {
        return;
      }

      if (scannedRef.current) {
        return;
      }

      const value = event.nativeEvent.codeStringValue?.trim();
      if (!value) {
        return;
      }

      // Same code only blocked until re-arm — different codes always accepted.
      if (lastValueRef.current === value) {
        return;
      }

      scannedRef.current = true;
      lastValueRef.current = value;

      if (isContinuous) {
        setLastScannedFeedback('…');
        Promise.resolve(onScanRef.current(value))
          .then(result => {
            if (!visibleRef.current) {
              return;
            }
            setLastScannedFeedback(
              result === false ? '✗ Not matched — try next' : '✓ OK — next',
            );
          })
          .catch(() => {
            if (visibleRef.current) {
              setLastScannedFeedback('✗ Scan error');
            }
          });

        clearRearmTimer();
        rearmTimerRef.current = setTimeout(() => {
          resetScanLock();
          if (visibleRef.current) {
            setLastScannedFeedback(null);
          }
        }, continuousCooldownMs);
      } else {
        // Bin / single: fire once, parent closes modal. Do not wait for API.
        Promise.resolve(onScanRef.current(value)).catch(() => undefined);
        // Lock until modal closes; next open starts a new cameraSession.
      }
    },
    [isContinuous, continuousCooldownMs],
  );

  // Native library defaults to 2000ms if unset / -1.
  const nativeScanThrottleMs = isContinuous ? Math.max(continuousCooldownMs, 100) : 100;
  const bottomHint =
    hint ||
    (isContinuous
      ? 'Continuous mode: scan serial or material barcodes quickly.'
      : 'Align the QR / barcode in view — closes after one scan.');

  return (
    <Modal
      visible={visible}
      animationType="none"
      onRequestClose={onClose}>
      <View style={styles.container}>
        <View style={styles.header}>
          <View style={{ flex: 1 }}>
            <Text style={styles.title}>{title}</Text>
            {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
          </View>
          <TouchableOpacity style={styles.closeButton} onPress={onClose}>
            <Text style={styles.closeButtonText}>
              {isContinuous ? 'Done' : 'Close'}
            </Text>
          </TouchableOpacity>
        </View>

        <View style={styles.cameraContainer}>
          {permissionDenied ? (
            <View style={styles.centered}>
              <Text style={styles.message}>
                Camera permission is required to scan QR codes.
              </Text>
              <TouchableOpacity style={styles.retryButton} onPress={onClose}>
                <Text style={styles.retryButtonText}>Go Back</Text>
              </TouchableOpacity>
            </View>
          ) : visible && ready ? (
            <>
              <Camera
                key={`cam-${cameraSession}`}
                style={styles.camera}
                cameraType={CameraType.Back}
                scanBarcode
                // showFrame=true requires QR fully inside the box — often blocks 2nd scan.
                showFrame={false}
                scanThrottleDelay={nativeScanThrottleMs}
                onReadCode={handleReadCode}
              />
              <View pointerEvents="none" style={styles.guideOverlay}>
                <View style={styles.guideFrame} />
              </View>
              {lastScannedFeedback ? (
                <View
                  style={[
                    styles.feedbackBanner,
                    lastScannedFeedback.startsWith('✗') &&
                    styles.feedbackBannerError,
                  ]}>
                  <Text style={styles.feedbackBannerText}>
                    {lastScannedFeedback}
                  </Text>
                </View>
              ) : null}
            </>
          ) : (
            <View style={styles.centered}>
              <ActivityIndicator size="large" color="#1976D2" />
              <Text style={styles.message}>Opening camera...</Text>
            </View>
          )}
        </View>

        <View style={styles.bottomBar}>
          <Text style={styles.hint}>{bottomHint}</Text>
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
  guideOverlay: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  guideFrame: {
    width: 280,
    height: 180,
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.85)',
    borderRadius: 12,
    backgroundColor: 'transparent',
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
  feedbackBannerError: {
    backgroundColor: 'rgba(220, 38, 38, 0.95)',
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
