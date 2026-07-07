import { useState } from "react";
import { ArrowLeftRight } from "lucide-react";
import { TransferListToolbar } from "@/features/transfer/transfer-list-toolbar";
import { AdminPanel } from "@/components/layout/admin-ui";
import { AdminDataTable } from "@/components/layout/list-page-ui";
import { AdminTableEmptyRow } from "@/components/layout/admin-ui";
import { Table, TableBody } from "@/components/ui/table";

export function StorageLocationTransferView() {
  const [search, setSearch] = useState("");

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <AdminDataTable className="min-h-[20rem] flex-1" contentClassName="flex min-h-0 flex-1 flex-col">
        <TransferListToolbar
          search={search}
          onSearchChange={setSearch}
          filteredCount={0}
          totalCount={0}
          placeholder="Search document, storage location, or warehouse"
          onExport={() => undefined}
          canCreate={false}
        />
        <Table>
          <TableBody>
            <AdminTableEmptyRow colSpan={1}>
              <div className="flex flex-col items-center gap-3 py-8 text-center">
                <div className="flex size-12 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
                  <ArrowLeftRight className="size-5" aria-hidden />
                </div>
                <div className="space-y-1">
                  <p className="text-sm font-medium text-foreground">Storage location transfer is planned</p>
                  <p className="max-w-md text-sm text-muted-foreground">
                    This page follows the same list-and-detail workspace pattern as other transfer flows. Backend
                    posting for storage-location-to-storage-location moves is not available yet.
                  </p>
                </div>
              </div>
            </AdminTableEmptyRow>
          </TableBody>
        </Table>
      </AdminDataTable>

      <AdminPanel
        title="What to expect"
        description="When the API is enabled, this screen will list transfer documents and support create/detail views like bin and plant transfer."
      >
        <ul className="list-disc space-y-2 px-6 py-4 text-sm text-muted-foreground">
          <li>Search and export transfer documents between storage locations in the same warehouse.</li>
          <li>Open a document to review line-level source and destination storage locations.</li>
          <li>Create new transfers from live stock positions with scan-friendly bin validation.</li>
        </ul>
      </AdminPanel>
    </div>
  );
}
