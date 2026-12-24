"use strict";

window.PSBB = (() => {
  const API = "https://mypsbbbackend.onrender.com";

  // ========================================
  // CURRENT USER
  // ========================================

  const getUser = () => {
    try {
      return JSON.parse(localStorage.getItem("currentUser"));
    } catch {
      return null;
    }
  };

  // ========================================
  // API REQUEST HANDLER
  // ========================================

  async function call(path, opts = {}) {
    const user = getUser();

    if (!user || !user.token) {
      throw new Error("Session missing. Please log in again.");
    }

    const headers = {
      "Content-Type": "application/json",
      Authorization: `Bearer ${user.token}`,
      ...(opts.headers || {})
    };

    const requestOptions = {
      ...opts,
      headers
    };

    // Convert object body into JSON
    if (opts.body && typeof opts.body !== "string") {
      requestOptions.body = JSON.stringify(opts.body);
    }

    const res = await fetch(API + path, requestOptions);

    const data = await res.json().catch(() => ({}));

    // Session expired or invalid
    // Ang NOT_VERIFIED ay 403 din, pero HINDI dapat mag-logout
    if (
      res.status === 401 ||
      (res.status === 403 && data.code !== "NOT_VERIFIED")
    ) {
      localStorage.removeItem("currentUser");
      window.location.replace("/index.html");
      throw new Error("Session expired. Please log in again.");
    }

    if (!res.ok) {
      throw new Error(
        data.message ||
        `Request failed with status ${res.status}.`
      );
    }

    return data;
  }

  // ========================================
  // PESO FORMAT
  // ========================================

  const peso = (n) =>
    "₱ " +
    Number(n).toLocaleString("en-PH", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    });

  // ========================================
  // API FUNCTIONS
  // ========================================

  return {
    peso,

    // Current authenticated user
    getMe: () => call("/api/me"),

    // Current user's wallet balance
    getBalance: () => call("/api/wallet"),

    // Account lookup
    // Backend expects recipient query parameter, not username
    lookupUser: (accountNo) =>
      call(
        `/api/users/lookup?recipient=${encodeURIComponent(accountNo)}`
      ),

    // Verify recipient using account number
    verifyRecipientAccount: (accountNo) =>
      call("/api/verify-recipient-account", {
        method: "POST",
        body: {
          accountNo: String(accountNo).trim()
        }
      }),

    // Send money
    expressSend: (recipient, amount, message = "") =>
      call("/api/express-send", {
        method: "POST",
        body: {
          recipient: String(recipient).trim(),
          amount,
          message: String(message).trim()
        }
      }),

    // ========================================
    // NOTIFICATIONS
    // ========================================

    getNotifications: (
      type = "",
      unread = false,
      limit = 20,
      offset = 0
    ) => {
      const q = new URLSearchParams({
        limit: String(limit),
        offset: String(offset)
      });

      if (type) q.set("type", type);

      if (unread) q.set("unread", "1");

      return call(`/api/notifications?${q.toString()}`);
    },

    getUnreadCount: () =>
      call("/api/notifications/unread-count"),

    markRead: (id) =>
      call(`/api/notifications/${encodeURIComponent(id)}/read`, {
        method: "PATCH"
      }),

    markAllRead: () =>
      call("/api/notifications/read-all", {
        method: "POST"
      }),

    deleteNotif: (id) =>
      call(`/api/notifications/${encodeURIComponent(id)}`, {
        method: "DELETE"
      })
  };
})();