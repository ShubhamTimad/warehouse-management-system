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
          <thead className="bg-muted/40 text-left">
            <tr>
              <th className="px-4 py-3 font-medium">Transaction Type</th>
              <th className="px-4 py-3 font-medium">Reference Number</th>
              <th className="px-4 py-3 font-medium">Material</th>
              <th className="px-4 py-3 font-medium">Current Step</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 font-medium">Last Updated</th>
              <th className="px-4 py-3 font-medium text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {drafts.map((draft) => (
              <tr key={draft.id}>
                <td className="px-4 py-3">{draft.transactionType}</td>
                <td className="px-4 py-3">{draft.referenceNumber}</td>
                <td className="px-4 py-3">{draft.material || "—"}</td>
                <td className="px-4 py-3">{draft.currentStep}</td>
                <td className="px-4 py-3"><StatusBadge status={draft.status} /></td>
                <td className="px-4 py-3">{formatDateTime(draft.updatedAt)}</td>
                <td className="px-4 py-3 text-right">
                  <Button type="button" size="sm" onClick={() => onResumeDraft?.(draft)}>
                    Resume
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
