(function () {
  "use strict";

  const API_URL = "https://mypsbbbackend.onrender.com"; // palitan ng URL ng server mo
    const TOKEN_KEY = process.env.JWT_KEY;               // palitan kung iba ang gamit mo sa login

  const LABELS = {
    unverified: "Unverified",
    semi_verified: "Semi-Verified",
    verified: "Verified",
  };

    async function loadStatus() {
    const badge = document.getElementById("userStatus");
    if (!badge) return;

    function show(status) {
      badge.textContent = LABELS[status] || "Unverified";
      badge.className = `status-badge ${status}`;
    }

    const token = localStorage.getItem(TOKEN_KEY);
    if (!token) return show("unverified");

    try {
      const res = await fetch(`${API_URL}/api/me`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (res.status === 403) return show("unverified");

      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.message);

      show(data.status);
    } catch (error) {
      console.error("Status error:", error);
      badge.textContent = "Status unavailable";
    }
  }

  loadStatus();
})();