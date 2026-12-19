const API_URL = "https://mypsbbbackend.onrender.com";
const JWT_ENDPOINT = `${API_URL}/api/check-session`;



(async () => {
  const currentPage = window.location.pathname.split("/").pop();

  // Prevent redirect loop on landing page
  if (currentPage === "index.html" || currentPage === "loginPage.html") {
    let user;

    try {
      user = JSON.parse(localStorage.getItem("currentUser"));
    } catch {
      user = null;
    }

    // No token = stay on landing/login page
    if (!user || !user.token) return;

    // Token exists = verify first
    try {
      const res = await fetch(JWT_ENDPOINT, {
        headers: {
          Authorization: `Bearer ${user.token}`,
        },
      });

      if (res.ok) {
        window.location.replace("/index2.html");
        return;
      }

      if (res.status === 401 || res.status === 403) {
        localStorage.removeItem("currentUser");
        return;
      }
    } catch (err) {
      console.error("JWT check failed:", err);
    }

    return;
  }

  // Other protected pages
  let user;

  try {
    user = JSON.parse(localStorage.getItem("currentUser"));
  } catch {
    user = null;
  }

  if (!user || !user.token) {
    window.location.replace("/index.html");
    return;
  }

  try {
    const res = await fetch(JWT_ENDPOINT, {
      headers: {
        Authorization: `Bearer ${user.token}`,
      },
    });

    if (res.status === 401 || res.status === 403) {
      localStorage.removeItem("currentUser");
      window.location.replace("/index.html");
    }
  } catch (err) {
    console.error("JWT check failed:", err);
  }
})();



(function maskUrlPro() {
  const isLocal =
    window.location.hostname === "localhost" ||
    window.location.hostname === "127.0.0.1";

  const array = new Uint8Array(64);
  window.crypto.getRandomValues(array);
  const longHex = Array.from(array, (b) => b.toString(16).padStart(2, "0")).join("");
  const randomUuid = crypto.randomUUID().replace(/-/g, "");
  const extraToken = `${longHex}${randomUuid}`;

  // 1. Kung nasa LOCALHOST / Live Server ka (walang vercel.json support):
  if (isLocal) {
    window.history.replaceState(
      null,
      "",
      `${window.location.pathname}?sid=${extraToken}&v=${Date.now().toString(36)}`
    );
    return;
  }

  // 2. Kung nasa LIVE VERCEL SITE na (gagana ang vercel.json rewrites):
  const path = window.location.pathname;
  const page = path.split("/").pop();

  const routeMap = {
  "": "welcome", // <-- Dati ay "auth", gawing "welcome" para tugma sa ladingIndex.html
  "ladingIndex": "welcome",
  "ladingIndex.html": "welcome",
  "index": "auth",
  "index.html": "auth",
  "dashboard": "portal",
  "dashboard.html": "portal",
  "loginPage": "access",
  "loginPage.html": "access",
  "email": "verify",
  "email.html": "verify",
  "resetPass": "recover",
  "resetPass.html": "recover",
  "inbox": "message",
  "inbox.html": "message",
  "sendMoney": "send",
  "sendMoney.html": "send",
  "receiveMoney": "receive",
  "receiveMoney.html": "receive"
};

  let prefix = routeMap[page];

  if (!prefix && path.startsWith("/s/")) {
    prefix = path.split("/")[2];
  }

  if (prefix) {
    const newUrl = `/s/${prefix}/${extraToken}?sid=${randomUuid}&v=${Date.now().toString(36)}`;
    window.history.replaceState(null, "", newUrl);
  }
})();

function $(id) {
  return document.getElementById(id);
}

function show(id, display = "flex") {
  const el = $(id);
  if (el) el.style.display = display;
}

function hide(id) {
  const el = $(id);
  if (el) el.style.display = "none";
}

function setLoader(visible) {
  const loader = $("loader");
  if (loader) loader.style.display = visible ? "flex" : "none";
}

function getSavedUser() {
  try {
    return JSON.parse(localStorage.getItem("currentUser"));
  } catch {
    localStorage.removeItem("currentUser");
    return null;
  }
}

function showToast(mess) {
  const container = document.getElementById("toastNotif");
  if (!container) return;

  const toastEff = document.createElement("div");
  toastEff.className = "toastBox";
  toastEff.innerHTML = mess;

  container.appendChild(toastEff);

  setTimeout(() => {
    toastEff.classList.add("outs");
    setTimeout(() => {
      toastEff.remove();
    }, 600);
  }, 2000);
}

// 1. LOADER
window.addEventListener("load", function () {
  setLoader(false);
});

document.addEventListener("DOMContentLoaded", function () {
  const savedUser = JSON.parse(localStorage.getItem("currentUser"));
  const display = document.querySelectorAll(".callName");

  if (savedUser && savedUser.username && display) {
    const fullname = savedUser.username.trim().split(/\s+/)[0];
    const first = fullname;

    display.forEach(function (cn) {
      cn.textContent = `${first} | Dashboard`;
    });
  }
});

const balDisplay = document.getElementById("amountBal");
const eyeOpen = document.getElementById("eyeOpen");
const eyeClosed = document.getElementById("eyeClosed");
let isHidded = false;

const observer = new MutationObserver(() => {
  if (!balDisplay) return;
  balDisplay.textContent = isHidded ? "₱ ••••••" : balDisplay.dataset.balance;
});

if (balDisplay) {
  observer.observe(balDisplay, {
    attributes: true,
    attributeFilter: ["data-balance"],
  });
}

function toggleBtn() {
  isHidded = !isHidded;

  if (isHidded) {
    // Itago ang amount, ipakita ang nakapikit na mata
    balDisplay.textContent = "₱ ••••••";
    eyeOpen.style.display = "none";
    eyeClosed.style.display = "inline-block";
  } else {
    // Ipakita ang totoong amount mula sa data-balance, ipakita ang nakabukas na mata
    balDisplay.textContent = balDisplay.dataset.balance;
    eyeOpen.style.display = "inline-block";
    eyeClosed.style.display = "none";
  }
}

document.addEventListener("DOMContentLoaded", function () {
  const saveUser = getSavedUser();
  if (!saveUser || !saveUser.username) return;

  const name = $("userNameDis");

  if (name) {
    name.textContent = saveUser.username.toUpperCase();
  }
})

function home() {
  window.location.replace("/dashboard.html")
}

function inbox() {
  window.location.href = "/inbox.html"
}

function sendMoney() {
  window.location.href = "/sendMoney.html"
}

function receiveMoney() {
  window.location.href = "/receiveMoney.html"
}

// ===== WALLET BALANCE + INBOX BADGE =====

async function loadWallet() {
  try {
    const { balance } = await PSBB.getBalance();

    if (!balDisplay) return;

    balDisplay.dataset.balance = PSBB.peso(balance);
  } catch (err) {
    console.warn("Wallet load failed:", err.message);
  }
}

function setBellBadge(count) {
  // Hinahanap ang button na may onclick="inbox()"
  const btn = document.querySelector('[onclick="inbox()"]');
  if (!btn) return;

  let badge = btn.querySelector(".notif-badge");
  if (!badge) {
    badge = document.createElement("span");
    badge.className = "notif-badge";
    badge.style.cssText =
      "position:absolute;top:-4px;right:-4px;min-width:18px;height:18px;padding:0 5px;" +
      "border-radius:9px;background:#d6303f;color:#fff;font-size:11px;font-weight:700;" +
      "align-items:center;justify-content:center;";
    if (getComputedStyle(btn).position === "static") btn.style.position = "relative";
    btn.appendChild(badge);
  }
  badge.textContent = count > 99 ? "99+" : count;
  badge.style.display = count > 0 ? "flex" : "none";
}

async function loadBadge() {
  try {
    const { count } = await PSBB.getUnreadCount();
    setBellBadge(count);
  } catch (err) {
    console.warn("Badge load failed:", err.message);
  }
}

function refreshDashboard() {
  // Huwag mag-load kung walang token o hindi na-load ang notif-api.js
  if (!getSavedUser()?.token || typeof PSBB === "undefined") return;
  loadWallet();
  loadBadge();
}

refreshDashboard();
setInterval(() => !document.hidden && refreshDashboard(), 15000);
document.addEventListener("visibilitychange", () => !document.hidden && refreshDashboard());


// ===== INBOX PAGE =====
document.addEventListener("DOMContentLoaded", () => {
  const notificationList = document.getElementById("notificationList");
  const unreadCount = document.getElementById("unreadCount");
  const inboxStatus = document.getElementById("inboxStatus");
  const emptyInbox = document.getElementById("emptyInbox");

  const markAllReadBtn = document.getElementById("markAllReadBtn");
  const refreshInboxBtn = document.getElementById("refreshInboxBtn");
  const filterButtons = document.querySelectorAll(".filterBtn");

  // Wala ang inbox sa page na ito (hal. dashboard.html)
  if (!notificationList) return;

  let currentFilter = "";
  let loading = false;

  // FORMAT DATE
  function formatDate(date) {
    if (!date) return "";

    const parsed = new Date(date);

    if (Number.isNaN(parsed.getTime())) return "";

    return parsed.toLocaleString("en-PH", {
      dateStyle: "medium",
      timeStyle: "short"
    });
  }

  // CREATE ELEMENT
  function createElement(tag, className, text) {
    const element = document.createElement(tag);

    if (className) element.className = className;
    if (text !== undefined) element.textContent = text;

    return element;
  }

  // UPDATE UNREAD COUNT
  async function loadUnreadCount() {
    const result = await PSBB.getUnreadCount();

    if (unreadCount) unreadCount.textContent = Number(result.count || 0);
  }

  // LOAD NOTIFICATIONS
  async function loadNotifications() {
    if (loading) return;

    loading = true;
    inboxStatus.textContent = "Loading notifications...";
    emptyInbox.hidden = true;
    notificationList.replaceChildren();

    try {
      const result = await PSBB.getNotifications(
        currentFilter,
        false,
        100,
        0
      );

      const notifications = Array.isArray(result)
        ? result
        : result.notifications || result.data || [];

      notificationList.replaceChildren();

      if (notifications.length === 0) {
        inboxStatus.textContent = "";
        emptyInbox.hidden = false;
        return;
      }

      emptyInbox.hidden = true;

      notifications.forEach(notification => {
        const card = createElement("article", "notification-card");

        if (!notification.is_read) {
          card.classList.add("unread");
        }

        // TITLE
        const title = createElement(
          "h3",
          "notification-title",
          notification.title || "Notification"
        );

        // BODY
        const body = createElement(
          "p",
          "notification-body",
          notification.body || ""
        );

        // TYPE
        const type = createElement(
          "small",
          "notification-type",
          (notification.type || "general").replaceAll("_", " ")
        );

        // AMOUNT
        const amount = createElement(
          "p",
          "notification-amount",
          notification.amount !== null &&
          notification.amount !== undefined
            ? PSBB.peso(notification.amount)
            : ""
        );

        // REFERENCE
        const reference = createElement(
          "small",
          "notification-reference",
          notification.ref_no
            ? "Reference: " + notification.ref_no
            : ""
        );

        // COUNTERPARTY
        const counterparty = createElement(
          "small",
          "notification-counterparty",
          notification.counterparty
            ? "From/To: " + notification.counterparty
            : ""
        );

        // MESSAGE (galing sa nagpadala)
        const note = createElement(
          "small",
          "notification-message",
          notification.message ? "Message: " + notification.message : ""
        );

        // BALANCE PAGKATAPOS NG TRANSACTION
        const balanceAfter = createElement(
          "small",
          "notification-balance",
          notification.balance_after !== null &&
          notification.balance_after !== undefined
            ? "Balance: " + PSBB.peso(notification.balance_after)
            : ""
        );

        // DATE
        const date = createElement(
          "small",
          "notification-date",
          formatDate(notification.created_at)
        );

        // ACTIONS
        const actions = createElement("div", "notification-actions");

        if (!notification.is_read) {
          const readBtn = createElement(
            "button",
            "mark-read-btn",
            "Mark as Read"
          );

          readBtn.type = "button";

          readBtn.addEventListener("click", async () => {
            try {
              await PSBB.markRead(notification.id);
              showToast("Notification marked as read.");
              await refreshInbox();
            } catch (error) {
              showToast(error.message || "Unable to mark as read.");
            }
          });

          actions.appendChild(readBtn);
        }

        const deleteBtn = createElement(
          "button",
          "delete-notification-btn",
          "Delete"
        );

        deleteBtn.type = "button";

        deleteBtn.addEventListener("click", async () => {
          try {
            await PSBB.deleteNotif(notification.id);
            showToast("Notification deleted.");
            await refreshInbox();
          } catch (error) {
            showToast(error.message || "Unable to delete notification.");
          }
        });

        actions.appendChild(deleteBtn);

        // APPEND CONTENT
        card.append(
          title,
          type,
          body,
          amount,
          counterparty,
          reference,
          note,
          balanceAfter,
          date,
          actions
        );

        notificationList.appendChild(card);
      });

      inboxStatus.textContent =
        `${notifications.length} notification(s) loaded.`;

    } catch (error) {
      console.error("Inbox loading error:", error);

      inboxStatus.textContent =
        "Unable to load notifications: " +
        (error.message || "Please try again.");

      emptyInbox.hidden = true;

    } finally {
      loading = false;
    }
  }

  // REFRESH BOTH
  async function refreshInbox() {
    try {
      await loadNotifications();
      await loadUnreadCount();
    } catch (error) {
      console.error("Inbox refresh error:", error);
    }
  }

  // FILTER BUTTONS
  filterButtons.forEach(button => {
    button.addEventListener("click", () => {
      currentFilter = button.dataset.filter || "";

      filterButtons.forEach(btn => {
        btn.classList.remove("active");
      });

      button.classList.add("active");

      loadNotifications();
    });
  });

  // MARK ALL AS READ
  if (markAllReadBtn) {
    markAllReadBtn.addEventListener("click", async () => {
      try {
        await PSBB.markAllRead();

        showToast("All notifications marked as read.");

        await refreshInbox();

      } catch (error) {
        console.error(error);
        showToast(error.message || "Unable to mark all as read.");
      }
    });
  }

  // REFRESH BUTTON
  if (refreshInboxBtn) {
    refreshInboxBtn.addEventListener("click", refreshInbox);
  }

  // INITIAL LOAD
  refreshInbox();

  // AUTO REFRESH EVERY 60 SECONDS
  setInterval(() => {
    if (!document.hidden) {
      refreshInbox();
    }
  }, 60000);

});

// ===== RECIPIENT LOOKUP (SAFE FOR MULTIPLE PAGES) =====

const recipientResult = document.getElementById("recipientResult");
const recipientInput = document.getElementById("recipientInput");
const sendBtn = document.getElementById("sendBtn");

let verifiedRecipient = null;
let lookupTimer = null;
let lookupSeq = 0;

function setResult(text, cls) {
  if (!recipientResult) return;

  recipientResult.textContent = text;
  recipientResult.className = "recipient-result " + cls;
}

if (recipientInput && sendBtn && recipientResult) {
  recipientInput.addEventListener("input", () => {
    clearTimeout(lookupTimer);
    verifiedRecipient = null;
    sendBtn.disabled = true;

    const name = recipientInput.value.trim();

    if (name.length < 3) {
      setResult("", "");
      return;
    }

    setResult("Checking...", "checking");

    lookupTimer = setTimeout(async () => {
      const mySeq = ++lookupSeq;

      try {
        const r = await PSBB.lookupUser(name);

        if (mySeq !== lookupSeq) return;

        verifiedRecipient = r.username;
        setResult("✓ Sending to: " + r.username, "ok");
        sendBtn.disabled = false;

      } catch (err) {
        if (mySeq !== lookupSeq) return;

        setResult(err.message, "bad");
      }
    }, 500);
  });

  sendBtn.disabled = true;
}


async function loadAccountNumber() {
  const el = document.getElementById("accNoDis");

  if (!el) {
    console.error("Account number element not found!");
    return;
  }

  try {
    const me = await PSBB.getMe();

    console.log("User data:", me);

    const accountNo = String(me.accountNo || "");

    if (!/^\d{10}$/.test(accountNo)) {
      el.textContent = "Account number unavailable";
      console.error("Invalid account number:", accountNo);
      return;
    }

    el.textContent = accountNo.replace(
      /(\d{4})(\d{4})(\d{2})/,
      "$1 $2 $3"
    );

  } catch (err) {
    console.error("Account number error:", err);
    el.textContent = "Unable to load";
  }
}

loadAccountNumber();

function Send() {
  window.location.href = "/sendMoney.html"
  setLoader(true);
}


function renderNotification(n) {
  const card = document.createElement("article");
  card.className = `notification-card ${n.is_read ? "read" : "unread"}`;

  const icon = document.createElement("div");
  icon.className = "notification-icon";

  const type = (n.type || "").toLowerCase();

  if (type === "money_received") {
    icon.classList.add("received");
    icon.textContent = "↓";
  } else if (type === "express_send") {
    icon.classList.add("sent");
    icon.textContent = "↑";
  } else if (type === "general_announcement") {
    icon.classList.add("announcement");
    icon.textContent = "📢";
  } else {
    icon.classList.add("system");
    icon.textContent = "🔔";
  }

  const content = document.createElement("div");
  content.className = "notification-content";

  const top = document.createElement("div");
  top.className = "notification-top";

  const title = document.createElement("div");
  title.className = "notification-title";
  title.textContent = n.title || "Notification";

  const date = document.createElement("div");
  date.className = "notification-date";
  date.textContent = n.created_at
    ? new Date(n.created_at).toLocaleString()
    : "";

  top.append(title, date);

  const body = document.createElement("div");
  body.className = "notification-body";
  body.textContent = n.body || n.message || "";

  const meta = document.createElement("div");
  meta.className = "notification-meta";

  if (n.ref_no) {
    const ref = document.createElement("span");
    ref.className = "notification-tag";
    ref.textContent = "Ref: " + n.ref_no;
    meta.appendChild(ref);
  }

  if (n.counterparty) {
    const person = document.createElement("span");
    person.className = "notification-tag";
    person.textContent = n.counterparty;
    meta.appendChild(person);
  }

  content.append(top, body, meta);

  if (n.message) {
    const message = document.createElement("div");
    message.className = "notification-message";
    message.textContent = n.message;
    content.appendChild(message);
  }

  card.append(icon, content);

  return card;
}
