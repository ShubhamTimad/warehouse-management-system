import { useEffect, useId, useRef, useState } from "react";
import { renderError } from "@/pages/workspace/workspace-helpers";

export function CameraQrModal({ title, onResult, onClose }) {
  const readerId = `camera-reader-${useId().replace(/:/g, "-")}`;
  const scannerRef = useRef(null);
  const resolvedRef = useRef(false);
  const [cameraError, setCameraError] = useState(null);

  useEffect(() => {
    let isDisposed = false;

    const startScanner = async () => {
      setCameraError(null);

      try {
        const { Html5Qrcode } = await import("html5-qrcode");
        if (isDisposed) {
          return;
        }

        const scanner = new Html5Qrcode(readerId, {
          verbose: false,
        });
        scannerRef.current = scanner;

        await scanner.start(
          { facingMode: "environment" },
          {
            fps: 10,
            qrbox: { width: 260, height: 260 },
            aspectRatio: 1,
          },
          async (decodedText) => {
            if (resolvedRef.current) {
              return;
            }
            resolvedRef.current = true;

            try {
              if (scanner.isScanning) {
                await scanner.stop();
              }
            } catch {
              // Ignore stop errors during rapid unmount / rescan transitions.
            }
            try {
              await scanner.clear();
            } catch {
              // Ignore clear errors after a successful decode.
            }
            if (!isDisposed) {
              onResult(decodedText);
            }
          },
          () => {},
        );
      } catch (caught) {
        if (!isDisposed) {
          setCameraError(
            renderError(
              caught,
              "Unable to open the camera. Allow camera permission and use this page on localhost or HTTPS.",
            ),
          );
        }
      }
    };

    void startScanner();

    return () => {
      isDisposed = true;
      resolvedRef.current = true;

      const activeScanner = scannerRef.current;
      scannerRef.current = null;
      if (!activeScanner) {
        return;
      }

      const safeCleanup = async () => {
        try {
          if (activeScanner?.isScanning) {
            await activeScanner.stop();
          }
        } catch {
          // Ignore stop errors if scanner is not running or paused
        }
        try {
          if (activeScanner) {
            await activeScanner.clear();
          }
        } catch {
          // Ignore clear errors while unmounting the modal.
        }
      };

      void safeCleanup();
    };
  }, [onResult, readerId]);

  return (
    <div className="camera-modal-backdrop">
      <div className="camera-modal">
        <div className="camera-modal-head">
          <h3>{title}</h3>
          <button type="button" className="ghost-button" onClick={onClose}>
            Close
          </button>
        </div>

        <div id={readerId} />

        {cameraError ? (
          <div className="camera-error-message">{cameraError}</div>
        ) : (
          <div className="camera-help-text">
            Align the QR code inside the scanner frame.
          </div>
        )}
      </div>
    </div>
  );
}
