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

export type BarcodeScanResult =
  | boolean
  | void
  | { ok: true }
  | { ok: false; title?: string; message?: string };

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
  /**
   * Return false / { ok: false } to keep the camera open and show an in-view
   * error banner. true / void / { ok: true } = accepted.
   */
  onScan: (
    value: string,
  ) => Promise<BarcodeScanResult> | BarcodeScanResult;
};

type ScanFeedback = {
  ok: boolean;
  value: string;
  title: string;
};

/** Single-scan: show success toast, then close the camera. */
const SINGLE_SUCCESS_HOLD_MS = 1500;
/** Continuous success toast — readable before the next code. */
const CONTINUOUS_SUCCESS_HOLD_MS = 1600;
/** Invalid toast hold before re-arming. */
const INVALID_HOLD_MS = 2000;
const DISPLAY_VALUE_MAX = 42;

function normalizeScanResult(
  result: BarcodeScanResult,
): { ok: boolean; title?: string; message?: string } {
  if (result === false) {
    return { ok: false };
  }
  if (result && typeof result === 'object') {
    if (result.ok) {
      return { ok: true };
    }
    return {
      ok: false,
      title: result.title,
      message: result.message,
    };
  }
  return { ok: true };
}

let cachedCameraPermission: boolean | null = null;

function truncateDisplayValue(value: string): string {
  if (value.length <= DISPLAY_VALUE_MAX) {
    return value;
  }
  return `${value.slice(0, DISPLAY_VALUE_MAX - 1)}…`;
}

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
  const [feedback, setFeedback] = useState<ScanFeedback | null>(null);
  /** Bumps every open so Camera fully remounts — stale sessions stopped scanning. */
  const [cameraSession, setCameraSession] = useState(0);

  const scannedRef = useRef(false);
  const lastValueRef = useRef<string | null>(null);
  const visibleRef = useRef(visible);
  const rearmTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const commitTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const onScanRef = useRef(onScan);
  const onCloseRef = useRef(onClose);
  const isContinuousRef = useRef(isContinuous);
  const continuousCooldownMsRef = useRef(continuousCooldownMs);
  onScanRef.current = onScan;
  onCloseRef.current = onClose;
  isContinuousRef.current = isContinuous;
  continuousCooldownMsRef.current = continuousCooldownMs;
  visibleRef.current = visible;

  const clearRearmTimer = () => {
    if (rearmTimerRef.current) {
      clearTimeout(rearmTimerRef.current);
      rearmTimerRef.current = null;
    }
  };

  const clearCommitTimer = () => {
    if (commitTimerRef.current) {
      clearTimeout(commitTimerRef.current);
      commitTimerRef.current = null;
    }
  };

  const clearAllTimers = () => {
    clearRearmTimer();
    clearCommitTimer();
  };

  const resetScanLock = () => {
    scannedRef.current = false;
    lastValueRef.current = null;
  };

  useEffect(() => {
    if (!visible) {
      clearAllTimers();
      resetScanLock();
      setFeedback(null);
      setPermissionDenied(false);
      // Drop ready so Camera unmounts while closed (releases native session).
      setReady(false);
      return;
    }

    clearAllTimers();
    resetScanLock();
    setFeedback(null);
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
      clearAllTimers();
    };
  }, [visible]);

  const handleReadCode = useCallback(
    (event: { nativeEvent: { codeStringValue?: string } }) => {
      if (!visibleRef.current || scannedRef.current) {
        return;
      }

      const value = event.nativeEvent.codeStringValue?.trim();
      if (!value) {
        return;
      }

      // Same code blocked until re-arm — different codes always accepted.
      if (lastValueRef.current === value) {
        return;
      }

      scannedRef.current = true;
      lastValueRef.current = value;

      const continuous = isContinuousRef.current;
      const cooldown = continuousCooldownMsRef.current;

      clearCommitTimer();
      clearRearmTimer();

      /**
       * @param keepLastValue When true (continuous success), keep blocking the
       * same barcode still in frame so it is not re-fired as "already scanned".
       * A different code always passes the lastValue check above.
       */
      const rearmAfter = (delayMs: number, keepLastValue = false) => {
        clearRearmTimer();
        rearmTimerRef.current = setTimeout(() => {
          scannedRef.current = false;
          if (!keepLastValue) {
            lastValueRef.current = null;
          }
          setFeedback(null);
        }, delayMs);
      };

      Promise.resolve(onScanRef.current(value))
        .then(raw => {
          if (!visibleRef.current) {
            return;
          }

          const { ok, title: errorTitle, message } = normalizeScanResult(raw);

          if (!ok) {
            setFeedback({
              ok: false,
              title: errorTitle?.trim() || 'Invalid code',
              // Prefer a short reason; fall back to the scanned value.
              value: message?.trim() || value,
            });
            rearmAfter(INVALID_HOLD_MS, false);
            return;
          }

          if (continuous) {
            setFeedback({
              ok: true,
              value,
              title: 'Scanned successfully',
            });
            rearmAfter(
              Math.max(cooldown, CONTINUOUS_SUCCESS_HOLD_MS),
              true,
            );
            return;
          }

          // Single scan: hold success toast, then close (parent should not close first).
          setFeedback({
            ok: true,
            value,
            title: 'Scanned successfully',
          });
          clearCommitTimer();
          commitTimerRef.current = setTimeout(() => {
            if (!visibleRef.current) {
              return;
            }
            // Parent may have switched into continuous (e.g. first serial) — stay open.
            if (isContinuousRef.current) {
              setFeedback(null);
              scannedRef.current = false;
              return;
            }
            onCloseRef.current();
          }, SINGLE_SUCCESS_HOLD_MS);
        })
        .catch(() => {
          if (!visibleRef.current) {
            return;
          }
          setFeedback({
            ok: false,
            value,
            title: 'Invalid code',
          });
          rearmAfter(INVALID_HOLD_MS, false);
        });
    },
    [],
  );

  // Native library defaults to 2000ms if unset / -1 — keep throttle tight.
  const nativeScanThrottleMs = isContinuous
    ? Math.max(continuousCooldownMs, 100)
    : 200;
  const bottomHint =
    hint ||
    (isContinuous
      ? 'Continuous mode: scan serial or material barcodes quickly.'
      : 'Align the QR / barcode in view — closes after one scan.');

  return (
    <Modal visible={visible} animationType="none" onRequestClose={onClose}>
      <View style={styles.container}>
        <View style={styles.header}>
          <View style={styles.headerText}>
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
                resizeMode="cover"
                scanBarcode
                // showFrame=true requires QR fully inside the box — often blocks 2nd scan.
                showFrame={false}
                scanThrottleDelay={nativeScanThrottleMs}
                onReadCode={handleReadCode}
              />
              <View pointerEvents="none" style={styles.guideOverlay}>
                <View
                  style={[
                    styles.guideFrame,
                    feedback?.ok === true && styles.guideFrameSuccess,
                    feedback?.ok === false && styles.guideFrameError,
                  ]}
                />
              </View>
              {feedback ? (
                <View
                  style={styles.toastWrap}
                  pointerEvents="none"
                  accessibilityLiveRegion="polite">
                  <View
                    style={[
                      styles.toastCard,
                      feedback.ok ? styles.toastCardOk : styles.toastCardErr,
                    ]}>
                    <View
                      style={[
                        styles.toastBadge,
                        feedback.ok ? styles.toastBadgeOk : styles.toastBadgeErr,
                      ]}>
                      <Text style={styles.toastBadgeText}>
                        {feedback.ok ? '✓' : '!'}
                      </Text>
                    </View>
                    <View style={styles.toastTextCol}>
                      <Text style={styles.toastTitle} numberOfLines={1}>
                        {feedback.title}
                      </Text>
                      <Text style={styles.toastValue} numberOfLines={2}>
                        {truncateDisplayValue(feedback.value)}
                      </Text>
                    </View>
                  </View>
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
  headerText: {
    flex: 1,
    paddingRight: 12,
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
    overflow: 'hidden',
  },
  camera: {
    ...StyleSheet.absoluteFillObject,
    width: '100%',
    height: '100%',
  },
  guideOverlay: {
    ...StyleSheet.absoluteFillObject,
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
  guideFrameSuccess: {
    borderColor: '#4ADE80',
  },
  guideFrameError: {
    borderColor: '#F87171',
  },
  toastWrap: {
    position: 'absolute',
    left: 20,
    right: 20,
    bottom: 28,
    alignItems: 'center',
  },
  toastCard: {
    maxWidth: 420,
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 14,
    borderRadius: 14,
    borderWidth: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.92)',
    shadowColor: '#000',
    shadowOpacity: 0.4,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 8,
  },
  toastCardOk: {
    borderColor: 'rgba(74, 222, 128, 0.55)',
  },
  toastCardErr: {
    borderColor: 'rgba(248, 113, 113, 0.55)',
  },
  toastBadge: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  toastBadgeOk: {
    backgroundColor: 'rgba(34, 197, 94, 0.22)',
  },
  toastBadgeErr: {
    backgroundColor: 'rgba(239, 68, 68, 0.22)',
  },
  toastBadgeText: {
    color: '#F8FAFC',
    fontSize: 16,
    fontWeight: '800',
  },
  toastTextCol: {
    flex: 1,
    minWidth: 0,
  },
  toastTitle: {
    color: '#F8FAFC',
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: 0.1,
  },
  toastValue: {
    marginTop: 3,
    color: 'rgba(226, 232, 240, 0.88)',
    fontSize: 12,
    fontWeight: '600',
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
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
