package com.wms;

import android.util.Log;

import com.facebook.react.bridge.Arguments;
import com.facebook.react.bridge.ReactApplicationContext;
import com.facebook.react.bridge.ReactContextBaseJavaModule;
import com.facebook.react.bridge.ReactMethod;
import com.facebook.react.bridge.WritableArray;
import com.facebook.react.modules.core.DeviceEventManagerModule;

import com.seuic.uhf.EPC;
import com.seuic.uhf.UHFService;

import java.util.HashSet;
import java.util.List;
import java.util.Set;

public class UHFModule extends ReactContextBaseJavaModule {

    private static final String TAG = "RFID_SDK";

    private static final int SINGLE_SCAN_POWER = 10;
    private static final int BULK_SCAN_POWER = 30;

    private UHFService uhfService;

    private volatile boolean isScanning = false;
    private volatile boolean isBulkScanning = false;
    private Thread bulkScanThread;
    private final Set<String> scannedTags = new HashSet<>();

    public UHFModule(ReactApplicationContext reactContext) {
        super(reactContext);

        try {
            uhfService = UHFService.getInstance();
            Log.d(TAG, "UHF Service initialized");

            if (uhfService != null) {
                Log.d(TAG, "Opening RFID Reader");
                uhfService.open();
            }
        } catch (Exception e) {
            Log.e(TAG, "Failed to initialize UHF Service", e);
        }
    }

    @Override
    public String getName() {
        return "UHFModule";
    }

    // -------------------------------------------------------
    // SINGLE SCAN (OPTIMIZED)
    // -------------------------------------------------------

    @ReactMethod
    public void startScan() {

        if (uhfService == null) {
            Log.e(TAG, "UHF Service is null");
            return;
        }

        if (isScanning) {
            Log.d(TAG, "Scan already running");
            return;
        }

        isScanning = true;

        try {
            if (!uhfService.isOpen()) {
                Log.d(TAG, "Opening RFID Reader");
                uhfService.open();
            }
        } catch (Exception e) {
            Log.e(TAG, "Failed to open reader", e);
        }

        try {

            long scanStartTime = System.currentTimeMillis();

            Log.d(TAG, "Starting Inventory");

            uhfService.setPower(SINGLE_SCAN_POWER);

            Log.d(TAG, "Single Scan Power : " + uhfService.getPower());

            long inventoryStart = System.currentTimeMillis();
            uhfService.inventoryStart();
            Log.d(
                TAG,
                "Inventory Start Time = " +
                (System.currentTimeMillis() - inventoryStart) +
                " ms"
            );

            new Thread(() -> {

                try {

                    long timeout = System.currentTimeMillis() + 5000;

                    while (System.currentTimeMillis() < timeout) {

                        try {

                            List<EPC> tags = uhfService.getTagIDs();

                            if (tags != null && !tags.isEmpty()) {

                                EPC tag = tags.get(0);

                                if (tag != null) {

                                    String rawEpc = tag.getId();

                                    Log.d(TAG, "Raw EPC : " + rawEpc);

                                    String epc = hexToAscii(rawEpc);

                                    Log.d(TAG, "Decoded EPC : " + epc);

                                    Log.d(
                                        TAG,
                                        "Total Scan Time = " +
                                        (System.currentTimeMillis() - scanStartTime) +
                                        " ms"
                                    );

                                    sendEvent(epc);

                                    break;
                                }
                            }

                            Thread.sleep(100);

                        } catch (Exception e) {
                            Log.e(TAG, "Inventory Error", e);
                            break;
                        }
                    }

                    try {
                        long stopStart = System.currentTimeMillis();

                        uhfService.inventoryStop();

                        Log.d(
                            TAG,
                            "Inventory Stop Time = " +
                            (System.currentTimeMillis() - stopStart) +
                            " ms"
                        );
                    } catch (Exception e) {
                        Log.e(TAG, "Error stopping inventory", e);
                    }

                    try {
                        uhfService.close();
                        Log.d(TAG, "Reader Closed");
                    } catch (Exception e) {
                        Log.e(TAG, "Error closing reader", e);
                    }

                } finally {
                    isScanning = false;
                }

            }).start();

        } catch (Exception e) {
            isScanning = false;
            Log.e(TAG, "Failed to start scan", e);
        }
    }

    @ReactMethod
    public void closeReader() {

        if (uhfService == null) {
            return;
        }

        try {
            uhfService.close();
            Log.d(TAG, "Reader Closed");
        } catch (Exception e) {
            Log.e(TAG, "Error closing reader", e);
        }
    }

    // -------------------------------------------------------
    // BULK SCAN
    // -------------------------------------------------------
    @ReactMethod
    public void startBulkScan() {

        if (uhfService == null) {
            Log.e(TAG, "UHF Service is null");
            return;
        }

        if (isBulkScanning) {
            Log.d(TAG, "Bulk scan already running");
            return;
        }

        try {

            scannedTags.clear();
            isBulkScanning = true;

            if (!uhfService.isOpen()) {
                Log.d(TAG, "Opening RFID Reader");
                uhfService.open();
            }
            uhfService.setPower(BULK_SCAN_POWER);

            Log.d(TAG, "Bulk Scan Power : " + uhfService.getPower());

            Log.d(TAG, "Starting Bulk Inventory");
            uhfService.inventoryStart();

            bulkScanThread = new Thread(() -> {

                while (isBulkScanning) {

                    try {

                        List<EPC> tags = uhfService.getTagIDs();

                        if (tags != null) {

                            for (EPC tag : tags) {

                                if (tag == null) {
                                    continue;
                                }

                                String rawEpc = tag.getId();

                                Log.d(TAG, "Raw Bulk EPC : " + rawEpc);

                                String epc = hexToAscii(rawEpc);

                                Log.d(TAG, "Decoded Bulk EPC : " + epc);

                                if (epc != null && scannedTags.add(epc)) {
                                    Log.d(TAG, "Bulk Tag : " + epc);
                                }
                            }
                        }

                        Thread.sleep(100);

                    } catch (Exception e) {
                        Log.e(TAG, "Bulk Inventory Error", e);
                        break;
                    }
                }

                try {
                    uhfService.inventoryStop();
                    Log.d(TAG, "Bulk Inventory Stopped");
                } catch (Exception e) {
                    Log.e(TAG, "Error stopping bulk inventory", e);
                }

                try {
                    uhfService.close();
                    Log.d(TAG, "Reader Closed");
                } catch (Exception e) {
                    Log.e(TAG, "Error closing reader", e);
                }

                Log.d(TAG, "Bulk Scan Finished. Total Tags : " + scannedTags.size());

                sendBulkEvent(scannedTags);

                isBulkScanning = false;
            });

            bulkScanThread.start();

        } catch (Exception e) {

            isBulkScanning = false;
            Log.e(TAG, "Failed to start bulk scan", e);
        }
    }


    // -------------------------------------------------------
    // SINGLE EVENT
    // -------------------------------------------------------

    private void sendEvent(String epc) {

        getReactApplicationContext()
                .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter.class)
                .emit("RFID_SCANNED", epc);
    }

    // -------------------------------------------------------
    // BULK EVENT
    // -------------------------------------------------------

    private void sendBulkEvent(Set<String> epcs) {

        WritableArray array = Arguments.createArray();

        for (String epc : epcs) {
            array.pushString(epc);
        }

        getReactApplicationContext()
                .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter.class)
                .emit("RFID_BULK_SCANNED", array);
    }

    @ReactMethod
    public void stopBulkScan() {

        if (!isBulkScanning) {
            return;
        }

        Log.d(TAG, "Stopping Bulk Scan");

        isBulkScanning = false;
    }

    private String hexToAscii(String hex) {
        if (hex == null || hex.trim().isEmpty()) {
            return "";
        }

        hex = hex.trim().replaceAll("\\s+", "");

        StringBuilder result = new StringBuilder();

        for (int i = 0; i + 1 < hex.length(); i += 2) {
            try {
                int value = Integer.parseInt(hex.substring(i, i + 2), 16);

                // Ignore 00 padding bytes
                if (value != 0) {
                    result.append((char) value);
                }
            } catch (NumberFormatException e) {
                Log.e(TAG, "Invalid EPC hex: " + hex, e);
                return hex;
            }
        }

        return result.toString();
    }

}
