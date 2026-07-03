import { Link } from "react-router-dom";
import type { AdminTab, AdminTabMeta } from "../types";

interface AdminSidebarProps {
  activeTab: AdminTab;
  tabs: AdminTabMeta[];
  canOpenWorkspace: boolean;
  userName: string;
  userRole: string;
  userContact: string;
  onSelectTab: (tab: AdminTab) => void;
  onRefresh: () => void;
  onLogout: () => void;
}

export function AdminSidebar({
  activeTab,
  tabs,
  canOpenWorkspace,
  userName,
  userRole,
  userContact,
  onSelectTab,
  onRefresh,
  onLogout,
}: AdminSidebarProps) {
  return (
    <aside className="shell-sidebar workspace-sidebar workspace-shell-sidebar">
      <div>
        <div className="sidebar-brand">
          <span className="workspace-brand-mark">WM</span>
          <div>
            <strong>WMSD</strong>
            <p>Administration Console</p>
          </div>
        </div>

        <span className="sidebar-section-label">Administration</span>

        <nav className="workspace-menu">
          {tabs.map((tab) => (
            <button
              key={tab.key}
              type="button"
              className={activeTab === tab.key ? "workspace-menu-button active" : "workspace-menu-button"}
              onClick={() => onSelectTab(tab.key)}
            >
              <div className="workspace-menu-button-content">
                <span>{tab.title}</span>
                <small>{tab.subtitle}</small>
              </div>
            </button>
          ))}
        </nav>
      </div>

      <div className="sidebar-footer">
        <div className="user-mini-card">
          <strong>{userName}</strong>
          <span>{userRole}</span>
          <span>{userContact}</span>
        </div>
        {canOpenWorkspace ? (
          <Link className="secondary-button sidebar-link" to="/workspace">
            Open Warehouse View
          </Link>
        ) : null}
        <button type="button" className="secondary-button sidebar-action" onClick={onRefresh}>
          Refresh Data
        </button>
        <button type="button" className="ghost-button sidebar-action" onClick={onLogout}>
          Sign Out
        </button>
      </div>
    </aside>
  );
}
