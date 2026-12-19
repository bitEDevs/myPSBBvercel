// ===== notif-api.js =====
window.PSBB = (() => {
  const API = "https://mypsbbbackend.onrender.com";

  const getUser = () => {
    try {
      return JSON.parse(localStorage.getItem("currentUser"));
    } catch {
      return null;
    }
  };

  async function call(path, opts = {}) {
    const user = getUser();
    const res = await fetch(API + path, {
      ...opts,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${user?.token}`,
      },
      body: opts.body ? JSON.stringify(opts.body) : undefined,
    });
    const data = await res.json().catch(() => ({}));

    // 403 = expired/invalid ang token (galing sa requireAuth)
    if (res.status === 403) {
      localStorage.removeItem("currentUser");
      window.location.replace("/ladingIndex.html");
      throw new Error("Session expired");
    }
    if (!res.ok) throw new Error(data.message || "May error");
    return data;
  }

  const peso = (n) =>
    "₱ " +
    Number(n).toLocaleString("en-PH", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });

  
return {
  peso,
  getMe: () => call("/api/me"),
  getBalance: () => call("/api/wallet"),

  lookupUser: (username) =>
    call(`/api/users/lookup?username=${encodeURIComponent(username)}`),

  // Verify recipient using account number
  verifyRecipientAccount: (accountNo) =>
    call("/api/verify-recipient-account", {
      method: "POST",
      body: { accountNo },
    }),

  expressSend: (recipient, amount, passcode, message = "") =>
    call("/api/express-send", {
      method: "POST",
      body: { recipient, amount, passcode, message },
    }),

  getNotifications: (type = "", unread = false, limit = 20, offset = 0) => {
    const q = new URLSearchParams({ limit, offset });
    if (type) q.set("type", type);
    if (unread) q.set("unread", "1");
    return call(`/api/notifications?${q}`);
  },

  getUnreadCount: () => call("/api/notifications/unread-count"),
  markRead: (id) =>
    call(`/api/notifications/${id}/read`, { method: "PATCH" }),
  markAllRead: () => call("/api/notifications/read-all", { method: "POST" }),
  deleteNotif: (id) => call(`/api/notifications/${id}`, { method: "DELETE" }),
};
})();
