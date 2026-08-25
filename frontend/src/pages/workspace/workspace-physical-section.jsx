import { useState } from "react";
import { PhysicalInventoryDetail } from "@/features/inventory/physical-inventory/physical-inventory-detail";
import { PhysicalInventoryList } from "@/features/inventory/physical-inventory/physical-inventory-list";

export function WorkspacePhysicalSection() {
  const [selectedDocument, setSelectedDocument] = useState(null);

  if (selectedDocument) {
    return (
      <PhysicalInventoryDetail
        document={selectedDocument}
        onBack={() => setSelectedDocument(null)}
        onDocUpdated={(updated) => setSelectedDocument(updated)}
      />
    );
  }

  return (
    <PhysicalInventoryList
      onSelectDocument={(doc) => setSelectedDocument(doc)}
    />
  );
}
