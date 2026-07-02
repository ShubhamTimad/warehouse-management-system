interface AdminHeaderProps {
  title: string;
  userName: string;
  areaCount: number;
}

export function AdminHeader({ title, userName, areaCount }: AdminHeaderProps) {
  return (
    <header className="workspace-page-bar">
      <div className="workspace-page-bar-copy">
        <span className="workspace-page-kicker">Admin Panel</span>
        <h1>{title}</h1>
      </div>
      <div className="workspace-page-bar-meta">
        <span className="workspace-page-chip">{areaCount} Admin Areas</span>
        <span className="workspace-page-user">{userName}</span>
      </div>
    </header>
  );
}
