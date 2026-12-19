const API_URL = "https://mypsbbbackend.onrender.com";
const JWT_ENDPOINT = `${API_URL}/api/check-session`;

(async () => {
  // 1. Pigilan ang loop kung nasa landing/login page na ang user
  const currentPage = window.location.pathname.split("/").pop();
  if (currentPage === "ladingIndex.html" || currentPage === "loginPage.html") {
    return;
  }

  try {
    const user = JSON.parse(localStorage.getItem("currentUser"));

    // 2. Kung walang token, redirect agad nang hindi na nagfe-fetch
    if (!user || !user.token) {
      window.location.replace("ladingIndex.html");
      return;
    }

    const res = await fetch(JWT_ENDPOINT, {
      headers: { Authorization: `Bearer ${user.token}` },
    });

    // 3. I-redirect lang kung explicit na unauthorized (401/403), hindi pag nag-timeout ang Render
    if (res.status === 401 || res.status === 403) {
      localStorage.removeItem("currentUser");
      window.location.replace("ladingIndex.html");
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
  "inbox.html": "message"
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

// ===== WALLET BALANCE + INBOX BADGE =====

async function loadWallet() {
  try {
    const { balance } = await PSBB.getBalance();
    // Ang observer mo na ang bahala sa hide/show (eye icon)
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
  loadWallet();
  loadBadge();
}

// Hindi na-run ang code kapag nasa landing/login page (bumabalik agad ang unang bahagi ng file)
refreshDashboard();
setInterval(() => !document.hidden && refreshDashboard(), 15000);
document.addEventListener("visibilitychange", () => !document.hidden && refreshDashboard());