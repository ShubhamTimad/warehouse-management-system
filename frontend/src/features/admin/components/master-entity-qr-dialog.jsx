import { useEffect, useState } from "react";
import { Boxes } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  generateMasterEntityQrCode,
  masterEntityQrLabel,
} from "@/utils/master-entity-qr";
import { BinInventoryInfoModal } from "@/components/inventory/bin-inventory-info-modal";

export function MasterEntityQrDialog({ target, onOpenChange }) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [qrResult, setQrResult] = useState(null);
  const [viewBinModalOpen, setViewBinModalOpen] = useState(false);

  useEffect(() => {
    if (!target) {
      setQrResult(null);
      setError(null);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError(null);
    setQrResult(null);

    void generateMasterEntityQrCode(target)
      .then((result) => {
        if (!cancelled) {
          setQrResult(result);
        }
      })
      .catch((caught) => {
        if (!cancelled) {
          setError(
            caught instanceof Error
              ? caught.message
              : "Unable to generate the QR code.",
          );
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [target]);

  function handlePrint() {
    if (!qrResult || !target) {
      return;
    }

    const printWindow = window.open(
      "",
      "_blank",
      "noopener,noreferrer,width=480,height=640",
    );
    if (!printWindow) {
      return;
    }

    printWindow.document.write(`<!DOCTYPE html>
<html>
  <head>
    <title>${target.title} QR</title>
    <style>
      body { font-family: sans-serif; padding: 24px; text-align: center; }
      h1 { font-size: 18px; margin: 0 0 8px; }
      p { margin: 4px 0; color: #475569; }
      .qr { margin: 20px auto; width: 240px; }
      .value { font-family: monospace; font-size: 12px; word-break: break-all; }
    </style>
  </head>
  <body>
    <h1>${target.title}</h1>
    <p>${masterEntityQrLabel(target.targetType)} · ${target.code}</p>
    ${target.subtitle ? `<p>${target.subtitle}</p>` : ""}
    <div class="qr">${qrResult.svg}</div>
    <p class="value">${qrResult.value}</p>
  </body>
</html>`);
    printWindow.document.close();
    printWindow.focus();
    printWindow.print();
  }

  function handleDownload() {
    if (!qrResult || !target) {
      return;
    }

    const blob = new Blob([qrResult.svg], {
      type: "image/svg+xml;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `${target.code}-qrcode.svg`;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  return (
    <Dialog open={target != null} onOpenChange={onOpenChange}>
      <DialogContent className="gap-0 overflow-hidden rounded-xl border border-border/80 bg-card p-0 sm:max-w-md">
        <DialogHeader className="space-y-1.5 px-6 pt-6 pb-0 pr-12">
          <DialogTitle className="text-base font-semibold tracking-tight">
            {target
              ? `${masterEntityQrLabel(target.targetType)} QR`
              : "Master QR"}
          </DialogTitle>
          <DialogDescription className="text-sm leading-relaxed text-foreground/70">
            Scan or print this code for warehouse master identification.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 px-6 py-6">
          {target ? (
            <div className="space-y-1 text-center">
              <p className="font-mono text-sm font-semibold">{target.code}</p>
              <p className="text-sm text-muted-foreground">{target.title}</p>
              {target.subtitle ? (
                <p className="text-xs text-muted-foreground">
                  {target.subtitle}
                </p>
              ) : null}
            </div>
          ) : null}

          <div className="flex min-h-[220px] items-center justify-center rounded-lg border border-border/60 bg-muted/20 p-4">
            {loading ? (
              <p className="text-sm text-muted-foreground">
                Generating QR code...
              </p>
            ) : error ? (
              <p className="text-sm text-destructive">{error}</p>
            ) : qrResult ? (
              <div
                className="mx-auto w-full max-w-[220px] [&_svg]:h-auto [&_svg]:w-full"
                dangerouslySetInnerHTML={{ __html: qrResult.svg }}
              />
            ) : (
              <p className="text-sm text-muted-foreground">
                No QR code available.
              </p>
            )}
          </div>

          {qrResult ? (
            <p className="break-all text-center font-mono text-xs text-muted-foreground">
              {qrResult.value}
            </p>
          ) : null}
        </div>

        <div className="flex flex-col-reverse gap-2 border-t border-border/50 px-6 py-4 sm:flex-row sm:justify-end">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
          >
            Close
          </Button>
          {target?.targetType === "BIN" && (
            <Button
              type="button"
              variant="secondary"
              className="gap-1.5 font-semibold text-primary"
              onClick={() => setViewBinModalOpen(true)}
            >
              <Boxes className="size-4" />
              View Bin Materials
            </Button>
          )}
          <Button
            type="button"
            variant="outline"
            onClick={handleDownload}
            disabled={!qrResult || loading}
          >
            Download SVG
          </Button>
          <Button
            type="button"
            onClick={handlePrint}
            disabled={!qrResult || loading}
          >
            Print QR
          </Button>
        </div>
      </DialogContent>

      {target?.targetType === "BIN" && (
        <BinInventoryInfoModal
          binCode={target.code}
          open={viewBinModalOpen}
          onClose={() => setViewBinModalOpen(false)}
        />
      )}
    </Dialog>
  );
}
