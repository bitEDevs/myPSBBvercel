"use strict";

const API_URL = "https://mypsbbbackend.onrender.com";
const JWT_ENDPOINT = `${API_URL}/api/check-session`;

// ========================================
// SESSION CHECK
// ========================================

(async () => {
  const currentPage = window.location.pathname.split("/").pop();

  let user;

  try {
    user = JSON.parse(localStorage.getItem("currentUser"));
  } catch {
    user = null;
  }

  if (currentPage === "index.html" || currentPage === "loginPage.html") {
    if (!user || !user.token) return;

    try {
      const res = await fetch(JWT_ENDPOINT, {
        headers: { Authorization: `Bearer ${user.token}` },
      });

      if (res.ok) {
        window.location.replace("/index2.html");
        return;
      }

      if (res.status === 401 || res.status === 403) {
        localStorage.removeItem("currentUser");
      }
    } catch (err) {
      console.error("JWT check failed:", err);
    }
    return;
  }

  if (!user || !user.token) {
    window.location.replace("/index.html");
    return;
  }

  try {
    const res = await fetch(JWT_ENDPOINT, {
      headers: { Authorization: `Bearer ${user.token}` },
    });

    if (res.status === 401 || res.status === 403) {
      localStorage.removeItem("currentUser");
      window.location.replace("/index.html");
    }
  } catch (err) {
    console.error("JWT check failed:", err);
  }
})();

// ========================================
// URL MASKING
// ========================================

(function maskUrlPro() {
  const isLocal =
    window.location.hostname === "localhost" ||
    window.location.hostname === "127.0.0.1";

  const array = new Uint8Array(64);
  window.crypto.getRandomValues(array);

  const longHex = Array.from(array, (b) => b.toString(16).padStart(2, "0")).join("");
  const randomUuid = crypto.randomUUID().replace(/-/g, "");
  const extraToken = `${longHex}${randomUuid}`;

  if (isLocal) {
    window.history.replaceState(
      null,
      "",
      `${window.location.pathname}?sid=${extraToken}&v=${Date.now().toString(36)}`
    );
    return;
  }

  const path = window.location.pathname;
  const page = path.split("/").pop();

  const routeMap = {
    "": "welcome",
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
    "receiveMoney.html": "receive",
    "receipt": "receipt",
    "receipt.html": "receipt",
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

function setLoader(visible) {
  const loader = $("loader");
  if (loader) loader.style.display = visible ? "flex" : "none";
}

// 1. LOADER
window.addEventListener("load", function () {
  setLoader(false);
});

// ========================================
// SEND MONEY ELEMENTS
// ========================================

const recipientInput = document.getElementById("recipientInput");
const recipientResult = document.getElementById("recipientResult");

const messageInput = document.getElementById("transferMessage");
const amountInput = document.getElementById("amountInput");
const amountLayout = document.getElementById("amntLayout");

// Confirm receipt (#mainReceipt)
const receiptName = document.getElementById("receiptName");
const accNoReceipt = document.getElementById("accNoReceipt");
const BalReceipt = document.getElementById("BalReceipt");
const AmntReceipt = document.getElementById("AmntReceipt");
const MessReceipt = document.getElementById("MessReceipt");
const TotalReceipt = document.getElementById("TotalReceipt");
const receiptTitle = document.querySelector("#mainReceipt h1");

// Final receipt (#sentReceipt) - unique IDs
const sentReceiptName = document.getElementById("sentReceiptName");
const sentAccNoReceipt = document.getElementById("sentAccNoReceipt");
const sentAmntReceipt = document.getElementById("sentAmntReceipt");
const dateTransac = document.getElementById("dateTransac");
const sentRef = document.getElementById("sentRef");

const sendBtn = document.getElementById("sendBtn");
const conBtn = document.getElementById("conBtn");
const sendMoneyForm = document.getElementById("sendMoneyForm");

const transactionResult = document.getElementById("transactionResult");
const availableBal = document.getElementById("availableBal");

const Amnt_Mess = document.getElementById('amont-messDiv');

const MAX_MESSAGE_LENGTH = 100;

if (sendMoneyForm) sendMoneyForm.noValidate = true;

// ========================================
// STATE
// ========================================

let verifiedRecipient = null;
let verifiedAccountNo = null;

let lookupTimer = null;
let lookupSeq = 0;

let isSending = false;
let proceeding = false;

let confirmStep = false;
let transferComplete = false;
let pending = null;

let currentBalance = null;
let balanceLoaded = false;
let balanceLoading = false;
let balanceError = null;

// ========================================
// HELPERS
// ========================================

function setRecipientResult(message, status = "") {
  if (!recipientResult) return;
  recipientResult.textContent = message;
  recipientResult.className = status;
}

function showTransactionResult(message, status = "") {
  if (!transactionResult) return;
  transactionResult.textContent = message;
  transactionResult.className = status;
}

function clearTransactionResult() {
  if (!transactionResult) return;
  transactionResult.textContent = "";
  transactionResult.className = "";
}

function clearRecipientResult() {
  if (!recipientResult) return;
  recipientResult.textContent = "";
  recipientResult.className = "";
}

function formatPeso(amount) {
  if (typeof PSBB === "undefined" || typeof PSBB.peso !== "function") {
    return "₱ " + Number(amount).toFixed(2);
  }
  return PSBB.peso(amount);
}

const MASK_CHAR = "•";

function maskNameLocal(name) {
  return String(name)
    .split(/\s+/)
    .map((w) => {
      if (w.length <= 1) return w;
      if (w.length === 2) return w[0] + MASK_CHAR;
      if (w.length <= 4) {
        return w[0] + MASK_CHAR.repeat(w.length - 2) + w[w.length - 1];
      }
      return w.slice(0, 2) + MASK_CHAR.repeat(w.length - 3) + w[w.length - 1];
    })
    .join(" ");
}

function syncButtons() {
  const ready =
    !!verifiedAccountNo && balanceLoaded && !balanceLoading && !isSending;

  if (conBtn) {
    conBtn.disabled = !ready;
    conBtn.textContent = "Continue";
  }

  if (sendBtn) {
    if (transferComplete) {
      sendBtn.disabled = false;
      sendBtn.textContent = "View Receipt";
    } else {
      sendBtn.disabled = !ready;
      sendBtn.textContent = isSending
        ? "Processing Transaction..."
        : "Send Money";
    }
  }
}

function setSending(sending) {
  isSending = sending;
  syncButtons();
}

// ========================================
// SCREENS
// ========================================

const SCREEN_IDS = ["backBtn", "h1", "main", "mainReceipt", "sentReceipt"];

function hideAll() {
  SCREEN_IDS.forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.style.display = "none";
  });
}

function showOnly(id, display = "flex") {
  hideAll();
  const el = document.getElementById(id);
  if (el) el.style.display = display;
}

function showFormScreen() {
  const restore = (id) => {
    const el = document.getElementById(id);
    if (el) el.style.display = "";
  };
  restore("backBtn");
  restore("h1");
  restore("main");

  const receipt = document.getElementById("mainReceipt");
  if (receipt) receipt.style.display = "none";

  const sent = document.getElementById("sentReceipt");
  if (sent) sent.style.display = "none";
}

function showReceiptScreen() {
  showOnly("mainReceipt", "flex");
}

function finalReceipt() {
  showOnly("sentReceipt", "flex");
}

function backToSend() {
  if (isSending) return;

  if (transferComplete) {
    transferComplete = false;
    if (receiptTitle) receiptTitle.textContent = "Confirm Transfer";
    if (sendBtn) sendBtn.type = "submit";
    loadBalance();
  }

  confirmStep = false;
  pending = null;

  showFormScreen();
  syncButtons();
}

function goBack() {
  window.location.href = "/dashboard.html";
}

function backToDash() {
  window.location.href = "/dashboard.html";
}

function formatDateTime(iso) {
  let d = new Date(iso);
  if (Number.isNaN(d.getTime())) d = new Date();

  return d.toLocaleString("en-PH", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Manila",
  });
}

function fillReceipt(v) {
  if (receiptName) receiptName.textContent = v.masked;
  if (accNoReceipt) accNoReceipt.textContent = v.accountNo;
  if (BalReceipt) BalReceipt.textContent = formatPeso(currentBalance);
  if (AmntReceipt) AmntReceipt.textContent = formatPeso(v.amount);
  if (MessReceipt) MessReceipt.textContent = "Personal Savings";
  if (TotalReceipt) TotalReceipt.textContent = formatPeso(v.amount);
}

function fillSentReceipt(v, result) {
  if (sentReceiptName) sentReceiptName.textContent = v.masked;
  if (sentAccNoReceipt) sentAccNoReceipt.textContent = v.accountNo;
  if (sentAmntReceipt) sentAmntReceipt.textContent = formatPeso(v.amount);
  if (dateTransac) dateTransac.textContent = formatDateTime(result?.createdAt);
  if (sentRef) sentRef.textContent = result?.refNo || "N/A";
}

// ========================================
// BALANCE
// ========================================

let balancePromise = null;

function loadBalance() {
  if (!balancePromise) {
    balancePromise = doLoadBalance().finally(() => {
      balancePromise = null;
    });
  }
  return balancePromise;
}

async function doLoadBalance() {
  balanceLoading = true;
  balanceLoaded = false;
  balanceError = null;
  syncButtons();

  if (availableBal) {
    availableBal.textContent = "Available balance: " + formatPeso(currentBalance);
  }

  try {
    if (typeof PSBB === "undefined" || typeof PSBB.getBalance !== "function") {
      throw new Error("Wallet API is unavailable. Check notif-api.js loading order.");
    }

    const response = await PSBB.getBalance();
    if (
      !response ||
      response.success !== true ||
      response.balance === undefined ||
      response.balance === null
    ) {
      throw new Error(response?.message || "Unable to load wallet balance.");
    }

    const parsedBalance = Number(response.balance);
    if (!Number.isFinite(parsedBalance) || parsedBalance < 0) {
      throw new Error("Invalid wallet balance received from server.");
    }

    currentBalance = parsedBalance;
    balanceLoaded = true;

    if (availableBal) {
      availableBal.textContent = "Available balance: " + formatPeso(currentBalance);
    }

    return true;
  } catch (err) {
    currentBalance = null;
    balanceLoaded = false;
    balanceError = err.message || "Wallet balance could not be loaded.";

    if (availableBal) {
      availableBal.textContent = "Balance unavailable";
    }

    console.error("Balance load failed:", err);
    showToast("Unable to load wallet balance. " + balanceError, "error");
    return false;
  } finally {
    balanceLoading = false;
    syncButtons();
  }
}

loadBalance();

// ========================================
// RECIPIENT VERIFICATION
// ========================================

async function validateRecipientAccount(accountNo) {
  if (!/^\d{10}$/.test(accountNo)) {
    throw new Error("");
  }

  if (
    typeof PSBB === "undefined" ||
    typeof PSBB.verifyRecipientAccount !== "function"
  ) {
    throw new Error("Recipient verification API is unavailable.");
  }

  const result = await PSBB.verifyRecipientAccount(accountNo);
  if (!result || result.success !== true) {
    throw new Error("");
    clearRecipientResult();
    setLoader(false);
  }
  if (result.exists !== true) {
    throw new Error("Account does not exist.");
    setLoader(false);
  }

  const returnedAccountNo = String(result.accountNo || accountNo);
  if (returnedAccountNo !== accountNo) {
    throw new Error("Account verification mismatch.");
    setLoader(false)
  }

  const masked =
    result.masked || (result.username ? maskNameLocal(result.username) : "");
  if (!masked) {
    throw new Error("Recipient name is unavailable.");
    setLoader(false)
  }

  if (result.success) {
    clearRecipientResult()
  }

  return { masked, accountNo: returnedAccountNo };
}

if (recipientInput) {
  recipientInput.addEventListener("input", () => {
    clearTimeout(lookupTimer);
    lookupSeq++;

    verifiedRecipient = null;
    verifiedAccountNo = null;
    syncButtons();
    clearTransactionResult();

    const accountNo = recipientInput.value.trim();
    if (!accountNo) {
      setRecipientResult("");
      return;
    }
    if (accountNo.length < 10) {
      Amnt_Mess.style.display = "none";
      clearRecipientResult();
      return;
    }
    if (!/^\d+$/.test(accountNo)) {
      setRecipientResult("Account number must contain digits only.", "error");
      return;
    }
    if (accountNo.length !== 10) {
      setRecipientResult("Enter a valid 10-digit account number.", "error");
      return;
    }

    lookupTimer = setTimeout(async () => {
      const currentSeq = lookupSeq;
      setLoader(true)
      try {
        const recipient = await validateRecipientAccount(accountNo);
        if (currentSeq !== lookupSeq) return;

        verifiedRecipient = recipient.masked;
        verifiedAccountNo = recipient.accountNo;
        Amnt_Mess.style.display = "flex";
        setLoader(false);
        syncButtons();
      } catch (error) {
        if (currentSeq !== lookupSeq) return;

        verifiedRecipient = null;
        verifiedAccountNo = null;
        syncButtons();
        setRecipientResult(error.message, "error");
        setLoader(false)
      }
    }, 400);
  });
}

// ========================================
// FORM VALIDATION & FLOW
// ========================================

function validateTransferForm() {
  if (!verifiedAccountNo) {
    return { error: "Please verify the recipient account first." };
  }

  if (recipientInput?.value.trim() !== verifiedAccountNo) {
    verifiedRecipient = null;
    verifiedAccountNo = null;
    syncButtons();
    return { error: "Recipient account changed. Please verify again." };
  }

  const message = messageInput ? messageInput.value.trim() : "";
  if (message.length > MAX_MESSAGE_LENGTH) {
    return { error: `Message must be ${MAX_MESSAGE_LENGTH} characters or less.` };
  }

  const amountText = amountInput ? amountInput.value.trim() : "";
  const amount = Number(amountText);

  if (!amountText || !Number.isFinite(amount) || amount <= 0) {
    return { error: "Please enter a valid transfer amount." };
  }
  if (!/^\d+(\.\d{1,2})?$/.test(amountText)) {
    return { error: "Amount must not exceed 2 decimal places." };
  }

  return {
    accountNo: verifiedAccountNo,
    masked: verifiedRecipient,
    amountText,
    amount,
    message,
  };
}

async function proceedBtn() {
  if (isSending || proceeding) return;
  proceeding = true;
  setLoader(true)

  try {
    clearTransactionResult();
    const v = validateTransferForm();
    if (v.error) {
      showToast(v.error, "error");
      return;
    }

    const balanceOK = await loadBalance();
    if (!balanceOK || currentBalance === null) {
      showToast(
        "Cannot continue because your balance could not be loaded.",
        "error"
      );
      return;
    }

    if (v.amount > currentBalance) {
      showToast(
        "Insufficient balance. Available: " + formatPeso(currentBalance),
        "error"
      );
      return;
    }

    pending = v;
    confirmStep = true;

    fillReceipt(v);
    showReceiptScreen();
    syncButtons();
    setLoader(false)
  } finally {
    proceeding = false;
  }
}

function failToForm(message) {
  confirmStep = false;
  pending = null;
  showFormScreen();
  showToast(message, "error");
}

if (sendMoneyForm) {
  sendMoneyForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (isSending || transferComplete) return;
    setLoader(true)

    if (!confirmStep || !pending) {
      await proceedBtn();
      return;
    }

    const p = pending;
    clearTransactionResult();
    setSending(true);

    let transferDone = false;

    try {
      const balanceOK = await loadBalance();
      if (!balanceOK || currentBalance === null) {
        throw new Error("Cannot send money because your balance could not be loaded.");
      }

      if (p.amount > currentBalance) {
        throw new Error("Insufficient balance. Available: " + formatPeso(currentBalance));
      }

      const result = await PSBB.expressSend(p.accountNo, p.amountText, p.message);
      if (!result || result.success !== true) {
        throw new Error(result?.message || "Transfer failed.");
      }

      transferDone = true;
      transferComplete = true;
      confirmStep = false;
      pending = null;

      verifiedRecipient = null;
      verifiedAccountNo = null;

      fillSentReceipt(p, result);
      await loadBalance();

      setAmountWarning(false);
      if (amountInput) amountInput.value = "";
      if (messageInput) messageInput.value = "";
      if (recipientInput) recipientInput.value = "";
      setRecipientResult("");

      finalReceipt();
      setLoader(false)
    } catch (error) {
      if (transferDone) {
        console.error("Post-transfer display error:", error);
        fillSentReceipt(p, {});
        finalReceipt();
      } else {
        console.error("Send Money Error:", error);
        failToForm(error.message || "Transaction failed. Please try again.");
      }
    } finally {
      setSending(false);
    }
  });
}

// ========================================
// AMOUNT WARNING
// ========================================

function setAmountWarning(tooMuch) {
  const availableEl = document.getElementById("availableBal");
  if (amountLayout) amountLayout.classList.toggle("active", tooMuch);
  if (amountInput) amountInput.classList.toggle("active", tooMuch);
  if (availableEl) availableEl.style.display = tooMuch ? "none" : "";
}

if (amountInput) {
  amountInput.addEventListener("input", () => {
    const amount = Number(amountInput.value);
    const tooMuch =
      balanceLoaded &&
      currentBalance !== null &&
      amountInput.value.trim() !== "" &&
      Number.isFinite(amount) &&
      amount > currentBalance;

    setAmountWarning(tooMuch);
    if (tooMuch) {
      showTransactionResult("Insufficient balance.", "error");
    } else {
      clearTransactionResult();
    }
  });
}