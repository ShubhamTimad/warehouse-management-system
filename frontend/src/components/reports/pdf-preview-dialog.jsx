import { useEffect, useState } from "react";
import * as pdfjsLib from "pdfjs-dist";
import workerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

if (typeof window !== "undefined") {
  pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(workerUrl, window.location.origin).toString();
}

export function PdfPreviewDialog({ open, title = "Report", blob, onClose }) {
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
          setError(err?.message ? `Unable to show this report preview. ${err.message}` : "Unable to show this report preview.");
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
      <DialogContent className="flex h-[96vh] w-[96vw] max-w-[96vw] flex-col gap-2 overflow-hidden bg-slate-100 p-3 sm:max-w-[96vw]">
        <DialogHeader className="shrink-0 pr-8">
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription className="sr-only">Report preview</DialogDescription>
        </DialogHeader>
        <div className="min-h-0 flex-1 overflow-auto rounded-md border border-border/70 bg-slate-200/70 p-2">
          {loading ? (
            <p className="py-16 text-center text-sm text-muted-foreground">Opening report…</p>
          ) : null}
          {error ? <p className="py-16 text-center text-sm text-destructive">{error}</p> : null}
          {!loading && !error
            ? pages.map((src, index) => (
                <img
                  key={index}
                  src={src}
                  alt={`${title} page ${index + 1}`}
                  className="mx-auto mb-3 block w-full bg-white shadow-md last:mb-0"
                />
              ))
            : null}
        </div>
      </DialogContent>
    </Dialog>
  );
}
