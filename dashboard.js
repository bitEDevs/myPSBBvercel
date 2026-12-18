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
  "resetPass.html": "recover"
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

const API_URL = "https://mypsbbbackend.onrender.com";

const JWT_ENDPOINT = `${API_URL}/api/check-session`;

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
  balDisplay.textContent = isHidded ? "₱ ••••••" : balDisplay.dataset.balance;
});

// Nilagyan ng quotes ang 'data-balance' para hindi mag-error
observer.observe(balDisplay, {
  attributes: true,
  attributeFilter: ["data-balance"],
});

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
