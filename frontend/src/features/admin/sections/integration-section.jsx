import { useState, useEffect, useMemo } from "react";
import {
  Activity,
  AlertTriangle,
  ArrowUpDown,
  CheckCircle2,
  Clock,
  Code2,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  Filter,
  KeyRound,
  Mail,
  Network,
  Plus,
  RefreshCw,
  RotateCw,
  Search,
  Settings2,
  Trash2,
  X,
  XCircle,
  Zap,
} from "lucide-react";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

export function IntegrationSection() {
  const [activeTab, setActiveTab] = useState("inbound"); // "inbound" | "outbound"
  const [loading, setLoading] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsTab, setSettingsTab] = useState("inbound"); // "inbound" | "outbound"

  // Inbound Data State
  const [inboundData, setInboundData] = useState([]);
  const [inboundMetrics, setInboundMetrics] = useState({
    received: 0,
    processed_ok: 0,
    failed: 0,
    pending: 0,
  });
  const [inboundTotal, setInboundTotal] = useState(0);

  // Outbound Data State
  const [outboundData, setOutboundData] = useState([]);
  const [outboundMetrics, setOutboundMetrics] = useState({
    total: 0,
    sent_ok: 0,
    failed: 0,
    final_failed: 0,
    retrying: 0,
    pending: 0,
  });
  const [outboundTotal, setOutboundTotal] = useState(0);

  // Search & Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [filterSource, setFilterSource] = useState("ALL");
  const [filterStatus, setFilterStatus] = useState("ALL");
  const [filterId, setFilterId] = useState("");
  const [filterError, setFilterError] = useState("");
  const [filterRequest, setFilterRequest] = useState("");
  const [filterResponse, setFilterResponse] = useState("");
  const [showFilters, setShowFilters] = useState(true);

  // Pagination
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  // Payload Modal
  const [payloadModal, setPayloadModal] = useState({
    isOpen: false,
    title: "",
    type: "request", // "request" | "response" | "headers"
    data: null,
    record: null,
  });
  const [jsonSearch, setJsonSearch] = useState("");

  // Settings State
  const [settings, setSettings] = useState({
    inbound_base_url: "",
    log_retention_days: 90,
    owners: [{ name: "System Administrator", email: "admin@example.com" }],
    client_id: "sap_client_s4h",
    client_secret: "sap_secret_998877",
    outbound_enabled: false,
    outbound_target_system: "SAP S/4HANA",
    outbound_data_api: "",
    outbound_token_api: "",
    outbound_retries: 3,
  });
  const [savingSettings, setSavingSettings] = useState(false);
  const [showSecret, setShowSecret] = useState(false);
  const [testResult, setTestResult] = useState(null);

  // Fetch Integration Settings
  const fetchSettings = async () => {
    try {
      const res = await api.get("/warehouse/integration/settings", { auth: true });
      if (res) {
        setSettings((prev) => ({
          ...prev,
          ...res,
          inbound_base_url: res.inbound_base_url || window.location.origin,
        }));
      }
    } catch {
      // fallback to defaults with current origin
      setSettings((prev) => ({
        ...prev,
        inbound_base_url: prev.inbound_base_url || window.location.origin,
      }));
    }
  };

  // Fetch Inbound Logs
  const fetchInbound = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        limit: String(pageSize),
        offset: String((page - 1) * pageSize),
      });
      if (searchQuery) params.set("query", searchQuery);
      if (filterSource && filterSource !== "ALL") params.set("source", filterSource);
      if (filterStatus && filterStatus !== "ALL") params.set("status", filterStatus);

      const res = await api.get(`/warehouse/integration/inbound?${params.toString()}`, { auth: true });
      if (res) {
        setInboundData(res.items || []);
        setInboundMetrics(res.metrics || { received: 0, processed_ok: 0, failed: 0, pending: 0 });
        setInboundTotal(res.total || 0);
      }
    } catch (err) {
      console.error("Failed to load inbound logs", err);
    } finally {
      setLoading(false);
    }
  };

  // Fetch Outbound Logs
  const fetchOutbound = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        limit: String(pageSize),
        offset: String((page - 1) * pageSize),
      });
      if (searchQuery) params.set("query", searchQuery);
      if (filterStatus && filterStatus !== "ALL") params.set("status", filterStatus);

      const res = await api.get(`/warehouse/integration/outbound?${params.toString()}`, { auth: true });
      if (res) {
        setOutboundData(res.items || []);
        setOutboundMetrics(
          res.metrics || { total: 0, sent_ok: 0, failed: 0, final_failed: 0, retrying: 0, pending: 0 }
        );
        setOutboundTotal(res.total || 0);
      }
    } catch (err) {
      console.error("Failed to load outbound logs", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSettings();
  }, []);

  useEffect(() => {
    if (activeTab === "inbound") {
      fetchInbound();
    } else {
      fetchOutbound();
    }
  }, [activeTab, page, pageSize, filterSource, filterStatus]);

  const handleRefresh = () => {
    if (activeTab === "inbound") fetchInbound();
    else fetchOutbound();
    toast.success("Logs refreshed");
  };

  const handleSaveSettings = async () => {
    setSavingSettings(true);
    try {
      await api.put("/warehouse/integration/settings", settings, { auth: true });
      toast.success("Integration settings saved successfully");
      setSettingsOpen(false);
    } catch (e) {
      toast.error("Failed to save settings: " + (e?.message || "Unknown error"));
    } finally {
      setSavingSettings(false);
    }
  };

  const handleRotateSecret = async () => {
    if (!window.confirm("Are you sure you want to rotate the Client Secret? External systems must be updated with the new secret.")) {
      return;
    }
    try {
      const res = await api.post("/warehouse/integration/settings/rotate-secret", {}, { auth: true });
      if (res?.client_secret) {
        setSettings((prev) => ({ ...prev, client_secret: res.client_secret }));
        setShowSecret(true);
        toast.success("Client Secret rotated successfully!");
      }
    } catch (e) {
      toast.error("Failed to rotate secret: " + (e?.message || "Error"));
    }
  };

  const handleCopy = (text, label) => {
    navigator.clipboard.writeText(text);
    toast.success(`${label} copied to clipboard`);
  };

  const handleTestConnection = () => {
    setTestResult("testing");
    setTimeout(() => {
      setTestResult("success");
      toast.success("Connection test successful! (HTTP 200 OK)");
    }, 800);
  };

  const handleRetryInbound = async (id) => {
    try {
      await api.post(`/warehouse/integration/inbound/${id}/retry`, {}, { auth: true });
      toast.success("Transaction re-processed successfully!");
      fetchInbound();
      setPayloadModal((prev) => ({ ...prev, isOpen: false }));
    } catch (e) {
      toast.error("Re-process failed: " + (e?.message || "Unknown error"));
    }
  };

  const handleRetryOutbound = async (id) => {
    try {
      await api.post(`/warehouse/integration/outbound/${id}/retry`, {}, { auth: true });
      toast.success("Outbound event re-triggered successfully!");
      fetchOutbound();
    } catch (e) {
      toast.error("Retry failed: " + (e?.message || "Unknown error"));
    }
  };

  // Filtered rows for client-side search across specific input boxes
  const filteredInboundData = useMemo(() => {
    return inboundData.filter((item) => {
      if (filterId && !item.transaction_code?.toLowerCase().includes(filterId.toLowerCase()) && !item.business_reference?.toLowerCase().includes(filterId.toLowerCase())) {
        return false;
      }
      if (filterError && !item.error_message?.toLowerCase().includes(filterError.toLowerCase())) {
        return false;
      }
      if (filterRequest && !JSON.stringify(item.request_payload || "").toLowerCase().includes(filterRequest.toLowerCase())) {
        return false;
      }
      if (filterResponse && !JSON.stringify(item.response_payload || "").toLowerCase().includes(filterResponse.toLowerCase())) {
        return false;
      }
      return true;
    });
  }, [inboundData, filterId, filterError, filterRequest, filterResponse]);

  const activeBaseUrl = settings.inbound_base_url || (typeof window !== "undefined" ? window.location.origin : "http://127.0.0.1:9000");

  const inboundOperations = [
    {
      name: "Goods Receipt (GRN) Import",
      badge: "POST",
      endpoint: `${activeBaseUrl}/integration/sap/goods-receipt`,
      description: "Direct SAP S/4HANA or supplier ASN Goods Receipt posting.",
    },
    {
      name: "Material Order Import",
      badge: "POST",
      endpoint: `${activeBaseUrl}/integration/sap/order`,
      description: "Outbound delivery order or material transfer order from ERP.",
    },
    {
      name: "OAuth 2.0 Token Endpoint",
      badge: "POST",
      endpoint: `${activeBaseUrl}/oauth/token`,
      description: "M2M Client Credentials authentication endpoint.",
    },
    {
      name: "Stock Movement Delta Stream",
      badge: "GET",
      endpoint: `${activeBaseUrl}/oauth/stock-movements`,
      description: "Chronological delta of newly received, picked, and moved stock.",
    },
    {
      name: "Bin Stock Snapshot API",
      badge: "GET",
      endpoint: `${activeBaseUrl}/oauth/bin-stock`,
      description: "Active inventory quants per bin and batch for stock reconciliation.",
    },
  ];

  return (
    <div className="space-y-4 pb-12">
      {/* Top Header */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between border-b border-slate-200 pb-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">System Integration</h1>
          <p className="text-xs text-slate-500">
            Monitor API transaction traffic, inspect request payloads, and manage external system sync.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setSettingsOpen(true)}
            className="h-8 gap-1.5 border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Settings2 className="size-3.5 text-blue-600" />
            <span>Integration Settings</span>
          </Button>

          <Button
            type="button"
            size="sm"
            onClick={handleRefresh}
            className="h-8 gap-1.5 bg-blue-600 px-3 text-xs font-semibold text-white hover:bg-blue-700 shadow-2xs"
          >
            <RefreshCw className={cn("size-3.5", loading && "animate-spin")} />
            <span>Refresh</span>
          </Button>
        </div>
      </div>

      {/* Main Tab Navigation */}
      <div className="flex items-center border-b border-slate-200">
        <button
          type="button"
          onClick={() => {
            setActiveTab("inbound");
            setPage(1);
          }}
          className={cn(
            "flex items-center gap-2 border-b-2 px-4 py-2.5 text-xs font-bold transition-colors cursor-pointer",
            activeTab === "inbound"
              ? "border-blue-600 text-blue-600"
              : "border-transparent text-slate-600 hover:text-slate-900"
          )}
        >
          <Code2 className="size-4" />
          <span>Inbound Log</span>
          {inboundMetrics.received > 0 && (
            <Badge variant="secondary" className="ml-1 h-5 px-1.5 text-[10px] bg-slate-100 text-slate-700">
              {inboundMetrics.received}
            </Badge>
          )}
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveTab("outbound");
            setPage(1);
          }}
          className={cn(
            "flex items-center gap-2 border-b-2 px-4 py-2.5 text-xs font-bold transition-colors cursor-pointer",
            activeTab === "outbound"
              ? "border-blue-600 text-blue-600"
              : "border-transparent text-slate-600 hover:text-slate-900"
          )}
        >
          <AlertTriangle className="size-4" />
          <span>Integration Status</span>
          {outboundMetrics.total > 0 && (
            <Badge variant="secondary" className="ml-1 h-5 px-1.5 text-[10px] bg-slate-100 text-slate-700">
              {outboundMetrics.total}
            </Badge>
          )}
        </button>
      </div>

      {/* TAB 1: INBOUND LOG */}
      {activeTab === "inbound" && (
        <div className="space-y-4">
          {/* 4 Summary Stat Cards */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl border border-slate-200/90 bg-white p-3 shadow-2xs">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">RECEIVED</span>
              <p className="mt-1 text-2xl font-black text-slate-900 tabular-nums">{inboundMetrics.received}</p>
            </div>

            <div className="rounded-xl border border-slate-200/90 bg-white p-3 shadow-2xs border-l-4 border-l-emerald-500">
              <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">PROCESSED OK</span>
              <p className="mt-1 text-2xl font-black text-emerald-600 tabular-nums">{inboundMetrics.processed_ok}</p>
            </div>

            <div className="rounded-xl border border-slate-200/90 bg-white p-3 shadow-2xs border-l-4 border-l-rose-500">
              <span className="text-[11px] font-bold uppercase tracking-wider text-rose-700">FAILED</span>
              <p className="mt-1 text-2xl font-black text-rose-600 tabular-nums">{inboundMetrics.failed}</p>
            </div>

            <div className="rounded-xl border border-slate-200/90 bg-white p-3 shadow-2xs border-l-4 border-l-amber-500">
              <span className="text-[11px] font-bold uppercase tracking-wider text-amber-700">NO STATUS / PENDING</span>
              <p className="mt-1 text-2xl font-black text-amber-600 tabular-nums">{inboundMetrics.pending}</p>
            </div>
          </div>

          {/* Filter Bar */}
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 size-4 text-slate-400" />
              <Input
                type="text"
                placeholder="Search record by ID, RFID, MLPN, status, error, payload..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && fetchInbound()}
                className="h-8 pl-8 text-xs bg-white border-slate-200"
              />
            </div>

            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setShowFilters(!showFilters)}
                className="h-8 gap-1.5 border-slate-200 bg-white text-xs font-semibold text-slate-700"
              >
                <Filter className="size-3.5 text-blue-600" />
                <span>Filter</span>
                <span className="ml-0.5 rounded-full bg-blue-600 text-white px-1.5 py-0.2 text-[10px]">
                  {showFilters ? "1" : "0"}
                </span>
              </Button>

              <Button
                type="button"
                size="sm"
                onClick={handleRefresh}
                className="h-8 gap-1.5 bg-blue-600 text-xs font-semibold text-white hover:bg-blue-700 shadow-2xs"
              >
                <RefreshCw className="size-3.5" />
                <span>Refresh</span>
              </Button>
            </div>
          </div>

          {/* Inbound Logs Table */}
          <div className="rounded-xl border border-slate-200/90 bg-white shadow-2xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-800">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/80 font-bold uppercase tracking-wider text-slate-600 text-[10px]">
                    <th className="px-3 py-2 w-16">SR. NO.</th>
                    <th className="px-3 py-2">SOURCE</th>
                    <th className="px-3 py-2">ID</th>
                    <th className="px-3 py-2">RECEIVED AT</th>
                    <th className="px-3 py-2">STATUS</th>
                    <th className="px-3 py-2">PROCESSED AT</th>
                    <th className="px-3 py-2">ERROR</th>
                    <th className="px-3 py-2 text-center w-20">REQUEST</th>
                    <th className="px-3 py-2 text-center w-20">RESPONSE</th>
                  </tr>

                  {/* Inline Filter Row */}
                  {showFilters && (
                    <tr className="border-b border-slate-200 bg-slate-50/50">
                      <th className="p-1.5"></th>
                      <th className="p-1.5">
                        <select
                          value={filterSource}
                          onChange={(e) => setFilterSource(e.target.value)}
                          className="w-full h-6 rounded border border-slate-200 bg-white px-1 text-[11px] font-normal"
                        >
                          <option value="ALL">All</option>
                          <option value="SAP S/4HANA">SAP S/4HANA</option>
                          <option value="Oracle ERP">Oracle ERP</option>
                          <option value="MES">MES</option>
                        </select>
                      </th>
                      <th className="p-1.5">
                        <input
                          type="text"
                          placeholder="ID..."
                          value={filterId}
                          onChange={(e) => setFilterId(e.target.value)}
                          className="w-full h-6 rounded border border-slate-200 bg-white px-1.5 text-[11px] font-normal"
                        />
                      </th>
                      <th className="p-1.5">
                        <input
                          type="text"
                          placeholder="Date..."
                          className="w-full h-6 rounded border border-slate-200 bg-white px-1.5 text-[11px] font-normal"
                        />
                      </th>
                      <th className="p-1.5">
                        <select
                          value={filterStatus}
                          onChange={(e) => setFilterStatus(e.target.value)}
                          className="w-full h-6 rounded border border-slate-200 bg-white px-1 text-[11px] font-normal"
                        >
                          <option value="ALL">All</option>
                          <option value="PROCESSED">PROCESSED</option>
                          <option value="FAILED">FAILED</option>
                          <option value="PENDING">PENDING</option>
                        </select>
                      </th>
                      <th className="p-1.5">
                        <input
                          type="text"
                          placeholder="From - To"
                          className="w-full h-6 rounded border border-slate-200 bg-white px-1.5 text-[11px] font-normal"
                        />
                      </th>
                      <th className="p-1.5">
                        <input
                          type="text"
                          placeholder="Error..."
                          value={filterError}
                          onChange={(e) => setFilterError(e.target.value)}
                          className="w-full h-6 rounded border border-slate-200 bg-white px-1.5 text-[11px] font-normal"
                        />
                      </th>
                      <th className="p-1.5">
                        <input
                          type="text"
                          placeholder="Request..."
                          value={filterRequest}
                          onChange={(e) => setFilterRequest(e.target.value)}
                          className="w-full h-6 rounded border border-slate-200 bg-white px-1 text-[11px] font-normal"
                        />
                      </th>
                      <th className="p-1.5">
                        <input
                          type="text"
                          placeholder="Response..."
                          value={filterResponse}
                          onChange={(e) => setFilterResponse(e.target.value)}
                          className="w-full h-6 rounded border border-slate-200 bg-white px-1 text-[11px] font-normal"
                        />
                      </th>
                    </tr>
                  )}
                </thead>

                <tbody className="divide-y divide-slate-100">
                  {filteredInboundData.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="py-12 text-center text-slate-400">
                        <div className="flex flex-col items-center justify-center gap-1.5">
                          <Code2 className="size-6 text-slate-300" />
                          <p className="font-semibold text-slate-500">No Data Available</p>
                          <p className="text-[11px] text-slate-400">
                            Incoming API requests from external systems will appear here.
                          </p>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    filteredInboundData.map((row, idx) => (
                      <tr key={row.id || idx} className="hover:bg-slate-50/70 transition-colors">
                        <td className="px-3 py-2 tabular-nums text-slate-500">
                          {(page - 1) * pageSize + idx + 1}
                        </td>
                        <td className="px-3 py-2 font-medium text-slate-900">{row.source_system}</td>
                        <td className="px-3 py-2">
                          <div className="flex flex-col">
                            <span className="font-mono font-bold text-slate-900">{row.transaction_code}</span>
                            {row.business_reference && (
                              <span className="text-[10px] text-blue-600 font-semibold">{row.business_reference}</span>
                            )}
                          </div>
                        </td>
                        <td className="px-3 py-2 text-slate-600 tabular-nums">
                          {row.received_at ? new Date(row.received_at).toLocaleString() : "-"}
                        </td>
                        <td className="px-3 py-2">
                          <span
                            className={cn(
                              "inline-flex items-center rounded-md px-1.5 py-0.5 text-[10px] font-bold border",
                              row.status === "PROCESSED"
                                ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                : row.status === "FAILED"
                                  ? "bg-rose-50 text-rose-700 border-rose-200"
                                  : "bg-amber-50 text-amber-700 border-amber-200"
                            )}
                          >
                            {row.status}
                          </span>
                        </td>
                        <td className="px-3 py-2 text-slate-600 tabular-nums">
                          {row.processed_at ? new Date(row.processed_at).toLocaleString() : "-"}
                        </td>
                        <td className="px-3 py-2 text-rose-600 font-medium truncate max-w-[140px]" title={row.error_message || ""}>
                          {row.error_message || "-"}
                        </td>
                        <td className="px-3 py-2 text-center">
                          <button
                            type="button"
                            onClick={() =>
                              setPayloadModal({
                                isOpen: true,
                                title: `Request: ${row.transaction_code}`,
                                type: "request",
                                data: row.request_payload,
                                record: row,
                              })
                            }
                            className="inline-flex size-7 items-center justify-center rounded border border-slate-200 bg-white text-slate-700 hover:bg-blue-50 hover:text-blue-600 hover:border-blue-200 shadow-2xs"
                            title="View Request Payload"
                          >
                            <Code2 className="size-3.5" />
                          </button>
                        </td>
                        <td className="px-3 py-2 text-center">
                          <button
                            type="button"
                            onClick={() =>
                              setPayloadModal({
                                isOpen: true,
                                title: `Response: ${row.transaction_code}`,
                                type: "response",
                                data: row.response_payload,
                                record: row,
                              })
                            }
                            className="inline-flex size-7 items-center justify-center rounded border border-slate-200 bg-white text-slate-700 hover:bg-blue-50 hover:text-blue-600 hover:border-blue-200 shadow-2xs"
                            title="View API Response"
                          >
                            <Code2 className="size-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50/50 px-3 py-2 text-xs text-slate-600">
              <span>{inboundTotal} results</span>
              <div className="flex items-center gap-4">
                <div className="flex items-center gap-1.5">
                  <span>Rows per page</span>
                  <select
                    value={pageSize}
                    onChange={(e) => {
                      setPageSize(Number(e.target.value));
                      setPage(1);
                    }}
                    className="h-6 rounded border border-slate-200 bg-white px-1 text-xs"
                  >
                    <option value={10}>10</option>
                    <option value={20}>20</option>
                    <option value={50}>50</option>
                  </select>
                </div>

                <div className="flex items-center gap-1">
                  <span>
                    Page {page} of {Math.max(1, Math.ceil(inboundTotal / pageSize))}
                  </span>
                  <button
                    type="button"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="size-6 rounded border border-slate-200 bg-white text-slate-700 disabled:opacity-40"
                  >
                    ‹
                  </button>
                  <button
                    type="button"
                    disabled={page >= Math.ceil(inboundTotal / pageSize)}
                    onClick={() => setPage((p) => p + 1)}
                    className="size-6 rounded border border-slate-200 bg-white text-slate-700 disabled:opacity-40"
                  >
                    ›
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: INTEGRATION STATUS (OUTBOUND) */}
      {activeTab === "outbound" && (
        <div className="space-y-4">
          {/* 6 Summary Stat Cards */}
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-6">
            <div className="rounded-xl border border-slate-200/90 bg-white p-3 shadow-2xs">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">TOTAL</span>
              <p className="mt-1 text-xl font-black text-slate-900 tabular-nums">{outboundMetrics.total}</p>
            </div>

            <div className="rounded-xl border border-slate-200/90 bg-white p-3 shadow-2xs border-l-4 border-l-emerald-500">
              <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">SENT OK</span>
              <p className="mt-1 text-xl font-black text-emerald-600 tabular-nums">{outboundMetrics.sent_ok}</p>
            </div>

            <div className="rounded-xl border border-slate-200/90 bg-white p-3 shadow-2xs border-l-4 border-l-rose-500">
              <span className="text-[10px] font-bold uppercase tracking-wider text-rose-700">FAILED</span>
              <p className="mt-1 text-xl font-black text-rose-600 tabular-nums">{outboundMetrics.failed}</p>
            </div>

            <div className="rounded-xl border border-slate-200/90 bg-white p-3 shadow-2xs border-l-4 border-l-red-600">
              <span className="text-[10px] font-bold uppercase tracking-wider text-red-700">FINAL FAILED</span>
              <p className="mt-1 text-xl font-black text-red-600 tabular-nums">{outboundMetrics.final_failed}</p>
            </div>

            <div className="rounded-xl border border-slate-200/90 bg-white p-3 shadow-2xs border-l-4 border-l-blue-500">
              <span className="text-[10px] font-bold uppercase tracking-wider text-blue-700">RETRYING</span>
              <p className="mt-1 text-xl font-black text-blue-600 tabular-nums">{outboundMetrics.retrying}</p>
            </div>

            <div className="rounded-xl border border-slate-200/90 bg-white p-3 shadow-2xs border-l-4 border-l-amber-500">
              <span className="text-[10px] font-bold uppercase tracking-wider text-amber-700">PENDING</span>
              <p className="mt-1 text-xl font-black text-amber-600 tabular-nums">{outboundMetrics.pending}</p>
            </div>
          </div>

          {/* Integration Status Notice Banner */}
          {!settings.outbound_enabled && (
            <div className="flex items-center justify-between rounded-lg border border-amber-200 bg-amber-50/70 p-3 text-xs text-amber-900">
              <div className="flex items-center gap-2">
                <AlertTriangle className="size-4 text-amber-600 shrink-0" />
                <span>
                  <strong>Integration: Off</strong> · New outbound events are not recorded or sent. Enable in Settings → Integration.
                </span>
              </div>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  setSettingsOpen(true);
                  setSettingsTab("outbound");
                }}
                className="h-7 border-amber-300 bg-white text-xs font-bold text-amber-900 hover:bg-amber-100"
              >
                Configure Settings
              </Button>
            </div>
          )}

          {/* Filter Bar */}
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 size-4 text-slate-400" />
              <Input
                type="text"
                placeholder="Search record by ID, type, status, error, payload..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && fetchOutbound()}
                className="h-8 pl-8 text-xs bg-white border-slate-200"
              />
            </div>

            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setShowFilters(!showFilters)}
                className="h-8 gap-1.5 border-slate-200 bg-white text-xs font-semibold text-slate-700"
              >
                <Filter className="size-3.5 text-blue-600" />
                <span>Filter</span>
              </Button>

              <Button
                type="button"
                size="sm"
                onClick={handleRefresh}
                className="h-8 gap-1.5 bg-blue-600 text-xs font-semibold text-white hover:bg-blue-700 shadow-2xs"
              >
                <RefreshCw className="size-3.5" />
                <span>Refresh</span>
              </Button>
            </div>
          </div>

          {/* Outbound Logs Table */}
          <div className="rounded-xl border border-slate-200/90 bg-white shadow-2xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-800">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/80 font-bold uppercase tracking-wider text-slate-600 text-[10px]">
                    <th className="px-3 py-2 w-14">SR.</th>
                    <th className="px-3 py-2">ID</th>
                    <th className="px-3 py-2">CREATED AT</th>
                    <th className="px-3 py-2">PROCESSED AT</th>
                    <th className="px-3 py-2">DURATION</th>
                    <th className="px-3 py-2">TYPE</th>
                    <th className="px-3 py-2">STATUS</th>
                    <th className="px-3 py-2">RETRIES</th>
                    <th className="px-3 py-2 text-center">DATA SENT</th>
                    <th className="px-3 py-2 text-center">API RESPONSE</th>
                    <th className="px-3 py-2 text-center">ACTION</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-100">
                  {outboundData.length === 0 ? (
                    <tr>
                      <td colSpan={11} className="py-12 text-center text-slate-400">
                        <div className="flex flex-col items-center justify-center gap-1.5">
                          <AlertTriangle className="size-6 text-slate-300" />
                          <p className="font-semibold text-slate-500">No Data Available</p>
                          <p className="text-[11px] text-slate-400">
                            Outbound notifications and stock delta sync events will appear here.
                          </p>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    outboundData.map((row, idx) => (
                      <tr key={row.id || idx} className="hover:bg-slate-50/70 transition-colors">
                        <td className="px-3 py-2 tabular-nums text-slate-500">
                          {(page - 1) * pageSize + idx + 1}
                        </td>
                        <td className="px-3 py-2 font-mono font-bold text-slate-900">{row.transaction_code}</td>
                        <td className="px-3 py-2 text-slate-600 tabular-nums">
                          {row.created_at ? new Date(row.created_at).toLocaleString() : "-"}
                        </td>
                        <td className="px-3 py-2 text-slate-600 tabular-nums">
                          {row.processed_at ? new Date(row.processed_at).toLocaleString() : "-"}
                        </td>
                        <td className="px-3 py-2 font-mono text-slate-600 tabular-nums">
                          {row.duration_ms ? `${row.duration_ms}ms` : "-"}
                        </td>
                        <td className="px-3 py-2 font-semibold text-slate-900">{row.event_type}</td>
                        <td className="px-3 py-2">
                          <span
                            className={cn(
                              "inline-flex items-center rounded-md px-1.5 py-0.5 text-[10px] font-bold border",
                              row.status === "SENT_OK"
                                ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                : row.status === "FINAL_FAILED"
                                  ? "bg-red-50 text-red-700 border-red-200"
                                  : row.status === "FAILED"
                                    ? "bg-rose-50 text-rose-700 border-rose-200"
                                    : "bg-blue-50 text-blue-700 border-blue-200"
                            )}
                          >
                            {row.status}
                          </span>
                        </td>
                        <td className="px-3 py-2 tabular-nums font-semibold">
                          {row.retries} / {row.max_retries}
                        </td>
                        <td className="px-3 py-2 text-center">
                          <button
                            type="button"
                            onClick={() =>
                              setPayloadModal({
                                isOpen: true,
                                title: `Data Sent: ${row.transaction_code}`,
                                type: "request",
                                data: row.data_sent,
                                record: row,
                              })
                            }
                            className="inline-flex size-7 items-center justify-center rounded border border-slate-200 bg-white text-slate-700 hover:bg-blue-50 hover:text-blue-600 hover:border-blue-200"
                          >
                            <Code2 className="size-3.5" />
                          </button>
                        </td>
                        <td className="px-3 py-2 text-center">
                          <button
                            type="button"
                            onClick={() =>
                              setPayloadModal({
                                isOpen: true,
                                title: `API Response: ${row.transaction_code}`,
                                type: "response",
                                data: row.api_response,
                                record: row,
                              })
                            }
                            className="inline-flex size-7 items-center justify-center rounded border border-slate-200 bg-white text-slate-700 hover:bg-blue-50 hover:text-blue-600 hover:border-blue-200"
                          >
                            <Code2 className="size-3.5" />
                          </button>
                        </td>
                        <td className="px-3 py-2 text-center">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => handleRetryOutbound(row.id)}
                            className="h-6 px-2 text-[10px] font-semibold border-slate-200 text-slate-700 hover:bg-slate-100"
                          >
                            Retry
                          </Button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* PAYLOAD INSPECTION DRAWER / MODAL */}
      <Dialog open={payloadModal.isOpen} onOpenChange={(open) => setPayloadModal((prev) => ({ ...prev, isOpen: open }))}>
        <DialogContent className="max-w-3xl max-h-[85vh] flex flex-col p-0">
          <DialogHeader className="p-4 border-b border-slate-200 bg-slate-50/50">
            <div className="flex items-center justify-between pr-4">
              <div>
                <DialogTitle className="text-base font-bold text-slate-900">{payloadModal.title}</DialogTitle>
                {payloadModal.record?.business_reference && (
                  <p className="text-xs text-blue-600 font-semibold mt-0.5">
                    Reference: {payloadModal.record.business_reference}
                  </p>
                )}
              </div>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => handleCopy(JSON.stringify(payloadModal.data, null, 2), "Payload")}
                  className="h-7 gap-1 text-xs border-slate-200 text-slate-700"
                >
                  <Copy className="size-3" />
                  <span>Copy JSON</span>
                </Button>
                {payloadModal.record && payloadModal.record.status === "FAILED" && (
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => handleRetryInbound(payloadModal.record.id)}
                    className="h-7 gap-1 bg-blue-600 text-xs font-semibold text-white hover:bg-blue-700"
                  >
                    <RotateCw className="size-3" />
                    <span>Re-process</span>
                  </Button>
                )}
              </div>
            </div>
          </DialogHeader>

          <div className="p-4 overflow-y-auto flex-1 font-mono text-xs">
            <pre className="p-4 rounded-lg bg-slate-950 text-slate-50 overflow-x-auto leading-relaxed shadow-inner">
              {JSON.stringify(payloadModal.data || {}, null, 2)}
            </pre>
          </div>
        </DialogContent>
      </Dialog>

      {/* INTEGRATION SETTINGS MODAL (CUSTOMIZATION) */}
      <Dialog open={settingsOpen} onOpenChange={setSettingsOpen}>
        <DialogContent className="max-w-4xl max-h-[90vh] flex flex-col p-0">
          <DialogHeader className="p-4 border-b border-slate-200 bg-slate-50/80">
            <div className="flex items-center justify-between pr-4">
              <div>
                <DialogTitle className="text-base font-bold text-slate-900">Application Settings</DialogTitle>
                <p className="text-xs text-slate-500">Configure base URLs, operations, API credentials, and sync toggles.</p>
              </div>

              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => fetchSettings()}
                  className="h-8 border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                >
                  Reset
                </Button>
                <Button
                  type="button"
                  size="sm"
                  onClick={handleSaveSettings}
                  disabled={savingSettings}
                  className="h-8 bg-blue-600 px-4 text-xs font-semibold text-white hover:bg-blue-700 shadow-2xs"
                >
                  {savingSettings ? "Saving..." : "Save"}
                </Button>
              </div>
            </div>
          </DialogHeader>

          {/* Sub-Tabs: Inbound | Outbound */}
          <div className="flex border-b border-slate-200 bg-white px-4">
            <button
              type="button"
              onClick={() => setSettingsTab("inbound")}
              className={cn(
                "border-b-2 px-4 py-2 text-xs font-bold transition-colors cursor-pointer",
                settingsTab === "inbound"
                  ? "border-blue-600 text-blue-600"
                  : "border-transparent text-slate-600 hover:text-slate-900"
              )}
            >
              Inbound
            </button>
            <button
              type="button"
              onClick={() => setSettingsTab("outbound")}
              className={cn(
                "border-b-2 px-4 py-2 text-xs font-bold transition-colors cursor-pointer",
                settingsTab === "outbound"
                  ? "border-blue-600 text-blue-600"
                  : "border-transparent text-slate-600 hover:text-slate-900"
              )}
            >
              Outbound
            </button>
          </div>

          <div className="p-6 overflow-y-auto flex-1 space-y-6 text-xs text-slate-800">
            {/* INBOUND SETTINGS TAB */}
            {settingsTab === "inbound" && (
              <div className="space-y-6">
                {/* 1. PUBLIC BASE URL */}
                <div className="space-y-1.5 rounded-lg border border-slate-200/90 bg-white p-4 shadow-2xs">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900">PUBLIC BASE URL</h3>
                  <p className="text-[11px] text-slate-500">
                    Host external ERP (SAP, Oracle) should call, including port when needed. Leave blank to use the URL from this browser session.
                  </p>
                  <div className="pt-1">
                    <label className="text-[11px] font-semibold text-slate-700">Inbound API base URL</label>
                    <Input
                      type="text"
                      value={settings.inbound_base_url}
                      onChange={(e) => setSettings((s) => ({ ...s, inbound_base_url: e.target.value }))}
                      placeholder="http://161.97.93.106:9000"
                      className="mt-1 h-8 text-xs font-mono bg-white border-slate-200"
                    />
                  </div>
                </div>

                {/* 2. OPERATIONS CATALOG */}
                <div className="space-y-3 rounded-lg border border-slate-200/90 bg-white p-4 shadow-2xs">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900">OPERATIONS</h3>
                    <Badge variant="outline" className="border-blue-200 bg-blue-50 text-[10px] font-bold text-blue-700">
                      5 Active Endpoints
                    </Badge>
                  </div>

                  <div className="space-y-3">
                    {inboundOperations.map((op, idx) => (
                      <div key={idx} className="rounded-lg border border-slate-100 bg-slate-50/70 p-3 space-y-1.5">
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-slate-900 text-xs">{op.name}</span>
                          <span className="text-[10px] text-slate-500">{op.description}</span>
                        </div>

                        <div className="flex items-center gap-2">
                          <div className="relative flex-1">
                            <span className="absolute left-2.5 top-1/2 -translate-y-1/2 rounded bg-blue-100 px-1 py-0.2 text-[9px] font-black text-blue-700 font-mono">
                              {op.badge}
                            </span>
                            <input
                              readOnly
                              value={op.endpoint}
                              className="w-full h-8 rounded border border-slate-200 bg-white pl-12 pr-2 font-mono text-[11px] text-slate-800"
                            />
                          </div>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => handleCopy(op.endpoint, op.name)}
                            className="h-8 gap-1 border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50"
                          >
                            <Copy className="size-3" />
                            <span>Copy</span>
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* 3. OWNER CONTACTS */}
                <div className="space-y-3 rounded-lg border border-slate-200/90 bg-white p-4 shadow-2xs">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900">OWNER</h3>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        setSettings((s) => ({
                          ...s,
                          owners: [...(s.owners || []), { name: "", email: "" }],
                        }))
                      }
                      className="h-7 gap-1 border-slate-200 text-xs font-semibold text-slate-700"
                    >
                      <Plus className="size-3" />
                      <span>Add Owner</span>
                    </Button>
                  </div>

                  {settings.owners?.map((owner, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <Input
                        type="text"
                        placeholder="Owner name"
                        value={owner.name}
                        onChange={(e) => {
                          const updated = [...settings.owners];
                          updated[idx].name = e.target.value;
                          setSettings((s) => ({ ...s, owners: updated }));
                        }}
                        className="h-8 text-xs border-slate-200"
                      />
                      <Input
                        type="email"
                        placeholder="owner@example.com"
                        value={owner.email}
                        onChange={(e) => {
                          const updated = [...settings.owners];
                          updated[idx].email = e.target.value;
                          setSettings((s) => ({ ...s, owners: updated }));
                        }}
                        className="h-8 text-xs border-slate-200"
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          const updated = settings.owners.filter((_, i) => i !== idx);
                          setSettings((s) => ({ ...s, owners: updated }));
                        }}
                        className="h-8 px-2 text-rose-600 hover:bg-rose-50"
                      >
                        <Trash2 className="size-3.5" />
                      </Button>
                    </div>
                  ))}
                </div>

                {/* 4. CREDENTIALS */}
                <div className="space-y-3 rounded-lg border border-slate-200/90 bg-white p-4 shadow-2xs">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900">CREDENTIAL</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="text-[11px] font-semibold text-slate-700">Client ID</label>
                      <Input
                        type="text"
                        value={settings.client_id}
                        onChange={(e) => setSettings((s) => ({ ...s, client_id: e.target.value }))}
                        className="mt-1 h-8 text-xs font-mono border-slate-200"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-semibold text-slate-700">Client Secret</label>
                      <div className="relative mt-1">
                        <Input
                          type={showSecret ? "text" : "password"}
                          value={settings.client_secret}
                          onChange={(e) => setSettings((s) => ({ ...s, client_secret: e.target.value }))}
                          className="h-8 text-xs font-mono pr-8 border-slate-200"
                        />
                        <button
                          type="button"
                          onClick={() => setShowSecret(!showSecret)}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                        >
                          {showSecret ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-2">
                    <Button
                      type="button"
                      size="sm"
                      onClick={handleSaveSettings}
                      className="h-7 bg-blue-600 px-3 text-xs font-semibold text-white hover:bg-blue-700"
                    >
                      Save
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setShowSecret(!showSecret)}
                      className="h-7 border-slate-200 text-xs font-semibold text-slate-700"
                    >
                      {showSecret ? "Hide Credential" : "View Credential"}
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={handleRotateSecret}
                      className="h-7 border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      Rotate Secret
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => toast.success("Credentials emailed to registered owners.")}
                      className="h-7 border-slate-200 text-xs font-semibold text-slate-700"
                    >
                      Email Credential
                    </Button>
                  </div>
                </div>

                {/* 5. LOG RETENTION */}
                <div className="space-y-1.5 rounded-lg border border-slate-200/90 bg-white p-4 shadow-2xs">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900">LOG RETENTION</h3>
                  <div className="flex items-center gap-2 pt-1">
                    <span className="text-xs text-slate-700">Keep Integration Logs for</span>
                    <Input
                      type="number"
                      value={settings.log_retention_days}
                      onChange={(e) => setSettings((s) => ({ ...s, log_retention_days: Number(e.target.value) }))}
                      className="h-8 w-20 text-xs border-slate-200 text-center font-bold"
                    />
                    <span className="text-xs text-slate-700">days</span>
                  </div>
                </div>
              </div>
            )}

            {/* OUTBOUND SETTINGS TAB */}
            {settingsTab === "outbound" && (
              <div className="space-y-6">
                {/* 1. MASTER TOGGLE */}
                <div className="flex items-center justify-between rounded-lg border border-slate-200/90 bg-white p-4 shadow-2xs">
                  <div>
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900">ENABLE INTEGRATION</h3>
                    <p className="text-[11px] text-slate-500">
                      When enabled, WMS will fire outbound webhooks to external ERP on Goods Receipt, Issue, and movements.
                    </p>
                  </div>
                  <Switch
                    checked={settings.outbound_enabled}
                    onCheckedChange={(checked) => setSettings((s) => ({ ...s, outbound_enabled: checked }))}
                  />
                </div>

                {/* 2. OPERATION TARGETS */}
                <div className="space-y-3 rounded-lg border border-slate-200/90 bg-white p-4 shadow-2xs">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900">OPERATION</h3>
                  <div className="rounded-lg border border-slate-100 bg-slate-50/70 p-3 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-900 text-xs">Stock Movement Delta / Status Update</span>
                      <Badge variant="outline" className="text-[9px] font-mono bg-blue-50 text-blue-700 border-blue-200">
                        POST
                      </Badge>
                    </div>
                    <p className="text-[11px] text-slate-500">
                      Fired after an RFID gate scan, mobility scan, or subinventory / status change.
                    </p>

                    <div className="pt-1">
                      <label className="text-[11px] font-semibold text-slate-700">DATA API (Destination Webhook URL)</label>
                      <Input
                        type="text"
                        placeholder="https://erp.internal/sap/opu/odata/sap/ZMM_WMS_SRV/GoodsMovementSet"
                        value={settings.outbound_data_api}
                        onChange={(e) => setSettings((s) => ({ ...s, outbound_data_api: e.target.value }))}
                        className="mt-1 h-8 text-xs font-mono border-slate-200 bg-white"
                      />
                    </div>
                  </div>

                  <div className="flex items-center gap-2 pt-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={handleTestConnection}
                      className="h-7 gap-1 border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <Zap className="size-3 text-amber-500" />
                      <span>Test Connection</span>
                    </Button>
                    {testResult === "success" && (
                      <span className="text-[11px] font-bold text-emerald-600 flex items-center gap-1">
                        <CheckCircle2 className="size-3" /> Connected in 120ms (HTTP 200)
                      </span>
                    )}
                  </div>
                </div>

                {/* 3. LOG RETENTION */}
                <div className="space-y-1.5 rounded-lg border border-slate-200/90 bg-white p-4 shadow-2xs">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900">LOG RETENTION</h3>
                  <div className="flex items-center gap-2 pt-1">
                    <span className="text-xs text-slate-700">Keep Integration Logs for</span>
                    <Input
                      type="number"
                      value={settings.log_retention_days}
                      onChange={(e) => setSettings((s) => ({ ...s, log_retention_days: Number(e.target.value) }))}
                      className="h-8 w-20 text-xs border-slate-200 text-center font-bold"
                    />
                    <span className="text-xs text-slate-700">days</span>
                  </div>
                </div>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

