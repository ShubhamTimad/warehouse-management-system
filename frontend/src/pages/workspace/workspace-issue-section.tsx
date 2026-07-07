import type { WarehouseDocumentPublic, WarehouseTaskPublic } from "../../types/api";
import { WorkspaceSplitPanel } from "@/components/layout/workspace-split-panel";
import { normalizeStatus, StatusBadge } from "./workspace-shared";

interface WorkspaceIssueSectionProps {
  activePage: "issue-documents" | "issue-execution";
  activeIssueTask: WarehouseTaskPublic | null;
  canConfirmTasks: boolean;
  issueConfirmQty: string;
  issueDocuments: WarehouseDocumentPublic[];
  issueExecutionTasks: WarehouseTaskPublic[];
  issueStorageUnitId: string;
  selectedIssueDocument: WarehouseDocumentPublic | null;
  taskDueAt: string;
  taskPriority: string;
  working: string | null;
  onConfirmIssueTask: () => void;
  onCreateTasks: () => void;
  onIssueConfirmQtyChange: (value: string) => void;
  onIssueStorageUnitIdChange: (value: string) => void;
  onSelectIssueDocument: (document: WarehouseDocumentPublic) => void;
  onSelectIssueTask: (task: WarehouseTaskPublic) => void;
  onTaskDueAtChange: (value: string) => void;
  onTaskPriorityChange: (value: string) => void;
}

export function WorkspaceIssueSection({
  activePage,
  activeIssueTask,
  canConfirmTasks,
  issueConfirmQty,
  issueDocuments,
  issueExecutionTasks,
  issueStorageUnitId,
  selectedIssueDocument,
  taskDueAt,
  taskPriority,
  working,
  onConfirmIssueTask,
  onCreateTasks,
  onIssueConfirmQtyChange,
  onIssueStorageUnitIdChange,
  onSelectIssueDocument,
  onSelectIssueTask,
  onTaskDueAtChange,
  onTaskPriorityChange,
}: WorkspaceIssueSectionProps) {
  return (
    <div className="desktop-stack">
      {activePage === "issue-documents" ? (
        <article className="desktop-panel">
          <div className="panel-head">
            <div>
              <h3>Issue Process</h3>
              <p className="muted-copy">Create and dispatch warehouse issue tasks from order or reservation demand.</p>
            </div>
            <span className="table-caption">Issue document board</span>
          </div>

          <WorkspaceSplitPanel
            panelLabel="Task builder"
            main={
              <div className="data-table">
                <table>
                  <thead>
                    <tr>
                      <th>Type</th>
                      <th>Document</th>
                      <th>Warehouse</th>
                      <th>Reference</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {issueDocuments.map((document) => (
                      <tr
                        key={document.id}
                        className={selectedIssueDocument?.id === document.id ? "selected-row" : ""}
                        onClick={() => onSelectIssueDocument(document)}
                      >
                        <td>{document.document_type}</td>
                        <td>{document.document_no}</td>
                        <td>{document.warehouse_code ?? "-"}</td>
                        <td>{document.external_reference_no ?? "-"}</td>
                        <td>
                          <StatusBadge status={document.status} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            }
            panel={
              <>
                <div className="drawer-hero">
                  <span>Issue Task Builder</span>
                  <strong>{selectedIssueDocument?.document_no ?? "Select a document"}</strong>
                  <p>Create issue execution tasks directly from the selected warehouse demand document.</p>
                </div>

                {selectedIssueDocument ? (
                  <div className="detail-stack">
                    <div className="kv-grid">
                      <div>
                        <span>Type</span>
                        <strong>{selectedIssueDocument.document_type}</strong>
                      </div>
                      <div>
                        <span>Status</span>
                        <strong>{normalizeStatus(selectedIssueDocument.status)}</strong>
                      </div>
                      <div>
                        <span>Warehouse</span>
                        <strong>{selectedIssueDocument.warehouse_code ?? "-"}</strong>
                      </div>
                      <div>
                        <span>Reference</span>
                        <strong>{selectedIssueDocument.external_reference_no ?? "-"}</strong>
                      </div>
                    </div>
                    <div className="form-grid">
                      <label>
                        <span>Priority</span>
                        <select value={taskPriority} onChange={(event) => onTaskPriorityChange(event.target.value)}>
                          <option value="LOW">LOW</option>
                          <option value="MEDIUM">MEDIUM</option>
                          <option value="HIGH">HIGH</option>
                        </select>
                      </label>
                      <label>
                        <span>Due At</span>
                        <input
                          type="datetime-local"
                          value={taskDueAt}
                          onChange={(event) => onTaskDueAtChange(event.target.value)}
                        />
                      </label>
                    </div>
                    {!canConfirmTasks ? (
                      <div className="inline-note">
                        This user can review issue documents but does not have `warehouse_ops.tasks.confirm` permission
                        to create tasks.
                      </div>
                    ) : null}
                    <div className="action-row">
                      <button
                        type="button"
                        className="primary-button"
                        onClick={onCreateTasks}
                        disabled={working === "create-tasks" || !canConfirmTasks}
                      >
                        {working === "create-tasks" ? "Creating..." : "Create Issue Tasks"}
                      </button>
                    </div>
                  </div>
                ) : (
                  <p className="muted-copy">Select an order or reservation document to open the task builder.</p>
                )}
              </>
            }
          />
        </article>
      ) : null}

      {activePage === "issue-execution" ? (
        <article className="desktop-panel">
              <div className="panel-head">
                <div>
                  <h3>Issue Execution</h3>
                  <p className="muted-copy">Confirm picks from source bins using a desktop operator drawer.</p>
                </div>
            <span className="table-caption">{issueExecutionTasks.length} execution tasks</span>
          </div>

          <WorkspaceSplitPanel
            panelLabel="Confirmation"
            main={
              <div className="data-table">
                <table>
                  <thead>
                    <tr>
                      <th>Task</th>
                      <th>Type</th>
                      <th>Material</th>
                      <th>Source Bin</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {issueExecutionTasks.map((task) => (
                      <tr
                        key={task.id}
                        className={activeIssueTask?.id === task.id ? "selected-row" : ""}
                        onClick={() => onSelectIssueTask(task)}
                      >
                        <td>{task.task_no}</td>
                        <td>{task.task_type}</td>
                        <td>{task.material_code ?? "-"}</td>
                        <td>{task.from_bin_code ?? "Not assigned"}</td>
                        <td>
                          <StatusBadge status={task.status} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            }
            panel={
              <>
                <div className="drawer-hero">
                  <span>Issue Confirmation</span>
                  <strong>{activeIssueTask?.task_no ?? "Select a task"}</strong>
                  <p>Confirm picked quantity and storage unit details for the selected issue task.</p>
                </div>

                {activeIssueTask ? (
                  <div className="detail-stack">
                    <div className="kv-grid">
                      <div>
                        <span>Source Bin</span>
                        <strong>{activeIssueTask.from_bin_code ?? "Not assigned"}</strong>
                      </div>
                      <div>
                        <span>Planned Quantity</span>
                        <strong>
                          {activeIssueTask.planned_qty} {activeIssueTask.uom}
                        </strong>
                      </div>
                      <div>
                        <span>Material</span>
                        <strong>{activeIssueTask.material_code ?? "-"}</strong>
                      </div>
                      <div>
                        <span>Priority</span>
                        <strong>{activeIssueTask.priority}</strong>
                      </div>
                    </div>
                    <div className="form-grid">
                      <label>
                        <span>Confirmed Quantity</span>
                        <input
                          type="number"
                          min={0}
                          value={issueConfirmQty}
                          onChange={(event) => onIssueConfirmQtyChange(event.target.value)}
                        />
                      </label>
                      <label>
                        <span>Storage Unit ID</span>
                        <input
                          value={issueStorageUnitId}
                          onChange={(event) => onIssueStorageUnitIdChange(event.target.value)}
                          placeholder="Optional storage unit UUID"
                        />
                      </label>
                    </div>
                    {!canConfirmTasks ? (
                      <div className="inline-note">
                        This user can view the issue task queue but does not have `warehouse_ops.tasks.confirm`
                        permission.
                      </div>
                    ) : null}
                    <div className="action-row">
                      <button
                        type="button"
                        className="primary-button"
                        onClick={onConfirmIssueTask}
                        disabled={working === "confirm-issue" || !canConfirmTasks}
                      >
                        {working === "confirm-issue" ? "Confirming..." : "Confirm Issue"}
                      </button>
                    </div>
                  </div>
                ) : (
                  <p className="muted-copy">Select an execution task to open the confirmation drawer.</p>
                )}
              </>
            }
          />
        </article>
      ) : null}
    </div>
  );
}
