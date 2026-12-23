import { useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  LogOut,
  Menu,
  Bell,
  X,
} from 'lucide-react';
import { formatTeamAccountName } from '@entities/team-account';
import { Logo } from '@shared/ui';
import { getTeamNavigation } from './navigation.js';
import styles from './TeamSidebar.module.css';
import './portal-pages.css';

const ROLE_LABELS = {
  supa_director: 'Supa Director',
  academic_head: 'Academic Head',
  operations_manager: 'Operations Manager',
  wellness_welfare: 'Wellness & Welfare',
  financial_officer: 'Financial Officer',
  marketing_head: 'Marketing Head',
  supporting_role: 'Supporting Role',
  tutor: 'Tutor',
};

export default function TeamSidebar({
  currentUser,
  activeView,
  onSelectView,
  onRoleChange,
  onLogout,
  children,
  notifications = [],
  onMarkNotificationRead,
  onMarkAllNotificationsRead,
}) {
  const navigation = getTeamNavigation(
    currentUser?.portalScope,
    currentUser?.role,
    currentUser?.department,
  );
  const availableRoles = currentUser?.availableRoles?.length
    ? [...new Set(currentUser.availableRoles)]
    : [currentUser?.role].filter(Boolean);
  const displayName = formatTeamAccountName(currentUser);
  const avatarName = formatTeamAccountName(currentUser, {
    includeHonorific: false,
  });
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [expandedItems, setExpandedItems] = useState({});
  const unreadCount = notifications.filter((item) => !item.readAtUtc).length;
  const activeLabel = navigation
    .flatMap((group) => group.items.flatMap((item) => [
      item,
      ...(item.children || []),
    ]))
    .find((item) => item.id === activeView)?.label || 'Dashboard';

  const handleSelect = (viewId) => {
    onSelectView(viewId);
    setMobileOpen(false);
  };

  const toggleItem = (itemId, expanded) => {
    setExpandedItems((current) => ({ ...current, [itemId]: !expanded }));
  };

  const handleLogout = () => {
    onLogout();
  };

  return (
    <div className={`${styles.shell} ${collapsed ? styles.collapsed : ''}`}>
      {mobileOpen && (
        <button
          type="button"
          className={styles.backdrop}
          aria-label="Close navigation"
          onClick={() => setMobileOpen(false)}
        />
      )}

      <aside className={`${styles.sidebar} ${mobileOpen ? styles.mobileOpen : ''}`}>
        <div className={styles.brand}>
          <div className={styles.brandLogo}>
            <Logo variant="team" size={36} />
            {!collapsed && (
              <div className={styles.brandText}>
                <strong>Science Bees</strong>
                <span>Team Space</span>
              </div>
            )}
          </div>

          <button
            type="button"
            className={styles.collapseButton}
            onClick={() => setCollapsed((value) => !value)}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
          </button>

          <button
            type="button"
            className={styles.mobileClose}
            onClick={() => setMobileOpen(false)}
            aria-label="Close sidebar"
          >
            <X size={18} />
          </button>
        </div>

        <nav className={styles.nav} aria-label="Supa Admin navigation">
          {navigation.map((group) => (
            <div className={styles.group} key={group.id}>
              {!collapsed && (
                <button
                  type="button"
                  className={styles.groupHeader}
                  onClick={() => undefined}
                  aria-expanded="true"
                >
                  <span>{group.label}</span>
                </button>
              )}

              <ul className={styles.list}>
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const children = item.children || [];
                  const active = item.id === activeView;
                  const childIsActive = children.some((child) => child.id === activeView);
                  const expanded = expandedItems[item.id] ?? childIsActive;
                  const submenuId = `team-sidebar-submenu-${item.id}`;
                  return (
                    <li key={item.id}>
                      <button
                        type="button"
                        className={`${styles.navItem} ${children.length ? styles.parentNavItem : ''} ${active ? styles.active : ''} ${childIsActive ? styles.parentActive : ''}`}
                        onClick={() => {
                          if (children.length && !collapsed) {
                            toggleItem(item.id, expanded);
                          } else {
                            handleSelect(children[0]?.id || item.id);
                          }
                        }}
                        title={collapsed ? item.label : undefined}
                        aria-current={active ? 'page' : undefined}
                        aria-expanded={children.length && !collapsed ? expanded : undefined}
                        aria-controls={children.length && !collapsed ? submenuId : undefined}
                      >
                        <Icon size={18} />
                        {!collapsed && (
                          <>
                            <span>{item.label}</span>
                            {children.length > 0 && (
                              <ChevronDown
                                size={15}
                                className={`${styles.chevron} ${expanded ? '' : styles.chevronCollapsed}`}
                                aria-hidden="true"
                              />
                            )}
                          </>
                        )}
                      </button>
                      {!collapsed && children.length > 0 && expanded && (
                        <ul className={styles.subList} id={submenuId}>
                          {children.map((child) => {
                            const ChildIcon = child.icon;
                            const childActive = child.id === activeView;
                            return (
                              <li key={child.id}>
                                <button
                                  type="button"
                                  className={`${styles.subNavItem} ${childActive ? styles.active : ''}`}
                                  onClick={() => {
                                    setExpandedItems((current) => ({ ...current, [item.id]: true }));
                                    handleSelect(child.id);
                                  }}
                                  aria-current={childActive ? 'page' : undefined}
                                >
                                  <ChildIcon size={15} />
                                  <span>{child.label}</span>
                                </button>
                              </li>
                            );
                          })}
                        </ul>
                      )}
                    </li>
                  );
                })}
                </ul>
            </div>
          ))}
        </nav>

        <div className={styles.footer}>
          {!collapsed && (
            <div className={styles.user}>
              <div className={styles.avatar}>
                {(avatarName || currentUser?.email || 'SA')
                  .slice(0, 2)
                  .toUpperCase()}
              </div>
              <div className={styles.userMeta}>
                <strong>{displayName || 'User'}</strong>
                <span>{currentUser?.role || 'Unknown'}</span>
              </div>
            </div>
          )}
          <button type="button" className={styles.logout} onClick={handleLogout}>
            <LogOut size={16} />
            {!collapsed && <span>Sign Out</span>}
          </button>
        </div>
      </aside>

      <div className={styles.stage}>
        <header className={styles.topbar}>
          <div className={styles.topbarLeft}>
            <button
              type="button"
              className={styles.menuButton}
              onClick={() => setMobileOpen(true)}
              aria-label="Open menu"
            >
              <Menu size={20} />
            </button>
            <div className={styles.breadcrumb}>
              <span>Portal</span>
              <b>/</b>
              <h1>{activeLabel}</h1>
            </div>
          </div>
          <div className={styles.topbarActions}>
            <button
              type="button"
              className={styles.notificationButton}
              onClick={() => setNotificationsOpen((value) => !value)}
              aria-label={`${unreadCount} unread notifications`}
              aria-expanded={notificationsOpen}
            >
              <Bell size={17} />
              <span>{unreadCount}</span>
            </button>
            {availableRoles.length > 1 ? (
              <select
                className={styles.roleSelector}
                aria-label="Switch portal role"
                value={currentUser?.role || ''}
                onChange={(event) => onRoleChange?.(event.target.value)}
              >
                {availableRoles.map((role) => (
                  <option key={role} value={role}>
                    {ROLE_LABELS[role] || role}
                  </option>
                ))}
              </select>
            ) : (
              <span className={styles.rolePill}>
                {ROLE_LABELS[currentUser?.role] || currentUser?.role}
              </span>
            )}
          </div>
        </header>
        <main className={styles.main}>
          <div className={`${styles.content} team-portal-content`}>{children}</div>
        </main>
        {notificationsOpen && (
          <div className={styles.notificationPanel}>
            <header>
              <strong>Notifications</strong>
              {unreadCount > 0 && (
                <button type="button" onClick={onMarkAllNotificationsRead}>
                  Mark all read
                </button>
              )}
            </header>
            {notifications.length === 0 ? (
              <p>No notifications.</p>
            ) : (
              notifications.map((notification) => (
                <button
                  type="button"
                  key={notification.id}
                  className={notification.readAtUtc ? '' : styles.unreadNotification}
                  onClick={() => onMarkNotificationRead(notification.id)}
                >
                  <strong>{notification.title}</strong>
                  {notification.body && <span>{notification.body}</span>}
                </button>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
}
