import { useEffect, useState } from "react";
import { Download } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { PageLoader } from "@/components/ui/page-loader";

async function loadPdfJs() {
  const pdfjsLib = await import("pdfjs-dist");
  const workerUrl = (await import("pdfjs-dist/build/pdf.worker.min.mjs?url")).default;
  if (typeof window !== "undefined") {
    pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(workerUrl, window.location.origin).toString();
  }
  return pdfjsLib;
}

export function PdfPreviewDialog({ open, title = "Report", blob, filename, onClose, onDownload }) {
  const [pages, setPages] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open || !blob) {
      setPages([]);
      setError("");
      return undefined;
    }

    let cancelled = false;
    setLoading(true);
    setError("");

    async function renderPages() {
      const pdfjsLib = await loadPdfJs();
      const data = await blob.arrayBuffer();
      const pdf = await pdfjsLib.getDocument({ data }).promise;
      const rendered = [];
      for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
        const page = await pdf.getPage(pageNumber);
        const viewport = page.getViewport({ scale: 2.2 });
        const canvas = document.createElement("canvas");
        canvas.width = viewport.width;
        canvas.height = viewport.height;
        const context = canvas.getContext("2d");
        await page.render({ canvasContext: context, viewport }).promise;
        rendered.push(canvas.toDataURL("image/png"));
      }
      if (!cancelled) setPages(rendered);
    }

    renderPages()
      .catch((err) => {
        if (!cancelled) {
          setError(
            err?.message
              ? `Unable to Show This Report Preview. ${err.message}`
              : "Unable to Show This Report Preview.",
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [open, blob]);

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose?.()}>
      <DialogContent className="flex max-h-[90vh] w-[94vw] max-w-[1160px] flex-col gap-0 overflow-hidden p-0 sm:max-w-[1160px]">
        <DialogHeader className="shrink-0 pr-12">
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription className="sr-only">Report Preview</DialogDescription>
        </DialogHeader>
        <div className="min-h-0 flex-1 overflow-y-auto bg-muted/40 p-4">
          {loading ? <PageLoader className="min-h-60" /> : null}
          {error ? (
            <p className="py-16 text-center text-sm text-destructive">{error}</p>
          ) : null}
          {!loading && !error
            ? pages.map((src, index) => (
                <img
                  key={index}
                  src={src}
                  alt={`${title} Page ${index + 1}`}
                  className="mx-auto mb-4 block h-auto w-full rounded-sm border border-border/60 bg-white shadow-sm last:mb-0"
                />
              ))
            : null}
        </div>
        <DialogFooter className="shrink-0">
          <Button type="button" variant="outline" size="sm" onClick={onClose}>
            Close
          </Button>
          {blob && onDownload ? (
            <Button type="button" size="sm" onClick={onDownload} className="gap-1.5">
              <Download className="size-3.5" />
              Download PDF
            </Button>
          ) : null}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
