import { Button } from "@/components/ui/button";
import { formatDateTime, StatusBadge } from "./workspace-shared";

export function DraftTransactionsSection({ drafts, onResumeDraft }) {
  if (!Array.isArray(drafts) || drafts.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-border bg-card p-8 text-center text-sm text-muted-foreground">
        No Draft Transactions Found
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-card">
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-border text-sm">
          <thead className="bg-muted/40 text-left font-bold text-black dark:text-white">
            <tr>
              <th className="px-4 py-3 font-medium w-14">Sr. No.</th>
              <th className="px-4 py-3 font-medium">Transaction Type</th>
              <th className="px-4 py-3 font-medium">Reference Number</th>
              <th className="px-4 py-3 font-medium">Material Code</th>
              <th className="px-4 py-3 font-medium">Current Step</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 font-medium">Last Updated</th>
              <th className="px-4 py-3 font-medium text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {drafts.map((draft, idx) => {
              const txType = draft.transactionType || draft.transaction_type || "Draft";
              const refNo = draft.referenceNumber || draft.source_bin_code || draft.gr_number || String(draft.id);
              const mat = draft.material || draft.material_code || "—";
              const step = draft.currentStep || draft.current_step || "Process Saved";
              const stat = draft.status || "DRAFT";
              const updated = draft.updatedAt || draft.updated_at;

              return (
                <tr key={draft.id}>
                  <td className="px-4 py-3 w-14 font-mono text-xs text-muted-foreground">
                    {idx + 1}
                  </td>
                  <td className="px-4 py-3">{txType}</td>
                  <td className="px-4 py-3">{refNo}</td>
                  <td className="px-4 py-3">{mat}</td>
                  <td className="px-4 py-3">{step}</td>
                  <td className="px-4 py-3"><StatusBadge status={stat} /></td>
                  <td className="px-4 py-3">{updated ? formatDateTime(updated) : "—"}</td>
                  <td className="px-4 py-3 text-right">
                    <Button type="button" size="sm" onClick={() => onResumeDraft?.(draft)}>
                      Resume
                    </Button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
