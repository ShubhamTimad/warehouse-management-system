import { QrCode } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { MasterEntityQrTarget } from "@/utils/master-entity-qr";

export function MasterEntityQrAction({
  target,
  onOpen,
}: {
  target: MasterEntityQrTarget;
  onOpen: (target: MasterEntityQrTarget) => void;
}) {
  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      className="h-8 gap-1.5 px-2 text-muted-foreground hover:text-foreground"
      onClick={(event) => {
        event.stopPropagation();
        onOpen(target);
      }}
    >
      <QrCode className="size-4" aria-hidden />
      QR
    </Button>
  );
}
