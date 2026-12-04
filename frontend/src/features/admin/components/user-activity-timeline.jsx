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
          User Activity Timeline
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
        <div className="relative space-y-6">
          {visibleActivities.map((act, index) => {
            const styles = getNodeStyles(act.badge_variant);
          const isLast = index === visibleActivities.length - 1;
          const isExpanded = !!expandedItems[act.id];

          const timeParts = (act.display_time || "").split("\n");
          const dateLine = timeParts[0] || "";
          const timeLine = timeParts[1] || "";

          return (
            <div key={act.id} className="relative flex items-start gap-4 text-sm">
              {/* Left Column: Date & Time */}
              <div className="w-24 shrink-0 text-left text-xs text-muted-foreground pt-0.5">
                <div className="font-medium text-foreground/80">{dateLine}</div>
                <div className="text-[11px] opacity-75">{timeLine}</div>
              </div>

              {/* Center Column: Node + Connecting Line */}
              <div className="relative flex flex-col items-center">
                <div
                  className={cn(
                    "flex size-7 shrink-0 items-center justify-center rounded-full shadow-sm z-10",
                    styles.bg,
                  )}
                >
                  {renderNodeIcon(act.icon_type, act.badge_variant)}
                </div>
                {!isLast && (
                  <div className="absolute top-7 bottom-0 w-0.5 -mb-6 bg-primary/25 dark:bg-primary/40" />
                )}
              </div>

              {/* Right Main Column */}
              <div className="flex flex-1 flex-wrap items-start justify-between gap-2 rounded-lg border border-border/50 bg-muted/10 p-3">
                <div className="space-y-1">
                  <div className={styles.title}>{act.title}</div>
                  <div className="text-xs text-foreground font-medium">
                    {act.actor_name}{" "}
                    <span className="font-normal text-muted-foreground">
                      ({act.actor_role})
                    </span>
                  </div>
                  <div className="text-xs text-muted-foreground">
                    {act.description}
                  </div>
                </div>

                <div className="flex flex-col items-end gap-2">
                  {act.badge_text ? (
                    <span
                      className={cn(
                        "inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-semibold tabular-nums",
                        styles.badge,
                      )}
                    >
                      {act.badge_text}
                    </span>
                  ) : null}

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
                </div>

                {/* Expandable Details Drawer */}
                {isExpanded && act.details ? (
                  <div className="mt-2 w-full rounded border border-border/60 bg-muted/40 p-2.5 text-xs">
                    <pre className="overflow-x-auto font-mono text-[11px] text-foreground/90">
                      {JSON.stringify(act.details, null, 2)}
                    </pre>
                  </div>
                ) : null}
              </div>
            </div>
          );
        })}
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
