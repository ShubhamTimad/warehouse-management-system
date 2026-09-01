import React, { useEffect } from "react";
import { X, ZoomIn, ExternalLink, Download } from "lucide-react";
import { Button } from "@/components/ui/button";

export function ImageLightboxModal({
  isOpen,
  onClose,
  src,
  title,
  subtitle,
}) {
  useEffect(() => {
    if (!isOpen) return;

    function handleKeyDown(e) {
      if (e.key === "Escape") {
        onClose();
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || !src) return null;

  function handleDownload(e) {
    e.stopPropagation();
    const a = document.createElement("a");
    a.href = src;
    a.download = `${title || "material-image"}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 sm:p-6 backdrop-blur-sm animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        className="relative flex flex-col max-h-[90vh] max-w-4xl w-full rounded-2xl bg-slate-900/95 border border-white/10 shadow-2xl overflow-hidden text-white"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Header Bar */}
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-3.5 bg-black/30">
          <div className="min-w-0 flex-1 pr-4">
            {title ? (
              <h3 className="text-base font-bold text-white truncate">
                {title}
              </h3>
            ) : null}
            {subtitle ? (
              <p className="text-xs text-slate-400 truncate mt-0.5">
                {subtitle}
              </p>
            ) : null}
          </div>

          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="size-8 rounded-full text-slate-300 hover:text-white hover:bg-white/10"
              onClick={handleDownload}
              title="Download image"
            >
              <Download className="size-4" />
            </Button>

            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="size-8 rounded-full text-slate-300 hover:text-white hover:bg-white/10"
              onClick={onClose}
              title="Close (Esc)"
            >
              <X className="size-4.5" />
            </Button>
          </div>
        </div>

        {/* Enlarged Image Area */}
        <div className="relative flex min-h-[300px] max-h-[calc(90vh-80px)] items-center justify-center p-4 sm:p-6 bg-slate-950/60 overflow-auto">
          <img
            src={src}
            alt={title || "Enlarged preview"}
            className="max-h-[75vh] w-auto max-w-full rounded-lg object-contain shadow-md transition-transform duration-200"
          />
        </div>
      </div>
    </div>
  );
}
