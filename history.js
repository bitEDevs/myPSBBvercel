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

async function loadTransactions() {
  const loader = document.getElementById("textL");
  const user = JSON.parse(localStorage.getItem("currentUser") || "null");
  if (!user?.token) return console.log("Login first");

  try {
    const res = await fetch(`${API_URL}/api/transactions`, {
      headers: { Authorization: `Bearer ${user.token}` },
    });

    const data = await res.json();
    if (!data.success) return console.log(data.message);

    const bodyT = document.getElementById("transacBody");
    bodyT.textContent = "";
    let lastDate = "";

    function dateLabel(createdAt) {
      const date = new Date(createdAt);
      const today = new Date();
      const yesterday = new Date();
      yesterday.setDate(today.getDate() - 1);

      if (date.toLocaleDateString() === today.toLocaleDateString())
        return "Today";
      if (date.toLocaleDateString() === yesterday.toLocaleDateString())
        return "Yesterday";
      return date.toLocaleDateString("en-ph");
    }

    function formatAmount(n) {
      return Number(n).toLocaleString("en-us");
    }

    function showDetails(t) {
      const id = t.type === "sent" ? "sentWrap" : "receivedWrap";
      const wrap = $(id);

      const fill = (cls, value) =>
        wrap.querySelectorAll(cls).forEach((el) => (el.textContent = value));

      fill(
        ".amt",
        "PHP " +
          Number(t.amount).toLocaleString("en-PH", {
            minimumFractionDigits: 2,
          }),
      );
      fill(".acc", t.accountNo);
      fill(".ref", t.refNo);
      fill(".date", new Date(t.createdAt).toLocaleString("en-PH"));

      show(id);
      wrap.querySelector(".closeBtn").onclick = () => hide(id);

      hide("sentWrap");
      hide("receivedWrap");
      show("transacWrapper");
      show(id);

      wrap.querySelector(".closeBtn").onclick = () => {
        const parent = $("transacWrapper");
        parent.classList.add('out-Ani');
        setTimeout(() => {
          hide("transacWrapper");
          parent.classList.remove('out-Ani')
        }, 1000)
      };

    }

    data.transactions.forEach((t) => {
      const date = dateLabel(t.createdAt);

      // isang header lang kada petsa
      if (date !== lastDate) {
        const header = document.createElement("span");
        header.textContent = date;
        header.className = "dateStyle";
        bodyT.appendChild(header);
        lastDate = date;
      }

      const row = document.createElement("div");
      row.className = "mainContent";

      const type = document.createElement("span");
      type.textContent = t.type === "sent" ? "Send Money" : "Money Received";

      const amount = document.createElement("span");
      amount.textContent =
        (t.type === "sent" ? "- " : "+ ") + formatAmount(t.amount);

      row.appendChild(type);
      row.appendChild(amount);
      row.onclick = () => showDetails(t);
      bodyT.appendChild(row);
    });
  } catch {
    loader.textContent = "Error in loading history. Please refresh again";
  } finally {
    loader.style.display = "none";
  }
}
loadTransactions();
