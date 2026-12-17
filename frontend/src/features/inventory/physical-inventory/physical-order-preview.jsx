import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { DetailPageHeader, AdminPanel, AdminTableCell, AdminTableHeadCell, AdminTableHeaderRow, AdminTableEmptyRow } from "@/components/layout/admin-ui";
import { Table, TableBody, TableHeader } from "@/components/ui/table";
import { PageLoader } from "@/components/ui/page-loader";
import { formatDateTime } from "@/pages/workspace/workspace-shared";

export function PhysicalOrderPreview({ order, onBack }) {
  const [detail, setDetail] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    setDetail(null);
    setError("");
    api.get(`/warehouse/physical-scan/sessions/${order.id}`, { auth: true }).then(
      (result) => { if (active) setDetail(result); },
      () => { if (active) setError("Unable to load inventory order. Go back and try again."); },
    );
    return () => { active = false; };
  }, [order.id]);
  const data = detail || order;
  return <div className="flex min-w-0 flex-col gap-4">
    <DetailPageHeader title={data.session_no} onBack={onBack} />
    {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : !detail ? <PageLoader /> : <>
      <AdminPanel title="Inventory Order Details">
        <dl className="grid gap-4 p-4 text-sm sm:grid-cols-2 lg:grid-cols-3">
          {[
            ["PI No.", data.session_no], ["Status", data.status === "IN_PROGRESS" ? "Draft" : data.status],
            ["Warehouse", data.warehouse_code], ["Plant", data.plant_code],
            ["Storage Location", data.storage_location_code || "All Storage Locations"],
            ["Created", formatDateTime(data.started_at || data.created_at)],
            ["Completed", data.completed_at ? formatDateTime(data.completed_at) : "—"],
            ["Line Items", data.lines.length], ["Remark", data.remarks],
          ].map(([label, value]) => <div key={label}><dt className="mb-1 text-xs font-medium text-muted-foreground">{label}</dt><dd>{value ?? "—"}</dd></div>)}
        </dl>
      </AdminPanel>
      <AdminPanel title="Assigned Bins">
        <div className="flex flex-wrap gap-2 p-4 text-xs">{data.assigned_bins?.length ? data.assigned_bins.map(bin => <span key={bin} className="rounded-md border border-border px-2 py-1">{bin}</span>) : "All Bins in Scope"}</div>
      </AdminPanel>
      <AdminPanel title="Counted Materials" contentClassName="overflow-x-auto p-0">
        <Table><TableHeader><AdminTableHeaderRow>
          {["Sr. No.", "Bin", "Material Code", "Material Name", "Serial No.", "Counted Qty.", "UOM", "Scanned At"].map(label => <AdminTableHeadCell key={label}>{label}</AdminTableHeadCell>)}
        </AdminTableHeaderRow></TableHeader><TableBody>
          {data.lines.length ? data.lines.map((line, index) => <tr key={line.id} className="border-b border-border/60">
            {[index + 1, line.bin_code, line.material_code, line.material_name, line.serial_number, line.quantity, line.uom, line.scanned_at ? formatDateTime(line.scanned_at) : "—"].map((value, column) => <AdminTableCell key={column}>{value ?? "—"}</AdminTableCell>)}
          </tr>) : <AdminTableEmptyRow colSpan={8}>No materials counted yet.</AdminTableEmptyRow>}
        </TableBody></Table>
      </AdminPanel>
    </>}
  </div>;
}
