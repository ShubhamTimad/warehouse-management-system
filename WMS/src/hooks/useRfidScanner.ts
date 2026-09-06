import { useCallback, useEffect, useRef } from 'react';
import { NativeEventEmitter, NativeModules } from 'react-native';

type RfidScannerModule = {
    startScan: () => void;
    closeReader?: () => void;
};

type ScanKeyModuleType = {
    startListening: () => void;
    stopListening: () => void;
};

const { UHFModule, ScanKeyModule } = NativeModules as {
    UHFModule?: RfidScannerModule;
    ScanKeyModule?: ScanKeyModuleType;
};

const uhfEmitter = UHFModule
    ? new NativeEventEmitter(UHFModule as any)
    : null;

const scanKeyEmitter = ScanKeyModule
    ? new NativeEventEmitter(ScanKeyModule as any)
    : null;

type UseRfidScannerOptions = {
    enabled: boolean;
    active: boolean;
    onScan: (epc: string) => void;
};

export function useRfidScanner({
    enabled,
    active,
    onScan,
}: UseRfidScannerOptions) {
    const onScanRef = useRef(onScan);

    useEffect(() => {
        onScanRef.current = onScan;
    }, [onScan]);

    const startScan = useCallback(() => {
        if (!enabled || !active) {
            return;
        }

        if (!UHFModule) {
            console.warn('UHFModule is not available.');
            return;
        }

        try {
            UHFModule.startScan();
        } catch (error) {
            console.warn('Failed to start RFID scan:', error);
        }
    }, [enabled, active]);

    useEffect(() => {
        if (!enabled || !active) {
            return;
        }

        if (!UHFModule || !ScanKeyModule || !uhfEmitter || !scanKeyEmitter) {
            console.warn('RFID native modules are not available.');
            return;
        }

        const rfidSubscription = uhfEmitter.addListener(
            'RFID_SCANNED',
            (epc: string) => {
                if (!epc) {
                    return;
                }

                console.log('RFID EPC received:', epc);
                onScanRef.current(epc);
            },
        );

        const triggerSubscription = scanKeyEmitter.addListener(
            'SCAN_TRIGGER',
            () => {
                console.log('SEUIC hardware trigger pressed');
                startScan();
            },
        );

        try {
            ScanKeyModule.startListening();
        } catch (error) {
            console.warn('Failed to start SEUIC trigger listener:', error);
        }

        return () => {
            triggerSubscription.remove();
            rfidSubscription.remove();

            try {
                ScanKeyModule.stopListening();
            } catch (error) {
                console.warn('Failed to stop SEUIC trigger listener:', error);
            }

            try {
                UHFModule.closeReader?.();
            } catch (error) {
                console.warn('Failed to close RFID reader:', error);
            }
        };
    }, [enabled, active, startScan]);

    return {
        startScan,
    };
}