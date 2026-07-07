import type { WarehouseDocumentPublic } from "../../types/api";
import { AdminDataTable, AdminTableBodyRow } from "@/components/layout/list-page-ui";
import {
  AdminPanel,
  AdminTableCell,
  AdminTableEmptyRow,
  AdminTableHeadCell,
  AdminTableHeaderRow,
} from "@/components/layout/admin-ui";
import { Table, TableBody, TableHeader } from "@/components/ui/table";
import { StatusBadge } from "./workspace-shared";

interface WorkspaceIssueDocumentsSectionProps {
  issueDocuments: WarehouseDocumentPublic[];
  selectedIssueDocument: WarehouseDocumentPublic | null;
  canConfirmTasks: boolean;
  taskDueAt: string;
  taskPriority: string;
  working: string | null;
  onCreateTasks: () => void;
  onSelectIssueDocument: (document: WarehouseDocumentPublic) => void;
  onTaskDueAtChange: (value: string) => void;
  onTaskPriorityChange: (value: string) => void;
}

export function WorkspaceIssueDocumentsSection({
  issueDocuments,
  selectedIssueDocument,
  canConfirmTasks,
  taskDueAt,
  taskPriority,
  working,
  onCreateTasks,
  onSelectIssueDocument,
  onTaskDueAtChange,
  onTaskPriorityChange,
}: WorkspaceIssueDocumentsSectionProps) {
  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)]">
      <AdminDataTable title="Issue documents" description="Legacy inquiry for seeded issue documents.">
        <Table>
          <TableHeader>
            <AdminTableHeaderRow>
              <AdminTableHeadCell>Type</AdminTableHeadCell>
              <AdminTableHeadCell>Document</AdminTableHeadCell>
              <AdminTableHeadCell>Warehouse</AdminTableHeadCell>
              <AdminTableHeadCell>Reference</AdminTableHeadCell>
              <AdminTableHeadCell>Status</AdminTableHeadCell>
            </AdminTableHeaderRow>
          </TableHeader>
          <TableBody>
            {issueDocuments.length ? (
              issueDocuments.map((document) => (
                <AdminTableBodyRow
                  key={document.id}
                  onClick={() => onSelectIssueDocument(document)}
                  data-state={selectedIssueDocument?.id === document.id ? "selected" : undefined}
                >
                  <AdminTableCell>{document.document_type}</AdminTableCell>
                  <AdminTableCell className="font-mono text-sm font-semibold">{document.document_no}</AdminTableCell>
                  <AdminTableCell>{document.warehouse_code ?? "—"}</AdminTableCell>
                  <AdminTableCell>{document.external_reference_no ?? "—"}</AdminTableCell>
                  <AdminTableCell>
                    <StatusBadge status={document.status} />
                  </AdminTableCell>
                </AdminTableBodyRow>
              ))
            ) : (
              <AdminTableEmptyRow colSpan={5}>No issue documents found.</AdminTableEmptyRow>
            )}
          </TableBody>
        </Table>
      </AdminDataTable>

      <AdminPanel title="Create pick tasks" description="Generate pick tasks for the selected issue document.">
        {selectedIssueDocument ? (
          <div className="space-y-4 p-4">
            <dl className="grid gap-3 text-sm">
              <div className="flex justify-between gap-4">
                <dt className="text-muted-foreground">Document</dt>
                <dd className="font-medium">{selectedIssueDocument.document_no}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-muted-foreground">Reference</dt>
                <dd className="font-medium">{selectedIssueDocument.external_reference_no ?? "—"}</dd>
              </div>
            </dl>
            <label className="block space-y-1.5 text-sm">
              <span className="text-xs font-medium text-muted-foreground">Priority</span>
              <select
                className="h-9 w-full rounded-md border border-border/60 bg-background px-3 text-sm"
                value={taskPriority}
                onChange={(event) => onTaskPriorityChange(event.target.value)}
              >
                <option value="LOW">LOW</option>
                <option value="MEDIUM">MEDIUM</option>
                <option value="HIGH">HIGH</option>
              </select>
            </label>
            <label className="block space-y-1.5 text-sm">
              <span className="text-xs font-medium text-muted-foreground">Due at</span>
              <input
                type="datetime-local"
                className="h-9 w-full rounded-md border border-border/60 bg-background px-3 text-sm"
                value={taskDueAt}
                onChange={(event) => onTaskDueAtChange(event.target.value)}
              />
            </label>
            <button
              type="button"
              className="inline-flex h-9 w-full items-center justify-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground disabled:opacity-50"
              onClick={onCreateTasks}
              disabled={working === "create-tasks" || !canConfirmTasks}
            >
              {working === "create-tasks" ? "Creating..." : "Create issue tasks"}
            </button>
          </div>
        ) : (
          <p className="p-4 text-sm text-muted-foreground">Select an issue document to create pick tasks.</p>
        )}
      </AdminPanel>
    </div>
  );
}
