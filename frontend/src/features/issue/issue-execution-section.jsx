import { useEffect, useMemo, useState } from"react";
import { ChevronRight, Search } from"lucide-react";
import {
  AdminDataTable,
  AdminTableBodyRow,
} from"@/components/layout/list-page-ui";
import {
  AdminPillBadge,
  AdminTableCell,
  AdminTableEmptyRow,
  AdminTableHeadCell,
  AdminTableHeaderRow,
} from"@/components/layout/admin-ui";
import { Button } from"@/components/ui/button";
import { Input } from"@/components/ui/input";
import { Table, TableBody, TableHeader } from"@/components/ui/table";
import { cn } from"@/lib/utils";
import { normalizeStatus } from"@/pages/workspace/workspace-shared";

import { IssuePickConfirmPanel } from"./issue-pick-confirm-panel";

const compactCellClass ="py-2.5";

function matchesTaskSearch(task, query) {
  const normalized = query.trim().toLowerCase();
  if (!normalized) return true;
  return [
    task.task_no,
    task.document_no ??"",
    task.material_code ??"",
    task.material_name ??"",
    task.from_bin_code ??"",
    task.status,
    task.warehouse_code ??"",
  ]
    .join("")
    .toLowerCase()
    .includes(normalized);
}

export function IssueExecutionSection({
  tasks,
  working,
  canConfirm = false,
  embedded = true,
  onConfirmTask,
  onViewChange,
}) {
  const [search, setSearch] = useState("");
  const [view, setView] = useState("list");
  const [selectedTask, setSelectedTask] = useState(null);

  const pickTasks = useMemo(
    () => {
      const safeTasks = Array.isArray(tasks) ? tasks : [];
      return [...safeTasks]
        .filter((task) => task?.task_type ==="PICK")
        .filter((task) => matchesTaskSearch(task, search))
        .sort((left, right) => (left?.task_no ??"").localeCompare(right?.task_no ??""));
    },
    [search, tasks],
  );

  useEffect(() => {
    onViewChange?.(
      view,
      view ==="detail" ? (selectedTask?.task_no ?? null) : null,
    );
  }, [onViewChange, selectedTask?.task_no, view]);

  function backToList() {
    setView("list");
    setSelectedTask(null);
  }

  function openTask(task) {
    setSelectedTask(task);
    setView("detail");
  }

  if (view ==="detail" && selectedTask) {
    return (
      <div className="flex min-h-0 flex-1 flex-col gap-4">
        <IssuePickConfirmPanel
          task={selectedTask}
          working={working}
          canConfirm={canConfirm}
          onConfirmTask={onConfirmTask}
          onBack={backToList}
        />
      </div>
    );
  }

  const listPanel = (
    <AdminDataTable
      className="min-h-[20rem] flex-1"
      contentClassName="flex min-h-0 flex-1 flex-col"
    >
      <div className="flex flex-wrap items-center gap-3 border-b border-border/60 px-4 py-3">
        <div className="relative min-w-[14rem] flex-1">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground/70"
            aria-hidden
          />
          <Input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search by Task, Document, Material Code, Source bin, Status..."
            className="h-9 border-border/60 bg-background pl-9 text-sm shadow-none"
          />
        </div>
        <span className="hidden text-xs font-medium text-muted-foreground sm:inline">
          {pickTasks.length} pick tasks
        </span>
      </div>
      <Table>
        <TableHeader>
          <AdminTableHeaderRow>
            <AdminTableHeadCell className="w-14">Sr. No.</AdminTableHeadCell>
            <AdminTableHeadCell>Task</AdminTableHeadCell>
            <AdminTableHeadCell>Document</AdminTableHeadCell>
            <AdminTableHeadCell>Material Code</AdminTableHeadCell>
            <AdminTableHeadCell>Source bin</AdminTableHeadCell>
            <AdminTableHeadCell>Qty</AdminTableHeadCell>
            <AdminTableHeadCell>Status</AdminTableHeadCell>
            <AdminTableHeadCell>Action</AdminTableHeadCell>
          </AdminTableHeaderRow>
        </TableHeader>
        <TableBody>
          {pickTasks.length ? (
            pickTasks.map((task, idx) => (
              <AdminTableBodyRow key={task.id} interactive={false}>
                <AdminTableCell className={cn(compactCellClass, "w-14 font-mono text-xs text-muted-foreground")}>
                  {idx + 1}
                </AdminTableCell>
                <AdminTableCell className={cn(compactCellClass,"text-sm font-medium text-slate-900 dark:text-slate-100")}>
                  {task.task_no}
                </AdminTableCell>
                <AdminTableCell className={cn(compactCellClass,"text-sm font-medium text-slate-900 dark:text-slate-100")}>
                  {task.document_no ??"—"}
                </AdminTableCell>
                <AdminTableCell className={compactCellClass}>
                  <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                    {task.material_code ??"—"}
                  </div>
                  <div className="truncate text-xs text-slate-400">
                    {task.material_name ??""}
                  </div>
                </AdminTableCell>
                <AdminTableCell className={cn(compactCellClass,"text-sm font-medium text-slate-900 dark:text-slate-100")}>
                  {task.from_bin_code ??"—"}
                </AdminTableCell>
                <AdminTableCell
                  className={cn(compactCellClass,"tabular-nums text-sm font-medium text-slate-900 dark:text-slate-100")}
                >
                  {task.planned_qty} {task.uom}
                </AdminTableCell>
                <AdminTableCell className={compactCellClass}>
                  <AdminPillBadge tone="info">
                    {normalizeStatus(task.status)}
                  </AdminPillBadge>
                </AdminTableCell>
                <AdminTableCell
                  className={cn(
                    compactCellClass,"w-16",
                  )}
                >
                  <Button
                    type="button"
                    variant="outline"
                    size="xs"
                    className="h-7 text-xs"
                    onClick={(e) => {
                      e.stopPropagation();
                      void openTask(task);
                    }}
                  >
                    Details
                  </Button>
                </AdminTableCell>
              </AdminTableBodyRow>
            ))
          ) : (
            <AdminTableEmptyRow colSpan={8}>
              {tasks.length
                ?"No matching pick tasks."
                :"No issue pick tasks yet. Create an issue document from an order or reservation, then generate pick tasks."}
            </AdminTableEmptyRow>
          )}
        </TableBody>
      </Table>
    </AdminDataTable>
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      {embedded ? (
        listPanel
      ) : (
        <div className="flex min-h-0 flex-1 flex-col">{listPanel}</div>
      )}
    </div>
  );
}
