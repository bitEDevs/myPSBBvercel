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
  const longHex = Array.from(array, (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
  const randomUuid = crypto.randomUUID().replace(/-/g, "");
  const extraToken = `${longHex}${randomUuid}`;

  // 1. Kung nasa LOCALHOST / Live Server ka (walang vercel.json support):
  if (isLocal) {
    window.history.replaceState(
      null,
      "",
      `${window.location.pathname}?sid=${extraToken}&v=${Date.now().toString(36)}`,
    );
    return;
  }

  // 2. Kung nasa LIVE VERCEL SITE na (gagana ang vercel.json rewrites):
  const path = window.location.pathname;
  const page = path.split("/").pop();

  const routeMap = {
    "": "welcome", // <-- Dati ay "auth", gawing "welcome" para tugma sa ladingIndex.html
    ladingIndex: "welcome",
    "ladingIndex.html": "welcome",
    index: "auth",
    "index.html": "auth",
    dashboard: "portal",
    "dashboard.html": "portal",
    loginPage: "access",
    "loginPage.html": "access",
    email: "verify",
    "email.html": "verify",
    resetPass: "recover",
    "resetPass.html": "recover",
    inbox: "message",
    "inbox.html": "message",
    sendMoney: "send",
    "sendMoney.html": "send",
    receiveMoney: "receive",
    "receiveMoney.html": "receive",
    profile: "profile",
    "profile.html": "profile",
    history: "history",
    "history.html": "history",
    "loan": "loan",
    "loan.html": "loan",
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
});

function home() {
  window.location.replace("/dashboard.html");
}

function inbox() {
  window.location.href = "/inbox.html";
}

function historytrns() {
  window.location.href = "/history.html";
}

function qrscan() {
  window.location.href = "/qrCode.html";
}

function profile() {
  window.location.href = "/profile.html";
}

function sendMoney() {
  window.location.href = "/sendMoney.html";
}

function receiveMoney() {
  window.location.href = "/receiveMoney.html";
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
    if (getComputedStyle(btn).position === "static")
      btn.style.position = "relative";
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
document.addEventListener(
  "visibilitychange",
  () => !document.hidden && refreshDashboard(),
);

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
      timeStyle: "short",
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
      const result = await PSBB.getNotifications(currentFilter, false, 100, 0);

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

      notifications.forEach((notification) => {
        const card = createElement("article", "notification-card");

        if (!notification.is_read) {
          card.classList.add("unread");
        }

        // TITLE
        const title = createElement(
          "h3",
          "notification-title",
          notification.title || "Notification",
        );

        // BODY
        const body = createElement(
          "p",
          "notification-body",
          notification.body || "",
        );

        // TYPE
        const type = createElement(
          "small",
          "notification-type",
          (notification.type || "general").replaceAll("_", " "),
        );

        // AMOUNT
        const amount = createElement(
          "p",
          "notification-amount",
          notification.amount !== null && notification.amount !== undefined
            ? PSBB.peso(notification.amount)
            : "",
        );

        const reference = createElement(
          "small",
          "notification-reference",
          notification.ref_no ? "Reference: " + notification.ref_no : "",
        );

        reference.style.display = "block";
        reference.style.marginTop = "10px";

        // COUNTERPARTY
        const counterparty = createElement(
          "small",
          "notification-counterparty",
          notification.counterparty
            ? "Source: " + notification.counterparty
            : "",
        );

        // MESSAGE (galing sa nagpadala)
        const note = createElement(
          "small",
          "notification-message",
          notification.message ? "Message: " + notification.message : "",
        );

        // BALANCE PAGKATAPOS NG TRANSACTION
        const balanceAfter = createElement(
          "small",
          "notification-balance",
          notification.balance_after !== null &&
            notification.balance_after !== undefined
            ? "Balance: " + PSBB.peso(notification.balance_after)
            : "",
        );

        // DATE
        const date = createElement(
          "small",
          "notification-date",
          formatDate(notification.created_at),
        );

        // ACTIONS
        const actions = createElement("div", "notification-actions");

        if (!notification.is_read) {
          const readBtn = createElement(
            "button",
            "mark-read-btn",
            "Mark as Read",
          );

          readBtn.type = "button";

          readBtn.addEventListener("click", async () => {
            try {
              await PSBB.markRead(notification.id);
              showToast("Notification marked as read.");
              loadUnreadCount();
            } catch (error) {
              showToast(error.message || "Unable to mark as read.");
            }
          });

          actions.appendChild(readBtn);
        }

        const deleteBtn = createElement(
          "button",
          "delete-notification-btn",
          "Delete",
        );

        deleteBtn.type = "button";

        deleteBtn.addEventListener("click", async () => {
          card.style.display = "none";
          try {
            await PSBB.deleteNotif(notification.id);
            showToast("Notification deleted.");
            loadUnreadCount();
          } catch (error) {
            card.style.display = "";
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
          actions,
        );

        notificationList.appendChild(card);
      });

      inboxStatus.textContent = "";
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
  filterButtons.forEach((button) => {
    button.addEventListener("click", () => {
      currentFilter = button.dataset.filter || "";

      filterButtons.forEach((btn) => {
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
  const el = $("accNoDis");
  if (!el) return; // wala sa page na ito

  const user = getSavedUser();
  if (!user?.token) return;

  const key = `accNo_${user.id}`;
  const format = (no) => no.replace(/(\d{4})(\d{4})(\d{2})/, "$1 $2 $3");

  // 1. ipakita agad ang naka-save
  const cached = localStorage.getItem(key);
  if (cached) el.textContent = format(cached);

  // 2. kunin ang totoo sa server
  try {
    const me = await PSBB.getMe();
    const accountNo = String(me.accountNo || "");

    if (!/^\d{10}$/.test(accountNo)) {
      el.textContent = "Account number unavailable";
      return;
    }

    localStorage.setItem(key, accountNo);
    el.textContent = format(accountNo);
  } catch (err) {
    console.error("Account number error:", err);
    if (!cached) el.textContent = "Unable to load";
  }
}

loadAccountNumber();

async function Send() {
  const user = getSavedUser();
  if (!user?.token) return;

  setLoader(true);

  try {
    const res = await fetch(`${API_URL}/api/me`, {
      headers: { Authorization: `Bearer ${user.token}` },
    });
    const data = await res.json();
    if (!res.ok || !data.success) throw new Error(data.message);

    // verified lang ang makakalipat sa send money page
    if (data.status !== "verified") {
      setLoader(false);
      $("AccVer").style.display = "flex"
      return;
    }

    window.location.href = "/sendMoney.html";
  } catch (error) {
    console.error("Send check error:", error);
    setLoader(false);
    showToast("Something went wrong");
  }
}

function Deposit() {
  window.location.href = "/deposit.html";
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

// avatar-crop.js: toast + 1:1 cropper para sa profile photo
(() => {
  const input = document.getElementById("avatarInput");
  const preview = document.getElementById("avatarPreview");
  if (!input || !preview) return;

  const MAX_SIZE = 2 * 1024 * 1024; // 2MB
  const MIN_SIDE = 200; // pinakamaliit na lapad o taas
  const VIEW = 280; // laki ng crop area (px)
  const OUTPUT = 512; // laki ng final na image (px)

  // ---------- CSS at HTML (kusang idadagdag) ----------
  const style = document.createElement("style");
  style.textContent = `
    .toast {
      position: fixed; left: 50%; top: calc(16px + env(safe-area-inset-top, 0px));
      transform: translate(-50%, -12px); width: max-content; max-width: 90vw;
      padding: 12px 18px; border-radius: 10px; background: #0f172a; color: #fff;
      border-left: 4px solid #d4af37; font: 600 14px/1.4 system-ui, sans-serif;
      opacity: 0; pointer-events: none; transition: .25s; z-index: 9999;
    }
    .toast.show { opacity: 1; transform: translate(-50%, 0); }
    .toast.error { border-left-color: #ef4444; }
    .crop-box {
      border: 1px solid #d4af37; border-radius: 16px; padding: 16px;
      background: #0f172a; color: #fff; text-align: center;
      font-family: system-ui, sans-serif; max-width: 94vw;
    }
    .crop-box::backdrop { background: rgba(0, 0, 0, .75); }
    .crop-area {
      position: relative; width: ${VIEW}px; max-width: 100%; aspect-ratio: 1;
      margin: 0 auto; overflow: hidden; border-radius: 8px;
    }
    .crop-area canvas { width: 100%; height: 100%; display: block; cursor: grab; touch-action: none; }
    .crop-area::after {
      content: ""; position: absolute; inset: 0; border-radius: 50%; pointer-events: none;
      border: 2px solid #d4af37; box-shadow: 0 0 0 999px rgba(15, 23, 42, .55);
    }
    .crop-box input[type="range"] { width: 100%; margin: 14px 0; accent-color: #d4af37; }
    .crop-actions { display: flex; gap: 10px; }
    .crop-actions button {
      flex: 1; padding: 10px; border-radius: 8px; border: 1px solid #d4af37;
      background: transparent; color: #fff; font-weight: 700; cursor: pointer;
    }
    .crop-actions .save { background: #d4af37; color: #0f172a; }
  `;
  document.head.appendChild(style);

  document.body.insertAdjacentHTML(
    "beforeend",
    `
    <div class="toast" role="status" aria-live="polite"></div>
    <dialog class="crop-box" aria-label="Crop photo">
      <p>Drag the photo to reposition</p>
      <div class="crop-area">
        <canvas width="${OUTPUT}" height="${OUTPUT}" tabindex="0"></canvas>
      </div>
      <input type="range" min="1" step="0.01" value="1" aria-label="Zoom" />
      <div class="crop-actions">
        <button type="button" class="cancel">Cancel</button>
        <button type="button" class="save">Save photo</button>
      </div>
    </dialog>
  `,
  );

  const toast = document.querySelector(".toast");
  const dialog = document.querySelector(".crop-box");
  const canvas = dialog.querySelector("canvas");
  const ctx = canvas.getContext("2d");
  const zoom = dialog.querySelector('input[type="range"]');

  let toastTimer;
  function showToast(message, type = "success") {
    toast.textContent = message;
    toast.className = `toast show ${type === "error" ? "error" : ""}`;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove("show"), 3000);
  }

  // ---------- Cropper ----------
  let img = null;
  let x = 0,
    y = 0,
    scale = 1,
    baseScale = 1;
  let last = null;

  function draw() {
    const w = img.naturalWidth * scale;
    const h = img.naturalHeight * scale;
    // Huwag hayaang magkaroon ng bakanteng gilid
    x = Math.min(0, Math.max(OUTPUT - w, x));
    y = Math.min(0, Math.max(OUTPUT - h, y));
    ctx.clearRect(0, 0, OUTPUT, OUTPUT);
    ctx.drawImage(img, x, y, w, h);
  }

  function openCropper(image) {
    img = image;
    const shortSide = Math.min(img.naturalWidth, img.naturalHeight);
    baseScale = OUTPUT / shortSide; // punuin ang square
    scale = baseScale;
    x = (OUTPUT - img.naturalWidth * scale) / 2; // simula sa gitna
    y = (OUTPUT - img.naturalHeight * scale) / 2;
    zoom.max = Math.max(1, Math.min(4, shortSide / MIN_SIDE));
    zoom.value = 1;
    draw();
    dialog.showModal();
  }

  zoom.addEventListener("input", () => {
    const next = baseScale * Number(zoom.value);
    const center = OUTPUT / 2;
    x = center - (center - x) * (next / scale);
    y = center - (center - y) * (next / scale);
    scale = next;
    draw();
  });

  // Drag gamit ang mouse o daliri
  canvas.addEventListener("pointerdown", (e) => {
    canvas.setPointerCapture(e.pointerId);
    last = { x: e.clientX, y: e.clientY };
  });
  canvas.addEventListener("pointermove", (e) => {
    if (!last) return;
    const ratio = OUTPUT / canvas.clientWidth;
    x += (e.clientX - last.x) * ratio;
    y += (e.clientY - last.y) * ratio;
    last = { x: e.clientX, y: e.clientY };
    draw();
  });
  ["pointerup", "pointercancel"].forEach((type) =>
    canvas.addEventListener(type, () => (last = null)),
  );

  // Arrow keys para sa keyboard users
  canvas.addEventListener("keydown", (e) => {
    const moves = {
      ArrowLeft: [-10, 0],
      ArrowRight: [10, 0],
      ArrowUp: [0, -10],
      ArrowDown: [0, 10],
    };
    if (!moves[e.key]) return;
    e.preventDefault();
    x += moves[e.key][0];
    y += moves[e.key][1];
    draw();
  });

  dialog
    .querySelector(".cancel")
    .addEventListener("click", () => dialog.close());
  // ---------- Save sa sariling backend ----------
  const AVATAR_URL = "https://mypsbbbackend.onrender.com/api/avatar";

  function getToken() {
    try {
      return JSON.parse(localStorage.getItem("currentUser"))?.token;
    } catch {
      return null;
    }
  }

  let hasNewPhoto = false;

  // Kopya ng picture sa browser para lumabas agad pagbukas ng page
  function getCacheKey() {
    try {
      const id = JSON.parse(localStorage.getItem("currentUser"))?.id;
      return id ? `avatar_${id}` : null;
    } catch {
      return null;
    }
  }

  function cachePhoto(photo) {
    const key = getCacheKey();
    if (!key) return;
    try {
      if (photo) localStorage.setItem(key, photo);
      else localStorage.removeItem(key);
    } catch (err) {
      console.error("Cache avatar error:", err);
    }
  }

  const cached = getCacheKey() && localStorage.getItem(getCacheKey());
  if (cached) preview.src = cached;

  // Pag-load ng page: kunin ang naka-save na picture
  if (getToken()) {
    fetch(AVATAR_URL, { headers: { Authorization: `Bearer ${getToken()}` } })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        // Huwag patungan kung may bago nang pinili habang naglo-load
        if (!data || hasNewPhoto) return;
        if (data.photo) {
          preview.src = data.photo;
          cachePhoto(data.photo);
        }
      })
      .catch((err) => console.error("Load avatar error:", err));
  }

  dialog.querySelector(".save").addEventListener("click", async () => {
    // Paliitin sa 256x256 JPEG para magaan i-save
    const small = document.createElement("canvas");
    small.width = small.height = 256;
    const sctx = small.getContext("2d");
    sctx.fillStyle = "#fff";
    sctx.fillRect(0, 0, 256, 256);
    sctx.drawImage(canvas, 0, 0, 256, 256);
    const photo = small.toDataURL("image/jpeg", 0.85);
    dialog.close();

    const token = getToken();
    if (!token) return showToast("Please log in first.", "error");

    // Ipakita agad, kahit hindi pa tapos mag-save
    const oldPhoto = preview.src;
    hasNewPhoto = true;
    preview.src = photo;
    showToast("Saving photo...");

    try {
      const res = await fetch(AVATAR_URL, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ photo }),
      });
      if (!res.ok) throw new Error(`Status ${res.status}`);
      cachePhoto(photo);
      showToast("Profile photo saved.");
    } catch (err) {
      console.error("Save avatar error:", err);
      preview.src = oldPhoto; // ibalik ang dati kapag hindi na-save
      showToast("Couldn't save the photo. Please try again.", "error");
    }
  });

  // ---------- Pagpili ng file ----------
  input.addEventListener("change", () => {
    const file = input.files[0];
    input.value = ""; // para mapili ulit ang parehong file
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      showToast("Only image files are allowed.", "error");
      return;
    }
    if (file.size > MAX_SIZE) {
      showToast("File is too large. Maximum size is 2MB.", "error");
      return;
    }

    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      URL.revokeObjectURL(url);
      if (image.naturalWidth < MIN_SIDE || image.naturalHeight < MIN_SIDE) {
        showToast(
          "Image is too small. It must be at least 200x200 pixels.",
          "error",
        );
        return;
      }
      openCropper(image);
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      showToast("Couldn't read the image. Please choose another one.", "error");
    };
    image.src = url;
  });
})();

function updateAccVer() {
  const accVer = document.getElementById("AccVer");
  const user = getSavedUser();
  if (!accVer || !user) return;

  const status = localStorage.getItem(`status_${user.id}`);
  const until = Number(localStorage.getItem(`accVerRemindUntil_${user.id}`)) || 0;
  const waitMs = until - Date.now();

  clearTimeout(window.accVerTimer);

  // lalabas lang kung unverified AT tapos na ang 1 hour
  accVer.style.display = status === "unverified" && waitMs <= 0 ? "flex" : "none";

  // kung naghihintay pa, i-check ulit pagdating ng oras
  if (waitMs > 0) window.accVerTimer = setTimeout(updateAccVer, waitMs);
}

function remind() {
  const user = getSavedUser();
  if (!user) return;

  localStorage.setItem(`accVerRemindUntil_${user.id}`, Date.now() + 3600000);
  updateAccVer();
}

(() => {
  const API = "https://mypsbbbackend.onrender.com";
  const LABELS = {
    unverified: "Basic Account",
    semi_verified: "Semi-Verified",
    verified: "Fully Verified",
  };

  let user;
  try {
    user = JSON.parse(localStorage.getItem("currentUser"));
  } catch {
    user = null;
  }
  if (!user?.token) return;

  const badge = document.getElementById("userStatus");
  const accVer = document.getElementById("AccVer");
  if (!badge && !accVer) return;

  const key = `status_${user.id}`;

  function setStatus(status) {
    if (badge) {
      badge.textContent = LABELS[status] || "Basic Account";
      badge.className = `status-badge ${status}`;
      badge.hidden = false;
    }

    // lalabas lang kapag unverified
    if (accVer) {
      updateAccVer();
    }
  }

  // 1. ipakita agad ang huling status
  const cached = localStorage.getItem(key);
  if (cached) setStatus(cached);

  // 2. kunin ang totoong status sa server
  async function loadStatus() {
    try {
      const res = await fetch(`${API}/api/me`, {
        headers: { Authorization: `Bearer ${user.token}` },
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.message);

      localStorage.setItem(key, data.status);
      setStatus(data.status);
    } catch (error) {
      console.error("Status error:", error);
      if (!cached && badge) badge.textContent = "Status unavailable";
    }
  }

  loadStatus();
})();

function setActive(isLoan) {
  document.querySelector(".thisSet").classList.toggle("loan", isLoan);
}

function goTo(page, isLoan) {
  setActive(isLoan);
  setTimeout(() => {
    window.location.href = page;
  }, 350);
}

function onDashboard() {
  goTo("/dashboard.html", false);
}

function onLoan() {
  goTo("/loan.html", true);
}

// tuwing magbubukas ang page (pati pag Back), ipwesto sa tamang side
window.addEventListener("pageshow", () => {
  setActive(window.location.pathname.includes("loan"));
});