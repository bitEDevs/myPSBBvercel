// ========================================
// URL MASKING
// ========================================
(function maskUrlPro() {
  const isLocal =
    window.location.hostname === "localhost" ||
    window.location.hostname === "127.0.0.1";

  // Gumagana kahit HTTP (hindi tulad ng crypto.randomUUID)
  const randomHex = (bytes) =>
    Array.from(window.crypto.getRandomValues(new Uint8Array(bytes)), (b) =>
      b.toString(16).padStart(2, "0"),
    ).join("");

  const shortToken = randomHex(16);
  const extraToken = `${randomHex(64)}${shortToken}`;

  if (isLocal) {
    window.history.replaceState(
      null,
      "",
      `${window.location.pathname}?sid=${extraToken}&v=${Date.now().toString(36)}`,
    );
    return;
  }

  const path = window.location.pathname;
  const page = path.split("/").pop();

  const routeMap = {
    "": "welcome",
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
    receipt: "receipt",
    "receipt.html": "receipt",
    deposit: "deposit",
    "deposit.html": "deposit",
  };

  let prefix = routeMap[page];
  if (!prefix && path.startsWith("/s/")) {
    prefix = path.split("/")[2];
  }

  if (prefix) {
    const newUrl = `/s/${prefix}/${extraToken}?sid=${shortToken}&v=${Date.now().toString(36)}`;
    window.history.replaceState(null, "", newUrl);
  }
})();

// ========================================
// HELPERS
// ========================================
function goBack() {
  window.location.href = "/dashboard.html";
}

function $(id) {
  return document.getElementById(id);
}

function setLoader(visible) {
  const loader = $("loader");
  if (loader) loader.style.display = visible ? "flex" : "none";
}

function showToast(mess) {
  const container = $("toastNotif");
  if (!container) return;

  const toastEff = document.createElement("div");
  toastEff.className = "toastNotif";
  toastEff.textContent = mess;
  container.appendChild(toastEff);

  setTimeout(() => {
    toastEff.classList.add("outs");
    setTimeout(() => toastEff.remove(), 600);
  }, 2000);
}

window.addEventListener("load", () => setLoader(false));

// ========================================
// QR DEPOSIT
// ========================================
let qrCode = null;

// Para tama ang ñ at iba pang special characters sa QR
function toUtf8Binary(text) {
  return String.fromCharCode(...new TextEncoder().encode(text));
}

function conDep() {
  const amountVal = Number($("typedAmount").value.trim());
  const accName = $("typedName").value.toUpperCase().trim();
  const accNo = $("typedNo").value.trim();

  if (!amountVal || amountVal <= 0) {
    showToast("Please enter a valid deposit amount.");
    return;
  }
  if (!accName) {
    showToast("Please enter your Account Name.");
    return;
  }
  if (!/^\d{10}$/.test(accNo)) {
    showToast("Please enter a valid 10-digit Account No.");
    return;
  }
  if (typeof QRCodeStyling === "undefined") {
    showToast("QR library failed to load. Check your internet connection.");
    return;
  }

  const refNo =
    "PSBB-" + Date.now() + "-" + Math.floor(1000 + Math.random() * 9000);

  const payload = JSON.stringify({
    bank: "PSBB",
    ref: refNo,
    accountName: accName,
    accountNo: accNo,
    amount: amountVal.toFixed(2),
    currency: "PHP",
  });

  qrCode = new QRCodeStyling({
    width: 220,
    height: 220,
    type: "svg",
    data: toUtf8Binary(payload),
    margin: 8,
    dotsOptions: { color: "#0b468c", type: "rounded" },
    backgroundOptions: { color: "#ffffff" },
    cornersSquareOptions: { type: "extra-rounded", color: "#00b050" },
    qrOptions: { errorCorrectionLevel: "M" },
  });

  const canvas = $("qr-canvas");
  canvas.innerHTML = "";
  qrCode.append(canvas);

  const formattedAmt = amountVal.toLocaleString("en-PH", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

  $("ref-display").textContent = `Ref: ${refNo} | ₱${formattedAmt}`;
  $("acc-display").textContent = `${accName} (${accNo})`;

  $("depositForm").style.display = "none";
  $("resultQrBox").style.display = "flex";
}

function editDeposit() {
  $("resultQrBox").style.display = "none";
  $("depositForm").style.display = "flex";
}

function downloadQR() {
  if (!qrCode) return;
  qrCode.download({ name: "PSBB-deposit-qr", extension: "png" });
}