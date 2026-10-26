package com.wms;

import android.util.Log;

import com.facebook.react.bridge.Arguments;
import com.facebook.react.bridge.Promise;
import com.facebook.react.bridge.ReactApplicationContext;
import com.facebook.react.bridge.ReactContextBaseJavaModule;
import com.facebook.react.bridge.ReactMethod;
import com.facebook.react.bridge.WritableArray;
import com.facebook.react.bridge.WritableMap;
import com.facebook.react.modules.core.DeviceEventManagerModule;

import com.seuic.uhf.EPC;
import com.seuic.uhf.UHFService;

import java.nio.charset.StandardCharsets;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

public class UHFModule extends ReactContextBaseJavaModule {

    private static final String TAG = "RFID_SDK";

    private static final int SINGLE_SCAN_POWER = 10;
    private static final int BULK_SCAN_POWER = 30;
    private static final int WRITE_POWER = 20;

    // Memory bank 1 = EPC in ISO 18000-6C / EPC Gen2
    private static final int BANK_EPC = 1;
    // Word offset 2 = Start of EPC payload (skipping CRC and PC words)
    private static final int EPC_WORD_OFFSET = 2;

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

                            Thread.sleep(20);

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

    // -------------------------------------------------------
    // RFID TAG WRITE (EPC MEMORY BANK - ISOLATED OPERATION)
    // -------------------------------------------------------

    @ReactMethod
    public void writeRFIDData(String targetEpc, String text, String accessPassword, Promise promise) {

        if (promise == null) {
            return;
        }

        if (uhfService == null) {
            resolveError(promise, targetEpc, "UHF Service is not initialized");
            return;
        }

        // 1. Validate target EPC
        if (targetEpc == null || targetEpc.trim().isEmpty()) {
            resolveError(promise, "", "Target EPC cannot be empty");
            return;
        }
        final String cleanTargetEpc = targetEpc.trim();

        // 2. Validate input text
        if (text == null || text.trim().isEmpty()) {
            resolveError(promise, cleanTargetEpc, "Input text cannot be empty");
            return;
        }
        final String cleanText = text.trim();

        // 3. Validate access password (do not log sensitive credentials)
        final byte[] passwordBytes;
        try {
            passwordBytes = parseAccessPassword(accessPassword);
        } catch (IllegalArgumentException e) {
            resolveError(promise, cleanTargetEpc, e.getMessage());
            return;
        }

        final boolean hasCustomPassword = (accessPassword != null && !accessPassword.trim().isEmpty());

        // 4. Validate UTF-8 data length
        final byte[] textBytes = cleanText.getBytes(StandardCharsets.UTF_8);
        if (textBytes.length > 62) {
            resolveError(promise, cleanTargetEpc, "Input text exceeds maximum supported EPC length (62 bytes)");
            return;
        }

        // Run write workflow on background thread
        new Thread(() -> {
            Log.i(TAG, "Write operation initiated for target EPC: " + cleanTargetEpc);

            int prevPower = uhfService.getPower();

            try {
                // Ensure active inventory is stopped before writing
                stopActiveInventory();

                if (!uhfService.isOpen()) {
                    uhfService.open();
                }

                // Set write power level
                uhfService.setPower(WRITE_POWER);

                // 5. Detect and isolate target tag in RF field
                Log.d(TAG, "Detecting tags in RF field for isolation check...");
                uhfService.inventoryStart();

                long detectTimeout = System.currentTimeMillis() + 800;
                Set<String> uniqueEpcs = new HashSet<>();
                EPC singleDetectedTag = null;

                while (System.currentTimeMillis() < detectTimeout) {
                    List<EPC> tagList = uhfService.getTagIDs();
                    if (tagList != null) {
                        for (EPC t : tagList) {
                            if (t != null && t.getId() != null) {
                                String raw = t.getId().trim();
                                if (!raw.isEmpty()) {
                                    uniqueEpcs.add(raw);
                                    singleDetectedTag = t;
                                }
                            }
                        }
                    }
                    if (uniqueEpcs.size() > 1) {
                        break;
                    }
                    try {
                        Thread.sleep(25);
                    } catch (InterruptedException ignored) {}
                }

                try {
                    uhfService.inventoryStop();
                } catch (Exception ignored) {}

                // Validate detection results
                if (uniqueEpcs.isEmpty()) {
                    resolveError(promise, cleanTargetEpc, "No RFID tag detected. Please position the target tag close to the reader.");
                    return;
                }

                if (uniqueEpcs.size() > 1) {
                    resolveError(promise, cleanTargetEpc, "Multiple tags detected (" + uniqueEpcs.size() + "). Please isolate the single target tag to write.");
                    return;
                }

                final String detectedRawHex = singleDetectedTag.getId().trim();
                final String detectedDecodedAscii = hexToAscii(detectedRawHex);

                if (!matchesTargetEpc(cleanTargetEpc, detectedRawHex)) {
                    resolveError(promise, cleanTargetEpc, "Detected tag (" + detectedDecodedAscii + ") does not match target EPC (" + cleanTargetEpc + "). Please place the correct tag near the reader.");
                    return;
                }

                Log.i(TAG, "Target tag verified in field: rawHex=" + detectedRawHex + ", ascii=" + detectedDecodedAscii);

                // 6. Strict EPC targeting from exact detected tag ID hex
                final byte[] targetEpcBytes = hexStringToByteArray(detectedRawHex);

                // Word alignment: 16-bit words (2 bytes per word).
                // For "Bin_02" (6 bytes) -> wordCount = 3, dataLength = 6. No unnecessary padding.
                int wordCount = (textBytes.length + 1) / 2;
                int dataLength = wordCount * 2;
                byte[] dataToWrite = new byte[dataLength];
                System.arraycopy(textBytes, 0, dataToWrite, 0, textBytes.length);
                if (textBytes.length < dataLength) {
                    dataToWrite[textBytes.length] = 0x00;
                }

                // Temporary diagnostic logging (DO NOT log password)
                Log.i(TAG, "==== RFID WRITE DEBUG ====");
                Log.i(TAG, "targetEpc=" + cleanTargetEpc);
                Log.i(TAG, "detectedRawEpc=" + detectedRawHex);
                Log.i(TAG, "detectedDecodedEpc=" + detectedDecodedAscii);
                Log.i(TAG, "epcByteLength=" + targetEpcBytes.length);
                Log.i(TAG, "passwordLength=" + (passwordBytes != null ? passwordBytes.length : 0));
                Log.i(TAG, "bank=" + BANK_EPC);
                Log.i(TAG, "offset=" + EPC_WORD_OFFSET);
                Log.i(TAG, "wordCount=" + wordCount);
                Log.i(TAG, "dataLength=" + dataToWrite.length);
                Log.i(TAG, "dataHex=" + bytesToHexString(dataToWrite));
                Log.i(TAG, "writePower=" + uhfService.getPower());
                Log.i(TAG, "singleTag.len=" + singleDetectedTag.len);
                Log.i(TAG, "singleTag.id.length=" + (singleDetectedTag.id != null ? singleDetectedTag.id.length : -1));
                Log.i(TAG, "==========================");

                // Diagnostic Pre-Read 1: Read EPC Bank 1, Offset 2 (current payload)
                byte[] preReadBuf = new byte[dataToWrite.length];
                boolean preReadEpcOk = uhfService.readTagData(targetEpcBytes, passwordBytes, BANK_EPC, EPC_WORD_OFFSET, wordCount, preReadBuf);
                if (!preReadEpcOk && !hasCustomPassword) {
                    preReadEpcOk = uhfService.readTagData(targetEpcBytes, null, BANK_EPC, EPC_WORD_OFFSET, wordCount, preReadBuf);
                }
                Log.i(TAG, "PRE-READ EPC (Bank 1, Offset 2): ok=" + preReadEpcOk + ", hex=" + bytesToHexString(preReadBuf) + ", ascii=" + decodeBytesToText(preReadBuf));

                // Diagnostic Pre-Read 2: Read PC Word (Bank 1, Offset 1, Len 1)
                byte[] pcBuf = new byte[2];
                boolean pcReadOk = uhfService.readTagData(targetEpcBytes, passwordBytes, BANK_EPC, 1, 1, pcBuf);
                if (!pcReadOk && !hasCustomPassword) {
                    pcReadOk = uhfService.readTagData(targetEpcBytes, null, BANK_EPC, 1, 1, pcBuf);
                }
                int declaredEpcWords = -1;
                if (pcReadOk && pcBuf.length >= 2) {
                    declaredEpcWords = (pcBuf[0] & 0xF8) >> 3;
                }
                Log.i(TAG, "PRE-READ PC WORD (Bank 1, Offset 1): ok=" + pcReadOk + ", hex=" + bytesToHexString(pcBuf) + ", declaredWords=" + declaredEpcWords);

                // Diagnostic Pre-Read 3: Read TID (Bank 2, Offset 0, Len 2)
                byte[] tidBuf = new byte[4];
                boolean tidReadOk = uhfService.readTagData(targetEpcBytes, passwordBytes, 2, 0, 2, tidBuf);
                if (!tidReadOk && !hasCustomPassword) {
                    tidReadOk = uhfService.readTagData(targetEpcBytes, null, 2, 0, 2, tidBuf);
                }
                Log.i(TAG, "PRE-READ TID (Bank 2, Offset 0): ok=" + tidReadOk + ", hex=" + bytesToHexString(tidBuf));

                // 7. Perform the write to Bank 1 (EPC), Word Offset 2 using targeted EPC filter
                Log.i(TAG, "Calling writeTagData: filterLen=" + targetEpcBytes.length + ", bank=" + BANK_EPC + ", offset=" + EPC_WORD_OFFSET + ", words=" + wordCount + ", bytes=" + dataToWrite.length);

                boolean writeSuccess = uhfService.writeTagData(targetEpcBytes, passwordBytes, BANK_EPC, EPC_WORD_OFFSET, wordCount, dataToWrite);

                // If default password failed, test with null password (some SDK firmware versions require null for empty password)
                if (!writeSuccess && !hasCustomPassword) {
                    Log.w(TAG, "writeTagData returned false with 4-zero password, retrying with null password...");
                    writeSuccess = uhfService.writeTagData(targetEpcBytes, null, BANK_EPC, EPC_WORD_OFFSET, wordCount, dataToWrite);
                }

                Log.i(TAG, "Write operation result: " + (writeSuccess ? "SUCCESS" : "FAILED"));

                if (!writeSuccess) {
                    String diagDetails = String.format(
                        "Write failed (writeTagData returned false). [Diag: rawEpc=%s (len=%d), filterLen=%d, words=%d, dataLen=%d (hex=%s), pwr=%d, preReadEPC=%s, preReadPC=%s (declWords=%d), preReadTID=%s, tagLenField=%d, tagIdBufLen=%d, fw=%s]",
                        detectedRawHex,
                        detectedRawHex.length() / 2,
                        targetEpcBytes.length,
                        wordCount,
                        dataToWrite.length,
                        bytesToHexString(dataToWrite),
                        uhfService.getPower(),
                        preReadEpcOk ? ("OK:" + bytesToHexString(preReadBuf)) : "FAIL",
                        pcReadOk ? bytesToHexString(pcBuf) : "FAIL",
                        declaredEpcWords,
                        tidReadOk ? ("OK:" + bytesToHexString(tidBuf)) : "FAIL",
                        singleDetectedTag.len,
                        singleDetectedTag.id != null ? singleDetectedTag.id.length : -1,
                        uhfService.getFirmwareVersion() != null ? uhfService.getFirmwareVersion() : "N/A"
                    );
                    resolveError(promise, cleanTargetEpc, diagDetails);
                    return;
                }

                // 8. Read back and verify
                try {
                    Thread.sleep(60);
                } catch (InterruptedException ignored) {}

                byte[] readBuffer = new byte[dataToWrite.length];
                boolean readSuccess = uhfService.readTagData(dataToWrite, passwordBytes, BANK_EPC, EPC_WORD_OFFSET, wordCount, readBuffer);
                if (!readSuccess && !hasCustomPassword) {
                    readSuccess = uhfService.readTagData(dataToWrite, null, BANK_EPC, EPC_WORD_OFFSET, wordCount, readBuffer);
                }

                String readBackText = null;
                boolean verified = false;

                if (readSuccess) {
                    readBackText = decodeBytesToText(readBuffer);
                    Log.i(TAG, "Read-back result: rawHex=" + bytesToHexString(readBuffer) + ", decodedText=" + readBackText);
                    if (cleanText.equals(readBackText)) {
                        verified = true;
                    }
                }

                // Fallback verification via inventory scan
                if (!verified) {
                    Log.d(TAG, "Direct read-back unconfirmed, performing inventory verification...");
                    try {
                        uhfService.inventoryStart();
                        long verifyTimeout = System.currentTimeMillis() + 800;
                        while (System.currentTimeMillis() < verifyTimeout) {
                            List<EPC> verifyTags = uhfService.getTagIDs();
                            if (verifyTags != null) {
                                for (EPC vt : verifyTags) {
                                    if (vt != null && vt.getId() != null) {
                                        String vtDecoded = hexToAscii(vt.getId());
                                        if (cleanText.equals(vtDecoded)) {
                                            verified = true;
                                            readBackText = vtDecoded;
                                            break;
                                        }
                                    }
                                }
                            }
                            if (verified) break;
                            try {
                                Thread.sleep(25);
                            } catch (InterruptedException ignored) {}
                        }
                    } finally {
                        try {
                            uhfService.inventoryStop();
                        } catch (Exception ignored) {}
                    }
                }

                Log.i(TAG, "Verification result: verified=" + verified + ", readBackText=" + readBackText);

                if (verified) {
                    resolveSuccess(promise, cleanTargetEpc, cleanText);
                } else {
                    resolveError(promise, cleanTargetEpc, "Verification failed: Read-back value (\"" + (readBackText != null ? readBackText : "unreadable") + "\") did not match written input (\"" + cleanText + "\")");
                }

            } catch (Exception e) {
                Log.e(TAG, "Unexpected error during RFID write: " + e.getMessage(), e);
                resolveError(promise, cleanTargetEpc, "Write failed due to exception: " + e.getMessage());
            } finally {
                try {
                    uhfService.setPower(prevPower);
                } catch (Exception ignored) {}
            }
        }).start();
    }

    private void stopActiveInventory() {
        if (isScanning || isBulkScanning) {
            isScanning = false;
            isBulkScanning = false;
        }
        try {
            uhfService.inventoryStop();
        } catch (Exception ignored) {}
    }

    private boolean matchesTargetEpc(String targetEpc, String rawEpcHex) {
        if (targetEpc == null || rawEpcHex == null) {
            return false;
        }
        String cleanTarget = targetEpc.trim();
        String cleanRaw = rawEpcHex.trim();

        if (cleanTarget.equalsIgnoreCase(cleanRaw)) {
            return true;
        }

        String decodedHex = hexToAscii(cleanRaw);
        if (cleanTarget.equalsIgnoreCase(decodedHex)) {
            return true;
        }

        String targetAsHex = asciiToHex(cleanTarget);
        if (cleanRaw.equalsIgnoreCase(targetAsHex) || cleanRaw.startsWith(targetAsHex)) {
            return true;
        }

        return false;
    }

    private static String asciiToHex(String ascii) {
        if (ascii == null) return "";
        StringBuilder hex = new StringBuilder();
        for (char c : ascii.toCharArray()) {
            hex.append(String.format("%02X", (int) c));
        }
        return hex.toString();
    }

    private static byte[] hexStringToByteArray(String s) {
        if (s == null) return new byte[0];
        s = s.trim().replaceAll("\\s+", "");
        int len = s.length();
        if (len % 2 != 0) {
            s = "0" + s;
            len++;
        }
        byte[] data = new byte[len / 2];
        for (int i = 0; i < len; i += 2) {
            int val = (Character.digit(s.charAt(i), 16) << 4)
                    + Character.digit(s.charAt(i + 1), 16);
            data[i / 2] = (byte) val;
        }
        return data;
    }

    private static String bytesToHexString(byte[] bytes) {
        if (bytes == null) return "";
        StringBuilder sb = new StringBuilder();
        for (byte b : bytes) {
            sb.append(String.format("%02X", b));
        }
        return sb.toString();
    }

    private String decodeBytesToText(byte[] bytes) {
        if (bytes == null || bytes.length == 0) return "";
        int end = bytes.length;
        while (end > 0 && bytes[end - 1] == 0) {
            end--;
        }
        if (end == 0) return "";
        return new String(bytes, 0, end, StandardCharsets.UTF_8);
    }

    private byte[] parseAccessPassword(String passwordStr) throws IllegalArgumentException {
        if (passwordStr == null || passwordStr.trim().isEmpty()) {
            return new byte[]{0, 0, 0, 0};
        }
        String clean = passwordStr.trim();
        if (clean.matches("^[0-9A-Fa-f]{8}$")) {
            return hexStringToByteArray(clean);
        }
        if (clean.length() == 4) {
            return clean.getBytes(StandardCharsets.UTF_8);
        }
        throw new IllegalArgumentException("Invalid access password format. Expected 4 bytes (8 hex characters or 4 ASCII characters).");
    }

    private void resolveError(Promise promise, String epc, String errorMessage) {
        Log.e(TAG, "RFID write error: " + errorMessage);
        WritableMap result = Arguments.createMap();
        result.putBoolean("success", false);
        result.putString("epc", epc != null ? epc : "");
        result.putBoolean("verified", false);
        result.putString("error", errorMessage);
        promise.resolve(result);
    }

    private void resolveSuccess(Promise promise, String epc, String value) {
        Log.i(TAG, "RFID write success: epc=" + epc + ", verifiedValue=" + value);
        WritableMap result = Arguments.createMap();
        result.putBoolean("success", true);
        result.putString("epc", epc != null ? epc : "");
        result.putString("value", value);
        result.putBoolean("verified", true);
        promise.resolve(result);
    }

}
