(() => {
  const API = "https://mypsbbbackend.onrender.com";
  const LABELS = {
    unverified: "Basic Account",
    semi_verified: "Semi-Verified",
    verified: "Verified",
  };
  const el = (id) => document.getElementById(id);

  async function api(path, options = {}) {
    const token = JSON.parse(localStorage.getItem("currentUser") || "null")?.token;
    const res = await fetch(API + path, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
    });
    const data = await res.json();
    if (!res.ok || !data.success) throw new Error(data.message);
    return data;
  }

  function setBadge(badge, status) {
    badge.textContent = LABELS[status] || "Basic Account";
    badge.className = `status-badge ${status}`;
    badge.hidden = false;
  }

  // sarili mong status
  const mine = el("userStatus");
  if (mine) {
    api("/api/me")
      .then((me) => setBadge(mine, me.status))
      .catch(() => (mine.textContent = "Status unavailable"));
  }

  // status ng papadalhan
  const input = el("accInput");
  input?.addEventListener("input", async () => {
    const accountNo = input.value.trim();
    const name = el("recipientName");
    const badge = el("recipientStatus");
    name.textContent = "";
    badge.hidden = true;

    if (!/^\d{10}$/.test(accountNo)) return;

    try {
      const data = await api("/api/verify-recipient-account", {
        method: "POST",
        body: JSON.stringify({ accountNo }),
      });
      if (input.value.trim() !== accountNo) return; // nagbago na ang tina-type
      name.textContent = data.masked;
      setBadge(badge, data.status);
    } catch (error) {
      if (input.value.trim() === accountNo) name.textContent = error.message;
    }
  });
})();