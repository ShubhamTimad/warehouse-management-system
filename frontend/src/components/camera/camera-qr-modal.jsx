import { AppSelect } from "@/components/ui/select";
import { useEffect, useId, useRef, useState } from "react";
import { X, Camera, RefreshCw, ChevronDown } from "lucide-react";
import { renderError } from "@/pages/workspace/workspace-helpers";

function killContainerCameraTracks(readerElementId, scannerInstance) {
  try {
    if (scannerInstance) {
      const stream =
        scannerInstance.localMediaStream ||
        scannerInstance.mediaStream ||
        scannerInstance._localMediaStream;
      if (stream && typeof stream.getTracks === "function") {
        stream.getTracks().forEach((t) => {
          try {
            t.enabled = false;
            t.stop();
          } catch {}
        });
      }
    }

    const container = readerElementId ? document.getElementById(readerElementId) : null;
    const videos = container
      ? container.querySelectorAll("video")
      : document.querySelectorAll("video");

    videos.forEach((video) => {
      try {
        if (video.srcObject) {
          const stream = video.srcObject;
          if (typeof stream.getTracks === "function") {
            stream.getTracks().forEach((track) => {
              try {
                track.enabled = false;
                track.stop();
              } catch {}
            });
          }
          video.srcObject = null;
        }
      } catch {}

      try {
        video.pause();
      } catch {}
    });
  } catch (err) {
    console.warn("Error stopping camera tracks:", err);
  }
}

export function CameraQrModal({ title, onResult, onClose }) {
  const readerId = `camera-reader-${useId().replace(/:/g, "-")}`;
  const scannerRef = useRef(null);
  const resolvedRef = useRef(false);

  const [cameras, setCameras] = useState([]);
  const [selectedCameraId, setSelectedCameraId] = useState("");
  const [cameraError, setCameraError] = useState(null);
  const [isStarting, setIsStarting] = useState(true);
  const [isClosed, setIsClosed] = useState(false);

  const handleClose = () => {
    resolvedRef.current = true;
    setIsClosed(true);
    const activeScanner = scannerRef.current;
    scannerRef.current = null;

    killContainerCameraTracks(readerId, activeScanner);

    if (activeScanner) {
      void (async () => {
        try {
          if (activeScanner.isScanning) {
            await activeScanner.stop();
          }
          await activeScanner.clear();
        } catch {
          // Ignore stop errors
        }
        killContainerCameraTracks(readerId, activeScanner);
      })();
    }
    onClose();
  };

  // Enumerate cameras on mount
  useEffect(() => {
    let isDisposed = false;

    async function loadCameras() {
      try {
        const { Html5Qrcode } = await import("html5-qrcode");
        if (isDisposed) return;

        const devices = await Html5Qrcode.getCameras();
        if (!isDisposed && Array.isArray(devices) && devices.length > 0) {
          setCameras(devices);
          // Prefer back camera ("environment") or FaceTime / first camera
          const backCam = devices.find((d) =>
            d.label.toLowerCase().includes("back") || d.label.toLowerCase().includes("environment")
          );
          setSelectedCameraId(backCam ? backCam.id : devices[0].id);
        }
      } catch (err) {
        console.warn("Unable to enumerate camera devices:", err);
      }
    }

    void loadCameras();

    return () => {
      isDisposed = true;
    };
  }, []);

  // Start / restart scanner whenever selectedCameraId changes
  useEffect(() => {
    let isDisposed = false;

    async function startScanner() {
      resolvedRef.current = false;
      setIsStarting(true);
      setCameraError(null);

      // Cleanup existing scanner if running
      if (scannerRef.current) {
        try {
          if (scannerRef.current.isScanning) {
            await scannerRef.current.stop();
          }
          await scannerRef.current.clear();
        } catch {
          // Ignore cleanup errors on re-init
        }
        killContainerCameraTracks(readerId, scannerRef.current);
        scannerRef.current = null;
      }

      try {
        const { Html5Qrcode, Html5QrcodeSupportedFormats } = await import("html5-qrcode");
        if (isDisposed) return;

        const formatsToSupport = [
          Html5QrcodeSupportedFormats.QR_CODE,
          Html5QrcodeSupportedFormats.CODE_128,
          Html5QrcodeSupportedFormats.CODE_39,
          Html5QrcodeSupportedFormats.EAN_13,
          Html5QrcodeSupportedFormats.DATA_MATRIX,
        ];

        const scanner = new Html5Qrcode(readerId, {
          formatsToSupport,
          verbose: false,
          experimentalFeatures: {
            useBarCodeDetectorIfSupported: true,
          },
        });
        scannerRef.current = scanner;

        // Use selected camera ID string if available, else fallback to facingMode object
        const cameraConfig = selectedCameraId
          ? selectedCameraId
          : { facingMode: "environment" };

        const qrboxFunction = (viewfinderWidth, viewfinderHeight) => {
          const minEdge = Math.min(viewfinderWidth, viewfinderHeight);
          const size = Math.floor(minEdge * 0.9);
          return {
            width: Math.max(size, 200),
            height: Math.max(size, 200),
          };
        };

        await scanner.start(
          cameraConfig,
          {
            fps: 25,
            qrbox: qrboxFunction,
            disableFlip: false,
          },
          async (decodedText) => {
            if (resolvedRef.current) return;
            resolvedRef.current = true;

            killContainerCameraTracks(readerId, scanner);
            if (!isDisposed && decodedText && decodedText.trim()) {
              onResult(decodedText.trim());
            }
            handleClose();
          },
          () => {}
        );

        if (!isDisposed) {
          setIsStarting(false);
        }
      } catch (caught) {
        if (!isDisposed) {
          setIsStarting(false);
          setCameraError(
            renderError(
              caught,
              "Unable to access camera. Please allow camera permissions in your browser settings."
            )
          );
        }
      }
    }

    void startScanner();

    return () => {
      isDisposed = true;
      resolvedRef.current = true;

      const activeScanner = scannerRef.current;
      scannerRef.current = null;
      killContainerCameraTracks(readerId, activeScanner);

      if (activeScanner) {
        void (async () => {
          try {
            if (activeScanner.isScanning) {
              await activeScanner.stop();
            }
            await activeScanner.clear();
          } catch {
            // Ignore unmount stop errors
          }
          killContainerCameraTracks(readerId, activeScanner);
        })();
      }
    };
  }, [selectedCameraId, readerId, onResult]);

  if (isClosed) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4 animate-in fade-in duration-200"
      role="dialog"
      aria-modal="true"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          handleClose();
        }
      }}
    >
      <div className="w-full max-w-[460px] rounded-2xl bg-[#181a1f] text-white border border-white/10 shadow-2xl overflow-hidden font-sans flex flex-col">
        {/* Modal Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/10 bg-[#121417]">
          <div className="flex items-center gap-2.5 font-semibold text-base text-white tracking-tight">
            <Camera className="w-5 h-5 text-blue-400" />
            <span>{title || "Camera Capture"}</span>
          </div>
          <button
            type="button"
            className="w-8 h-8 rounded-full flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
            onClick={handleClose}
            aria-label="Close Scanner"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Live Video Preview Box */}
        <div className="p-4 bg-[#181a1f]">
          <div className="relative w-full aspect-[4/3] rounded-xl overflow-hidden bg-black border border-white/15 shadow-inner flex items-center justify-center">
            {/* Live Preview Badge */}
            <div className="absolute top-3 left-3 z-20 flex items-center gap-2 bg-black/70 backdrop-blur-md px-3 py-1 rounded-full border border-white/15 text-[11px] font-bold text-white tracking-wider">
              <span className="relative flex h-2.5 w-2.5">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500"></span>
              </span>
              <span>LIVE PREVIEW</span>
            </div>

            {/* Scanning Laser Beam Effect */}
            {!cameraError && !isStarting && (
              <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center">
                {/* Target Frame Corners */}
                <div className="relative w-56 h-56 rounded-lg border-2 border-emerald-500/80 shadow-[0_0_15px_rgba(16,185,129,0.3)]">
                  {/* Laser line animation */}
                  <div className="absolute left-0 right-0 h-0.5 bg-gradient-to-r from-transparent via-emerald-400 to-transparent shadow-[0_0_8px_#34d399] animate-[bounce_2s_infinite]" />
                </div>
              </div>
            )}

            {/* Html5Qrcode Reader Element */}
            <div
              id={readerId}
              className="w-full h-full [&_video]:max-w-full [&_video]:max-h-full [&_video]:mx-auto"
            />

            {/* Loading / Starting overlay */}
            {isStarting && !cameraError && (
              <div className="absolute inset-0 z-20 bg-black/60 backdrop-blur-xs flex flex-col items-center justify-center gap-2 text-slate-300 text-xs font-medium">
                <RefreshCw className="w-6 h-6 animate-spin text-blue-400" />
                <span>Starting Camera Feed...</span>
              </div>
            )}

            {/* Camera Error Message */}
            {cameraError && (
              <div className="absolute inset-0 z-30 bg-[#121417]/95 p-6 flex flex-col items-center justify-center text-center gap-3">
                <div className="w-12 h-12 rounded-full bg-red-500/20 text-red-400 flex items-center justify-center">
                  <Camera className="w-6 h-6" />
                </div>
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-white">Camera Unavailable</p>
                  <p className="text-xs text-slate-400 leading-relaxed max-w-xs">{cameraError}</p>
                </div>
                <button
                  type="button"
                  className="mt-2 px-4 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-medium text-white transition-colors"
                  onClick={() => setSelectedCameraId((prev) => prev)}
                >
                  Retry Camera
                </button>
              </div>
            )}
          </div>



          {/* Select Camera Dropdown Selector */}
          <div className="mt-4 pt-3 border-t border-white/10 flex items-center justify-between gap-3 text-xs">
            <label htmlFor="camera-select-dropdown" className="font-medium text-slate-400 shrink-0">
              Select Camera:
            </label>
            <div className="relative flex-1">
              <AppSelect
                id="camera-select-dropdown"
                value={selectedCameraId}
                onChange={(e) => setSelectedCameraId(e.target.value)}
                disabled={cameras.length === 0}
                className="w-full appearance-none rounded-xl bg-[#22252b] border border-white/15 px-3 py-2 pr-8 text-xs font-medium text-white shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500/80 cursor-pointer disabled:opacity-50"
              >
                {cameras.length > 0 ? (
                  cameras.map((cam, idx) => (
                    <option key={cam.id} value={cam.id} className="bg-[#181a1f] text-white">
                      {cam.label || `Camera ${idx + 1} (${cam.id.slice(0, 8)})`}
                    </option>
                  ))
                ) : (
                  <option value="" className="bg-[#181a1f] text-white">
                    FaceTime HD Camera (Built-in)
                  </option>
                )}
              </AppSelect>
              <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
