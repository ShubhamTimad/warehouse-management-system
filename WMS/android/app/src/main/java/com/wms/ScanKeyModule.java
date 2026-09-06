package com.wms;

import android.os.RemoteException;
import android.util.Log;

import com.facebook.react.bridge.ReactApplicationContext;
import com.facebook.react.bridge.ReactContextBaseJavaModule;
import com.facebook.react.bridge.ReactMethod;
import com.facebook.react.modules.core.DeviceEventManagerModule;

import com.seuic.scankey.IKeyEventCallback;
import com.seuic.scankey.ScanKeyService;

public class ScanKeyModule extends ReactContextBaseJavaModule {

    private static final String TAG = "ScanKeyModule";

    private ScanKeyService scanKeyService;
    private boolean isListening = false;

    public ScanKeyModule(ReactApplicationContext reactContext) {
        super(reactContext);

        try {
            scanKeyService = ScanKeyService.getInstance();
        } catch (Exception e) {
            Log.e(TAG, "Failed to initialize ScanKeyService", e);
        }
    }

    @Override
    public String getName() {
        return "ScanKeyModule";
    }

    private final IKeyEventCallback callback = new IKeyEventCallback.Stub() {

        @Override
        public void onKeyDown(int keyCode) throws RemoteException {

            if (keyCode == 250) {
                sendEvent("SCAN_TRIGGER");
            }
        }

        @Override
        public void onKeyUp(int keyCode) throws RemoteException {

            if (keyCode == 250) {
                sendEvent("SCAN_TRIGGER_RELEASE");
            }
        }
    };

    @ReactMethod
    public void startListening() {

        if (scanKeyService == null) {
            Log.e(TAG, "ScanKeyService is null");
            return;
        }

        if (isListening) {
            return;
        }

        scanKeyService.registerCallback(callback, "250");
        isListening = true;

        Log.d(TAG, "Scan key listener registered");
    }

    @ReactMethod
    public void stopListening() {

        if (scanKeyService == null || !isListening) {
            return;
        }

        scanKeyService.unregisterCallback(callback);
        isListening = false;

        Log.d(TAG, "Scan key listener unregistered");
    }

    private void sendEvent(String eventName) {
        getReactApplicationContext()
                .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter.class)
                .emit(eventName, null);
    }
}