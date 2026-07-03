interface AdminHeaderProps {
  title: string;
  userName: string;
  userRole: string;
  areaCount: number;
}

function initialsFromName(value: string): string {
  const initials = value
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");

  return initials || "AD";
}

export function AdminHeader({ title, userName, userRole, areaCount }: AdminHeaderProps) {
  const initials = initialsFromName(userName);

  return (
    <header className="workspace-page-bar">
      <div className="workspace-page-bar-copy">
        <span className="workspace-page-kicker">Admin Panel</span>
        <h1>{title}</h1>
      </div>
      <div className="workspace-page-bar-meta">
        <span className="workspace-page-chip workspace-page-chip--primary">{areaCount} Admin Areas</span>
        <span className="workspace-page-chip workspace-page-chip--ghost">{userRole}</span>
        <div className="workspace-page-identity">
          <span className="workspace-page-avatar">{initials}</span>
          <div>
            <strong>{userName}</strong>
            <span>{userRole}</span>
          </div>
        </div>
      </div>
    </header>
  );
}
