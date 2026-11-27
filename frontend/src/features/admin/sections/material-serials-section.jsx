import { useEffect, useMemo, useState } from"react";
import { Boxes, MapPin, QrCode, RefreshCw, Search, ShieldCheck, Tag } from"lucide-react";
import { KpiCard, KpiGrid } from"@/components/dashboard/dashboard-kpi";
import { AdminDataTable, AdminTableBodyRow, AdminTablePagination } from "@/components/layout/list-page-ui";
import {
  AdminStatusBadge,
  AdminTableCell,
  AdminTableEmptyRow,
  AdminTableHeadCell,
  AdminTableHeaderRow,
} from"@/components/layout/admin-ui";
import { Button } from"@/components/ui/button";
import { PageLoader } from"@/components/ui/page-loader";
import { Input } from"@/components/ui/input";
import { Table, TableBody, TableHeader } from"@/components/ui/table";
import { loadMaterialSerials } from"../api/admin-portal-api";
import { MasterEntityQrAction } from"../components/master-entity-qr-action";
import { MasterEntityQrDialog } from"../components/master-entity-qr-dialog";

const compactCellClass ="py-2.5";

function formatDate(value) {
  if (!value) return"—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  const day = String(date.getDate()).padStart(2,"0");
  const month = String(date.getMonth() + 1).padStart(2,"0");
  const year = date.getFullYear();
  const hours = String(date.getHours()).padStart(2,"0");
  const minutes = String(date.getMinutes()).padStart(2,"0");
  return `${day}/${month}/${year} ${hours}:${minutes}`;
}

export function MaterialSerialsSection() {
  const [serials, setSerials] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const pageSize = 10;
  const [qrTarget, setQrTarget] = useState(null);

  useEffect(() => {
    setPage(1);
  }, [search]);

  async function fetchSerials() {
    setLoading(true);
    try {
      const data = await loadMaterialSerials({ limit: 500 });
      setSerials(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error("Failed to load material serials:", err);
      setSerials([]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void fetchSerials();
  }, []);

  const normalizedSearch = search.trim().toLowerCase();

  const filteredSerials = useMemo(
    () =>
      serials.filter((s) => {
        if (!normalizedSearch) return true;
        return (
          (s.serial_no ||"").toLowerCase().includes(normalizedSearch) ||
          (s.material_code ||"").toLowerCase().includes(normalizedSearch) ||
          (s.material_name ||"").toLowerCase().includes(normalizedSearch) ||
          (s.current_bin_code ||"").toLowerCase().includes(normalizedSearch) ||
          (s.document_no ||"").toLowerCase().includes(normalizedSearch) ||
          (s.status ||"").toLowerCase().includes(normalizedSearch)
        );
      }),
    [normalizedSearch, serials],
  );

  const totalPages = Math.max(1, Math.ceil(filteredSerials.length / pageSize));
  const paginatedSerials = useMemo(() => {
    return filteredSerials.slice((page - 1) * pageSize, page * pageSize);
  }, [filteredSerials, page, pageSize]);

  const storedCount = useMemo(
    () => serials.filter((s) => s.status ==="STORED" || Boolean(s.current_bin_code)).length,
    [serials],
  );

  const pendingCount = useMemo(
    () => serials.filter((s) => s.status ==="ACTIVE" && !s.current_bin_code).length,
    [serials],
  );

  return (
    <div className="space-y-6">
      <KpiGrid className="grid-cols-1 sm:grid-cols-3">
        <KpiCard
          label="Total Serial Numbers"
          value={serials.length.toLocaleString()}
          icon={Tag}
        />
        <KpiCard
          label="Stored in Bins"
          value={storedCount.toLocaleString()}
          icon={Boxes}
        />
        <KpiCard
          label="Awaiting PutAway"
          value={pendingCount.toLocaleString()}
          icon={MapPin}
        />
      </KpiGrid>

      <AdminDataTable
        title="Material Serial Master Table"
        description="View all tracked serial numbers, assigned material codes, and current bin locations."
      >
        <div className="flex flex-wrap items-center justify-between gap-3 p-4 border-b border-border bg-muted/20">
          <div className="relative flex-1 min-w-[240px] max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by Serial Number, Material Code & Name, Current Bin Location, GR No..."
              className="pl-9 h-9 bg-background"
            />
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs text-muted-foreground font-medium">
              Showing {filteredSerials.length} of {serials.length} serials
            </span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void fetchSerials()}
              disabled={loading}
              className="h-9 gap-1.5"
            >
              <RefreshCw className={`size-3.5 ${loading ?"animate-spin" :""}`} />
              Refresh
            </Button>
          </div>
        </div>

        <Table>
          <TableHeader>
            <AdminTableHeaderRow>
              <AdminTableHeadCell className="w-14">Sr. No.</AdminTableHeadCell>
              <AdminTableHeadCell>Serial Number</AdminTableHeadCell>
              <AdminTableHeadCell>Material Code & Name</AdminTableHeadCell>
              <AdminTableHeadCell>Current Bin Location</AdminTableHeadCell>
              <AdminTableHeadCell>GR No.</AdminTableHeadCell>
              <AdminTableHeadCell>Status</AdminTableHeadCell>
              <AdminTableHeadCell>Created Date</AdminTableHeadCell>
              <AdminTableHeadCell className="!text-left w-[110px]">QR Code</AdminTableHeadCell>
            </AdminTableHeaderRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <AdminTableEmptyRow colSpan={8}>
                <PageLoader className="min-h-32" />
              </AdminTableEmptyRow>
            ) : filteredSerials.length ? (
              paginatedSerials.map((s, idx) => (
                <AdminTableBodyRow key={s.id} interactive={false}>
                  <AdminTableCell className={`${compactCellClass} w-14 font-mono text-xs text-muted-foreground`}>
                    {(page - 1) * pageSize + idx + 1}
                  </AdminTableCell>
                  <AdminTableCell className={compactCellClass}>
                    <div className="flex items-center gap-2">
                      <Tag className="size-3.5 text-primary/70" />
                      <span className="font-semibold text-foreground">
                        {s.serial_no}
                      </span>
                    </div>
                  </AdminTableCell>
                  <AdminTableCell className={compactCellClass}>
                    <div>
                      <div className="font-medium text-foreground">{s.material_code}</div>
                      <div className="text-xs text-muted-foreground">{s.material_name}</div>
                    </div>
                  </AdminTableCell>
                  <AdminTableCell className={compactCellClass}>
                    {s.current_bin_code ? (
                      <span className="inline-flex items-center gap-1 font-semibold text-xs text-primary bg-primary/10 px-2 py-0.5 rounded border border-primary/20">
                        <MapPin className="size-3" />
                        {s.current_bin_code}
                      </span>
                    ) : (
                      <span className="text-xs text-muted-foreground italic">GR receiving area</span>
                    )}
                  </AdminTableCell>
                  <AdminTableCell className={compactCellClass}>
                    <span className="text-xs text-foreground">
                      {s.document_no ||"—"}
                    </span>
                  </AdminTableCell>
                  <AdminTableCell className={compactCellClass}>
                    <AdminStatusBadge active={s.status ==="STORED" || s.status ==="ACTIVE"} />
                    <span className="ml-1.5 text-xs text-muted-foreground">
                      {s.status}
                    </span>
                  </AdminTableCell>
                  <AdminTableCell className={`${compactCellClass} text-xs text-muted-foreground`}>
                    {formatDate(s.created_at)}
                  </AdminTableCell>
                  <AdminTableCell className={`${compactCellClass} text-left`}>
                    <MasterEntityQrAction
                      type="SERIAL"
                      code={s.serial_no}
                      payload={{
                        entityType:"SERIAL",
                        serialNo: s.serial_no,
                        materialCode: s.material_code,
                        materialName: s.material_name,
                        currentBin: s.current_bin_code,
                      }}
                      onOpen={setQrTarget}
                    />
                  </AdminTableCell>
                </AdminTableBodyRow>
              ))
            ) : (
              <AdminTableEmptyRow colSpan={8}>
                {serials.length
                  ?"No serial numbers match your search."
                  :"No serial numbers found."}
              </AdminTableEmptyRow>
            )}
          </TableBody>
        </Table>
        <AdminTablePagination
          page={page}
          totalPages={totalPages}
          total={filteredSerials.length}
          pageSize={pageSize}
          onPageChange={setPage}
        />
      </AdminDataTable>

      <MasterEntityQrDialog
        target={qrTarget}
        onOpenChange={(open) => {
          if (!open) {
            setQrTarget(null);
          }
        }}
      />
    </div>
  );
}
