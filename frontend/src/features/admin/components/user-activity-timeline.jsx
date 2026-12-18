import { useEffect, useMemo, useState } from "react";
import { PageLoader } from "@/components/ui/page-loader";
import {
  ArrowRightLeft,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  FileText,
  Filter,
  Move,
  Package,
  QrCode,
  Scan,
  User,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";
import { compactAuditText } from "@/components/common/audit-event-text";

function renderNodeIcon(iconType, variant) {
  const iconProps = { className: "size-4 text-white" };

  switch (iconType) {
    case "receipt":
      return <FileText {...iconProps} />;
    case "check":
      return <CheckCircle2 {...iconProps} />;
    case "scan":
      return <QrCode {...iconProps} />;
    case "box":
      return <Package {...iconProps} />;
    case "transfer":
      return <ArrowRightLeft {...iconProps} />;
    case "user":
      return <User {...iconProps} />;
    default:
      return <Check {...iconProps} />;
  }
}

function getNodeStyles(variant) {
  return {
    bg: "bg-primary text-primary-foreground shadow-sm ring-4 ring-primary/15",
    title: "text-foreground font-bold tracking-tight text-sm",
    badge: "bg-primary/10 text-primary border-primary/20",
  };
}

export function UserActivityTimeline({ userId, user }) {
  const [activities, setActivities] = useState([]);
  const [loading, setLoading] = useState(true);
  const [expandedItems, setExpandedItems] = useState({});
  const [showAll, setShowAll] = useState(false);
  const [filterCategory, setFilterCategory] = useState("all");

  useEffect(() => {
    if (!userId) {
      setActivities([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    api
      .get(`/users/${userId}/activity?limit=50`, { auth: true })
      .then((res) => {
        const list = Array.isArray(res) ? res : [];
        const sorted = list
          .map((act, idx) => {
            const raw = act?.timestamp || act?.created_at || act?.sortTime || 0;
            const parsed = typeof raw === "number" ? raw : Date.parse(raw);
            return {
              act,
              idx,
              time: Number.isFinite(parsed) ? parsed : 0,
            };
          })
          .sort((a, b) => (b.time !== a.time ? b.time - a.time : a.idx - b.idx))
          .map((entry) => entry.act);
        setActivities(sorted);
      })
      .catch(() => {
        setActivities([]);
      })
      .finally(() => setLoading(false));
  }, [userId]);

  const filteredActivities = useMemo(() => {
    if (filterCategory === "all") return activities;
    return activities.filter((act) => {
      const v = act.badge_variant ?? "gray";
      if (filterCategory === "gr") return v === "green";
      if (filterCategory === "scan") return v === "blue";
      if (filterCategory === "bin") return v === "orange";
      if (filterCategory === "putaway") return v === "purple";
      return true;
    });
  }, [activities, filterCategory]);

  const visibleActivities = useMemo(() => {
    return showAll ? filteredActivities : filteredActivities.slice(0, 5);
  }, [filteredActivities, showAll]);

  function toggleExpand(id) {
    setExpandedItems((prev) => ({ ...prev, [id]: !prev[id] }));
  }

  if (loading) {
    return <PageLoader className="min-h-40" />;
  }

  return (
    <div className="rounded-[var(--app-radius-surface)] border border-border/70 bg-card p-6 shadow-sm">
      {/* Header */}
      <div className="mb-6 flex items-center justify-between">
        <h2 className="text-lg font-bold tracking-tight text-foreground">
          Audit Trail
        </h2>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" size="sm" className="h-8 gap-1.5 font-medium">
              <Filter className="size-3.5" aria-hidden />
              Filter
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={() => setFilterCategory("all")}>
              All Activities
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => setFilterCategory("gr")}>
              GR & Approvals
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => setFilterCategory("scan")}>
              Serial Scans
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => setFilterCategory("bin")}>
              Bin Selection
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => setFilterCategory("putaway")}>
              Putaway Confirmations
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {/* Timeline List */}
      {visibleActivities.length ? (
        <div className="overflow-x-auto max-h-[360px] overflow-y-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead className="sticky top-0 z-10 bg-card">
              <tr className="border-b border-border/70">
                <th className="w-28 sm:w-36 py-2.5 pr-4 text-xs font-semibold text-foreground/80">
                  Date / Time
                </th>
                <th className="w-32 sm:w-44 py-2.5 pr-4 text-xs font-semibold text-foreground/80">
                  User
                </th>
                <th className="py-2.5 text-xs font-semibold text-foreground/80">
                  Event
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/50">
              {visibleActivities.map((act) => {
                const isExpanded = !!expandedItems[act.id];
                const timeParts = (act.display_time || "").split("\n");
                const dateLine = timeParts[0] || "—";
                const timeLine = timeParts[1] || "";

                return (
                  <tr key={act.id} className="align-top transition-colors hover:bg-muted/20">
                    <td className="py-3 pr-4 whitespace-nowrap">
                      <div className="text-xs font-medium text-foreground tabular-nums">
                        {dateLine}
                      </div>
                      {timeLine ? (
                        <div className="text-[11px] text-muted-foreground tabular-nums mt-0.5">
                          {timeLine}
                        </div>
                      ) : null}
                    </td>

                    <td className="py-3 pr-4 text-xs sm:text-sm font-medium text-foreground">
                      <div>{act.actor_name || user?.full_name || user?.username || "System"}</div>
                      {act.actor_role ? (
                        <div className="text-[11px] font-normal text-muted-foreground">
                          {act.actor_role}
                        </div>
                      ) : null}
                    </td>

                    <td className="py-3 space-y-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="text-xs sm:text-sm font-semibold text-foreground">
                          {compactAuditText(act.title)}
                        </div>
                        {act.details ? (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="h-6 gap-1 px-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
                            onClick={() => toggleExpand(act.id)}
                          >
                            Details
                            {isExpanded ? (
                              <ChevronUp className="size-3" aria-hidden />
                            ) : (
                              <ChevronDown className="size-3" aria-hidden />
                            )}
                          </Button>
                        ) : null}
                      </div>

                      {act.description ? (
                        <div className="text-xs text-muted-foreground leading-relaxed">
                          {compactAuditText(act.description)}
                        </div>
                      ) : null}

                      {isExpanded && act.details ? (
                        <div className="mt-2 rounded border border-border/60 bg-muted/40 p-2.5 text-xs">
                          <pre className="overflow-x-auto font-mono text-[11px] text-foreground/90">
                            {JSON.stringify(act.details, null, 2)}
                          </pre>
                        </div>
                      ) : null}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="py-6 text-center text-sm text-muted-foreground">
          No activity logs recorded yet for {user?.full_name || user?.username || "this user"}.
        </p>
      )}

      {/* Show More / Show Less Toggle Button */}
      {filteredActivities.length > 5 && (
        <div className="mt-6 flex justify-center">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="gap-1.5 font-medium shadow-sm"
            onClick={() => setShowAll((prev) => !prev)}
          >
            {showAll ? (
              <>
                Show Less
                <ChevronUp className="size-4" aria-hidden />
              </>
            ) : (
              <>
                Show More
                <ChevronDown className="size-4" aria-hidden />
              </>
            )}
          </Button>
        </div>
      )}
    </div>
  );
}
