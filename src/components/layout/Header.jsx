import { useState, useRef, useEffect, useCallback } from "react";
import {
  Menu,
  Bell,
  ChevronDown,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  Siren,
  GraduationCap,
  X,
  UserRound,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import API_BASE_URL from "../../config/Config";
import { useAuth } from "../../context/AuthContext";
import { isOperationalUser } from "../../utils/roles";
import {
  TRAINING_NOTIFICATIONS_EVENT,
  getTrainingNotifications,
  markTrainingNotificationRead,
  markAllTrainingNotificationsRead,
} from "../../utils/trainingNotifications";
import {
  listNotifications,
  markNotificationRead,
} from "../../services/notificationService";

const isTrainingNotification = (notification) =>
  String(notification.notification_type || "").toLowerCase().includes("training");

const formatNotificationDate = (value) => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Date unavailable";

  const parts = new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const part = (type) => parts.find((item) => item.type === type)?.value || "";

  return `${part("day")}/${part("month")}/${part("year")} ${part("hour")}:${part("minute")}`;
};

const getNotificationTypeLabel = (notificationType) => {
  const labels = {
    pre_alert: "Pre Alert",
    post_alert: "Post Alert",
    inventory_expiry: "Inventory Expiry",
    training_announcement: "Training",
  };
  const normalizedType = String(notificationType || "").toLowerCase();
  return labels[normalizedType] || normalizedType.replace(/_/g, " ");
};

function Header({
  setMobileOpen,
  sidebarCollapsed,
  setSidebarCollapsed,
  hideNav = false,
}) {
  const { user } = useAuth();
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [trainingNotifications, setTrainingNotifications] = useState(
    getTrainingNotifications
  );

  // Backend-driven alert notifications
  const [alertNotifs, setAlertNotifs] = useState([]);
  const [trainingBackendNotifications, setTrainingBackendNotifications] =
    useState([]);
  const [alertNotifOpen, setAlertNotifOpen] = useState(false);
  const [notifFilter, setNotifFilter] = useState("all"); // "all" | "unread"
  const alertNotifRef = useRef(null);

  const userMenuRef = useRef(null);
  const navigate = useNavigate();

  // Fetch backend notifications on mount and when user changes.
  // Also poll every 60 seconds to pick up new notifications automatically.
  const fetchAlertNotifications = useCallback(async () => {
    if (!user) return;
    try {
      const LIMIT = 25;
      const first = await listNotifications(1, LIMIT);
      if (!first?.success || !first?.data) return;

      let all = Array.isArray(first.data.notifications)
        ? [...first.data.notifications]
        : [];
      let currentPageNotifications = all;
      const pagination = first.data.pagination ?? {};
      const totalItems = Number(pagination.total_items);
      const totalPages = Math.max(
        Math.max(1, Number(pagination.total_pages) || 1),
        Number.isFinite(totalItems) && totalItems > 0
          ? Math.ceil(totalItems / LIMIT)
          : 1
      );
      let page = 1;
      const notificationKey = (notification) =>
        `${notification.notification_type}-${notification.notification_id}`;
      const seenNotifications = new Set(all.map(notificationKey));

      while (page < totalPages || currentPageNotifications.length === LIMIT) {
        page += 1;
        const response = await listNotifications(page, LIMIT);
        if (!response?.success || !response?.data) {
          console.error(
            `Unable to load notification page ${page}.`,
            response?.message || "Unexpected response."
          );
          break;
        }

        const pageNotifications = Array.isArray(response.data.notifications)
          ? response.data.notifications
          : [];
        const newNotifications = pageNotifications.filter((notification) => {
          const key = notificationKey(notification);
          if (seenNotifications.has(key)) return false;
          seenNotifications.add(key);
          return true;
        });
        if (newNotifications.length === 0) break;

        all = [...all, ...newNotifications];
        currentPageNotifications = pageNotifications;
      }

      const alerts = all.filter(
        (notification) => !isTrainingNotification(notification)
      );
      setAlertNotifs(alerts);
      setTrainingBackendNotifications(all.filter(isTrainingNotification));
    } catch (err) {
      console.error('Failed to load notifications', err);
    }
  }, [user]);

  useEffect(() => {
    fetchAlertNotifications();
  }, [fetchAlertNotifications]);

  // Poll every 60 s so the badge reflects new incoming notifications
  useEffect(() => {
    if (!user) return;
    const interval = setInterval(fetchAlertNotifications, 60_000);
    return () => clearInterval(interval);
  }, [fetchAlertNotifications, user]);

  // Close dropdowns when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (
        userMenuRef.current &&
        !userMenuRef.current.contains(event.target)
      ) {
        setUserMenuOpen(false);
      }
      if (
        alertNotifRef.current &&
        !alertNotifRef.current.contains(event.target)
      ) {
        setAlertNotifOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  // Sync training notifications from custom event / storage
  useEffect(() => {
    const syncTraining = (event) => {
      setTrainingNotifications(
        Array.isArray(event.detail)
          ? event.detail
          : getTrainingNotifications()
      );
    };
    const syncTrainingFromStorage = (event) => {
      if (event.key?.startsWith("aapdasetu-training-notifications")) {
        setTrainingNotifications(getTrainingNotifications());
      }
    };

    window.addEventListener(TRAINING_NOTIFICATIONS_EVENT, syncTraining);
    window.addEventListener("storage", syncTrainingFromStorage);

    return () => {
      window.removeEventListener(TRAINING_NOTIFICATIONS_EVENT, syncTraining);
      window.removeEventListener("storage", syncTrainingFromStorage);
    };
  }, []);

  // Re-read notification stores when the logged-in user changes so that
  // per-user read status persisted in localStorage is restored on login.
  useEffect(() => {
    setTrainingNotifications(getTrainingNotifications());
  }, [user]);


  const notificationList = [
    ...alertNotifs.map((notification) => ({
      ...notification,
      id: `${notification.notification_type}-${notification.notification_id}`,
      source: "backend",
      description: notification.message,
      createdAt: notification.created_at,
      read: notification.is_read,
    })),
    ...trainingBackendNotifications.map((notification) => ({
      ...notification,
      id: `${notification.notification_type}-${notification.notification_id}`,
      source: "backend",
      description: notification.message,
      createdAt: notification.created_at,
      read: notification.is_read,
    })),
    ...trainingNotifications.map((notification) => ({
      ...notification,
      notification_type: "training_announcement",
      source: "local",
      read: notification.read,
    })),
  ].sort(
    (first, second) =>
      new Date(second.createdAt).getTime() - new Date(first.createdAt).getTime()
  );
  const unreadNotificationCount = notificationList.filter(
    (notification) => !notification.read
  ).length;
  const visibleNotifications =
    notifFilter === "unread"
      ? notificationList.filter((notification) => !notification.read)
      : notificationList;

  const openNotification = async (notification) => {
    setAlertNotifOpen(false);

    if (notification.source === "local") {
      setTrainingNotifications(
        markTrainingNotificationRead(notification.id)
      );
      navigate(notification.path || "/training", {
        state: { trainingNotification: notification },
      });
      return;
    }

    if (!notification.read) {
      try {
        await markNotificationRead(
          notification.notification_type,
          notification.notification_id
        );
        const markRead = (items) =>
          items.map((item) =>
            item.notification_id === notification.notification_id &&
              item.notification_type === notification.notification_type
              ? { ...item, is_read: true }
              : item
          );
        setAlertNotifs(markRead);
        setTrainingBackendNotifications(markRead);
      } catch (err) {
        console.error("Failed to mark notification read", err);
      }
    }

    const notificationType = String(notification.notification_type || "").toLowerCase();
    const destinations = {
      pre_alert: "/pre-alerts",
      post_alert: "/post-alerts",
      inventory_expiry: "/inventory/overview",
      training_announcement: "/training",
    };
    navigate(
      destinations[notificationType] ||
      (isTrainingNotification(notification) ? "/training" : "/pre-alerts")
    );
  };

  const handleMarkAllRead = async () => {
    setTrainingNotifications(markAllTrainingNotificationsRead());
    const unreadBackendNotifications = [
      ...alertNotifs,
      ...trainingBackendNotifications,
    ].filter((notification) => !notification.is_read);
    const results = await Promise.allSettled(
      unreadBackendNotifications.map((notification) =>
        markNotificationRead(
          notification.notification_type,
          notification.notification_id
        )
      )
    );
    results.forEach((result) => {
      if (result.status === "rejected") {
        console.error("Failed to mark notification read", result.reason);
      }
    });
    await fetchAlertNotifications();
  };

  const handleLogout = async () => {
    try {
      const token = localStorage.getItem("token");

      const response = await fetch(
        `${API_BASE_URL}/api/auth/logout.php`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...(token && {
              Authorization: `Bearer ${token}`,
            }),
          },
          body: JSON.stringify({
            token: token,
          }),
        }
      );

      const data = await response.json();

      console.log("Logout response:", data);

      if (response.ok) {
        localStorage.removeItem("user");
        localStorage.removeItem("token");

        window.location.href = "/login";
      } else {
        console.error("Logout failed:", data);

        alert(
          data.message || "Logout failed. Please try again."
        );
      }
    } catch (error) {
      console.error("Logout API error:", error);

      // Clear local login data even if API is unavailable
      localStorage.removeItem("user");
      localStorage.removeItem("token");

      window.location.href = "/login";
    }
  };

  return (
    <header
      className="
        sticky
        top-0
        z-30
        flex
        h-20
        items-center
        justify-between
        border-b
        border-slate-200
        bg-white
        px-4
        shadow-sm
        sm:px-6
      "
    >
      {/* Left Side */}
      <div className="flex items-center gap-3">
        {!hideNav && (
          <div className="flex items-center gap-2">
            {/* Mobile menu */}
            <button
              onClick={() => setMobileOpen(true)}
              className="
                rounded-lg
                p-2
                text-slate-600
                hover:bg-slate-100
                lg:hidden
              "
            >
              <Menu size={22} />
            </button>

            {/* Sidebar collapse */}
            <button
              onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
              className="
                hidden
                rounded-lg
                p-2
                text-slate-600
                hover:bg-slate-100
                lg:block
              "
              title={sidebarCollapsed ? "Show sidebar" : "Hide sidebar"}
            >
              {sidebarCollapsed ? (
                <PanelLeftOpen size={22} />
              ) : (
                <PanelLeftClose size={22} />
              )}
            </button>
          </div>
        )}
      </div>

      {/* Right Side */}
      <div className="flex items-center gap-2 sm:gap-4">

        {!isOperationalUser(user) && (
          <button
            onClick={() => navigate("/emergency")}
            className="
              flex
              items-center
              gap-2
              rounded-lg
              bg-red-600
              px-3
              py-2
              text-sm
              font-semibold
              text-white
              shadow-sm
              transition
              hover:bg-red-700
              focus:outline-none
              focus:ring-2
              focus:ring-red-500
              focus:ring-offset-2
              sm:px-4
            "
            title="Emergency Contacts"
          >
            <Siren size={18} />

            <span className="hidden sm:inline">
              SOS
            </span>

            <span className="sm:hidden">
              SOS
            </span>
          </button>
        )}

        {/* Notifications bell */}
        <div className="relative" ref={alertNotifRef}>
          <button
            type="button"
            aria-label={`Notifications${unreadNotificationCount ? `, ${unreadNotificationCount} unread` : ''
              }`}
            aria-expanded={alertNotifOpen}
            onClick={() => {
              setAlertNotifOpen((o) => !o);
              setUserMenuOpen(false);
            }}
            className="relative rounded-lg p-2 text-slate-500 transition hover:bg-slate-100"
          >
            <Bell size={20} />
            {unreadNotificationCount > 0 && (
              <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white">
                {unreadNotificationCount > 99 ? "99+" : unreadNotificationCount}
              </span>
            )}
          </button>

          {alertNotifOpen && (
            <div className="absolute right-0 z-50 mt-2 w-[min(24rem,calc(100vw-2rem))] overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
              <div className="border-b border-slate-100 px-4 pt-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="text-sm font-bold text-slate-900">
                      Notifications
                    </h2>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {unreadNotificationCount
                        ? `${unreadNotificationCount} unread`
                        : "You're all caught up"}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    {unreadNotificationCount > 0 && (
                      <button
                        type="button"
                        onClick={handleMarkAllRead}
                        className="text-xs font-semibold text-blue-700 hover:text-blue-900"
                      >
                        Mark all read
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setAlertNotifOpen(false)}
                      title="Close notifications"
                      aria-label="Close notifications"
                      className="rounded-md p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    >
                      <X size={16} />
                    </button>
                  </div>
                </div>

                <div className="mt-2 flex gap-1">
                  <button
                    type="button"
                    onClick={() => setNotifFilter("all")}
                    className={`flex items-center gap-1.5 rounded-t-lg px-3 py-1.5 text-xs font-semibold transition ${notifFilter === "all"
                      ? "border-b-2 border-red-500 text-red-600"
                      : "text-slate-500 hover:text-slate-700"
                      }`}
                  >
                    All
                    <span className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${notifFilter === "all"
                      ? "bg-red-100 text-red-600"
                      : "bg-slate-100 text-slate-500"
                      }`}>
                      {notificationList.length > 99
                        ? "99+"
                        : notificationList.length}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setNotifFilter("unread")}
                    className={`flex items-center gap-1.5 rounded-t-lg px-3 py-1.5 text-xs font-semibold transition ${notifFilter === "unread"
                      ? "border-b-2 border-red-500 text-red-600"
                      : "text-slate-500 hover:text-slate-700"
                      }`}
                  >
                    Unread
                    <span className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${notifFilter === "unread"
                      ? "bg-red-100 text-red-600"
                      : unreadNotificationCount > 0
                        ? "bg-red-100 text-red-600"
                        : "bg-slate-100 text-slate-500"
                      }`}>
                      {unreadNotificationCount > 99
                        ? "99+"
                        : unreadNotificationCount}
                    </span>
                  </button>
                </div>
              </div>

              <div className="max-h-[min(32rem,75vh)] overflow-y-auto">
                {visibleNotifications.length === 0 ? (
                  <div className="px-5 py-9 text-center">
                    <Bell className="mx-auto mb-2 text-slate-300" size={26} />
                    <p className="text-sm font-medium text-slate-700">
                      {notifFilter === "unread"
                        ? "No unread notifications."
                        : "No notifications yet."}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      Pre-alerts, post-alerts, inventory expiry, and training
                      announcements will appear here.
                    </p>
                  </div>
                ) : (
                  visibleNotifications.map((notification) => {
                    const notificationType = String(
                      notification.notification_type || ""
                    ).toLowerCase();
                    const isTraining = isTrainingNotification(notification);
                    const categoryColor = isTraining
                      ? "text-blue-700"
                      : notificationType === "post_alert"
                        ? "text-red-600"
                        : notificationType === "inventory_expiry"
                          ? "text-amber-700"
                          : "text-orange-600";

                    return (
                      <div
                        key={notification.id}
                        className={`flex items-start gap-2 border-b border-slate-100 px-3 py-3 transition ${notification.read ? "bg-white" : "bg-blue-50/60"
                          }`}
                      >
                        <button
                          type="button"
                          onClick={() => openNotification(notification)}
                          className="flex min-w-0 flex-1 items-start gap-2.5 rounded-lg p-1 text-left hover:bg-slate-100/70 focus:outline-none focus:ring-2 focus:ring-blue-500"
                        >
                          <span
                            className={`mt-0.5 rounded-lg p-2 ${isTraining
                              ? "bg-blue-100 text-blue-700"
                              : notificationType === "inventory_expiry"
                                ? "bg-amber-100 text-amber-700"
                                : "bg-red-100 text-red-700"
                              }`}
                          >
                            {isTraining ? (
                              <GraduationCap size={16} />
                            ) : (
                              <Bell size={16} />
                            )}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="flex items-center justify-between gap-2">
                              <span
                                className={`truncate text-[10px] font-bold uppercase tracking-wide ${categoryColor}`}
                              >
                                {getNotificationTypeLabel(notificationType)}
                              </span>
                              <time className="shrink-0 text-[10px] text-slate-400">
                                {formatNotificationDate(notification.createdAt)}
                              </time>
                            </span>
                            <span
                              className={`mt-1 flex items-start gap-1.5 text-sm font-semibold ${notification.read ? "text-slate-600" : "text-slate-900"
                                }`}
                            >
                              {!notification.read && (
                                <span
                                  aria-label="Unread"
                                  className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-blue-600"
                                />
                              )}
                              <span className="line-clamp-2">
                                {notification.title}
                              </span>
                            </span>
                            {notification.description && (
                              <span className="mt-0.5 block line-clamp-2 text-xs leading-5 text-slate-600">
                                {notification.description}
                              </span>
                            )}
                            {notification.location && (
                              <span className="mt-0.5 block text-xs text-slate-400">
                                {notification.location}
                              </span>
                            )}
                          </span>
                        </button>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}
        </div>

        {/* User Dropdown */}
        <div className="relative" ref={userMenuRef}>
          <button
            onClick={() => setUserMenuOpen(!userMenuOpen)}
            className="
              flex
              items-center
              gap-3
              rounded-lg
              p-1.5
              transition
              hover:bg-slate-100
            "
          >
            {/* Avatar */}
            <div
              className="
                flex
                h-9
                w-9
                items-center
                justify-center
                rounded-full
                bg-blue-700
                text-sm
                font-bold
                text-white
              "
            >
              {user?.name?.charAt(0)?.toUpperCase() || "U"}
            </div>

            {/* User Info */}
            <div className="hidden text-left sm:block">
              <p className="text-sm font-semibold text-slate-800">
                {user?.name || "User"}
              </p>

              <p className="text-xs text-slate-500">
                {user?.email || ""}
              </p>
            </div>

            {/* Arrow */}
            <ChevronDown
              size={16}
              className={`
                hidden
                text-slate-500
                transition-transform
                sm:block
                ${userMenuOpen ? "rotate-180" : ""}
              `}
            />
          </button>

          {/* Dropdown Menu */}
          {userMenuOpen && (
            <div
              className="
                absolute
                right-0
                mt-2
                w-64
                overflow-hidden
                rounded-xl
                border
                border-slate-200
                bg-white
                shadow-lg
              "
            >
              {/* User Details */}
              <div className="border-b border-slate-100 px-4 py-4">
                <div className="flex items-center gap-3">
                  <div
                    className="
                      flex
                      h-10
                      w-10
                      shrink-0
                      items-center
                      justify-center
                      rounded-full
                      bg-blue-700
                      text-sm
                      font-bold
                      text-white
                    "
                  >
                    {user?.name?.charAt(0)?.toUpperCase() || "U"}
                  </div>

                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-slate-800">
                      {user?.name || "User"}
                    </p>

                    <p className="truncate text-xs text-slate-500">
                      {user?.email || ""}
                    </p>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setUserMenuOpen(false);
                  navigate("/profile");
                }}
                className="flex w-full items-center gap-3 px-4 py-3 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                <UserRound size={18} />
                <span>My profile</span>
              </button>

              <div className="border-t border-slate-100" />

              {/* Logout */}
              <button
                type="button"
                onClick={handleLogout}
                className="
                  flex
                  w-full
                  items-center
                  gap-3
                  px-4
                  py-3
                  text-sm
                  font-medium
                  text-red-600
                  hover:bg-red-50
                "
              >
                <LogOut size={18} />
                <span>Logout</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}

export default Header;
