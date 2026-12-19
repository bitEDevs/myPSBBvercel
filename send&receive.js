"use strict";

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
  "receiveMoney.html": "receive",
  "receipt": "receipt",
  "receipt.html": "receipt"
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

// ========================================
// PSBB SEND MONEY
// Recipient validation using 10-digit account number
// ========================================


// ===== HTML ELEMENTS =====

const recipientInput = document.getElementById("recipientInput");
const recipientResult = document.getElementById("recipientResult");
const messageInput = document.getElementById("transferMessage");
const receiptName = document.getElementById('receiptName');
const accNoReceipt = document.getElementById('accNoReceipt');
const AmntReceipt = document.getElementById('AmntReceipt');
const MessReceipt = document.getElementById('MessReceipt');
// FIX: tinanggal ang `const message = messageInput.value.trim();` dito.
// Isang beses lang iyon nababasa pagka-load ng page (laging walang laman).
// Binabasa na ang message sa loob ng submit handler.

const amountInput = document.getElementById("amountInput");

const sendBtn = document.getElementById("sendBtn");
const sendMoneyForm = document.getElementById("sendMoneyForm");

const transactionResult = document.getElementById("transactionResult");

const MAX_MESSAGE_LENGTH = 100; // tugma sa limit ng server


// ===== STATE VARIABLES =====

let verifiedRecipient = null; // NAKA-MASK na pangalan (galing sa server)
let verifiedAccountNo = null;

let lookupTimer = null;
let lookupSeq = 0;

let isSending = false;

let currentBalance = null; // number, galing sa server (null kung hindi pa nakuha)


// ===== HELPERS =====

function setRecipientResult(message, status = "") {
  recipientResult.textContent = message;
  recipientResult.className = status;
}

function showTransactionResult(message, status = "") {
  transactionResult.textContent = message;
  transactionResult.className = status;
}

function clearTransactionResult() {
  transactionResult.textContent = "";
  transactionResult.className = "";
}

function formatPeso(amount) {
  return PSBB.peso(amount);
}

function setSending(sending) {
  isSending = sending;

  sendBtn.disabled = sending || !verifiedAccountNo;

  sendBtn.textContent = sending
    ? "Processing Transaction..."
    : "Send Money";
}

function sendMo() {
    window.location.href = "/receipt.html"
}


// ===== BALANCE (galing sa backend) =====

async function loadBalance() {
  try {
    const { balance } = await PSBB.getBalance();

    // String ang balance mula sa server (NUMERIC), kaya gawing Number
    currentBalance = Number(balance);

    // Ipinapakita kung may <div id="availableBal"></div> sa HTML
    const el = document.getElementById("availableBal");
    if (el) el.textContent = "Available balance: " + formatPeso(currentBalance);
  } catch (err) {
    currentBalance = null;
    console.warn("Balance load failed:", err.message);
  }
}

loadBalance();


// ========================================
// OFFICIAL ACCOUNT NUMBER VALIDATION
// ========================================

async function validateRecipientAccount(accountNo) {

  // 1. Format validation
  if (!/^\d{10}$/.test(accountNo)) {
    throw new Error("Enter a valid 10-digit account number.");
  }

  // 2. Ensure API method exists
  if (typeof PSBB.verifyRecipientAccount !== "function") {
    throw new Error("Recipient verification API is unavailable.");
  }

  // 3. Query the backend database
  const result = await PSBB.verifyRecipientAccount(accountNo);

  // 4. Check actual backend response
  if (!result || result.success === false) {
    throw new Error(result?.message || "Account number not found.");
  }

  // 5. Ensure a real account record was returned
  //    (naka-mask na ang pangalan: result.masked, wala nang result.username)
  if (!result.masked || !result.accountNo) {
    throw new Error("No registered account found.");
  }

  // 6. Confirm the returned account matches the requested account
  if (String(result.accountNo) !== accountNo) {
    throw new Error("Account verification mismatch.");
  }

  // 7. Reject inactive or restricted recipients if backend provides status
  if (
    result.active === false ||
    result.is_active === false ||
    result.canReceive === false
  ) {
    throw new Error("This account cannot receive transfers.");
  }

  return {
    masked: result.masked,
    accountNo: String(result.accountNo)
  };
}


// ========================================
// RECIPIENT ACCOUNT LOOKUP
// ========================================

recipientInput.addEventListener("input", () => {

  clearTimeout(lookupTimer);

  // Invalidate previous lookup
  lookupSeq++;

  verifiedRecipient = null;
  verifiedAccountNo = null;

  sendBtn.disabled = true;

  clearTransactionResult();

  const accountNo = recipientInput.value.trim();

  // Empty input
  if (!accountNo) {
    setRecipientResult("");
    return;
  }

  // Reject non-digit input
  if (!/^\d+$/.test(accountNo)) {
    setRecipientResult(
      "Account number must contain digits only.",
      "error"
    );
    return;
  }

  // Check length before querying backend
  if (accountNo.length !== 10) {
    setRecipientResult(
      "Enter a valid 10-digit account number.",
      "error"
    );
    return;
  }

  setRecipientResult(
    "Checking registered account...",
    "checking"
  );

  // Debounce lookup
  lookupTimer = setTimeout(async () => {

    const currentSeq = lookupSeq;

    try {

      const recipient = await validateRecipientAccount(accountNo);

      // Ignore stale responses
      if (currentSeq !== lookupSeq) return;

      verifiedRecipient = recipient.masked; // naka-mask na ang laman nito
      verifiedAccountNo = recipient.accountNo;

      setRecipientResult(
        "✓ Registered account verified\nRecipient: " +
        recipient.masked,
        "success"
      );

      sendBtn.disabled = false;

    } catch (error) {

      if (currentSeq !== lookupSeq) return;

      verifiedRecipient = null;
      verifiedAccountNo = null;

      sendBtn.disabled = true;

      // Dito lalabas ang "Account number not found." at iba pang error
      setRecipientResult(error.message, "error");
      showToast(error.message);
    }

  }, 400);

});


// ========================================
// SEND MONEY TRANSACTION
// ========================================

sendMoneyForm.addEventListener("submit", async (event) => {

  event.preventDefault();

  if (isSending) return;

  clearTransactionResult();

  // Require a verified account
  if (!verifiedAccountNo) {

    showTransactionResult(
      "Please verify the recipient account first.",
      "error"
    );

    return;
  }

  // Confirm input has not changed
  const currentAccountNo = recipientInput.value.trim();

  if (currentAccountNo !== verifiedAccountNo) {

    verifiedRecipient = null;
    verifiedAccountNo = null;

    sendBtn.disabled = true;

    showTransactionResult(
      "Recipient account changed. Please verify again.",
      "error"
    );

    return;
  }

  // FIX: basahin ang message DITO (sa oras ng pag-submit), hindi sa taas ng file
  const message = messageInput.value.trim();

  if (message.length > MAX_MESSAGE_LENGTH) {

    showTransactionResult(
      `Message must be ${MAX_MESSAGE_LENGTH} characters or less.`,
      "error"
    );

    return;
  }

  // Validate amount
  const amountText = amountInput.value.trim();
  const amount = Number(amountText);

  if (!Number.isFinite(amount) || amount <= 0) {

    showTransactionResult(
      "Please enter a valid transfer amount.",
      "error"
    );

    return;
  }

  // FIX: maximum two decimal places. Regex sa mismong tinype, dahil ang
  // Math.round(amount * 100) !== amount * 100 ay nagre-reject ng tamang halaga
  // tulad ng 0.07 o 1.15 (floating-point).
  if (!/^\d+(\.\d{1,2})?$/.test(amountText)) {

    showTransactionResult(
      "Amount must not exceed 2 decimal places.",
      "error"
    );

    return;
  }

  // Kunin ang pinakabagong balance mula sa server bago mag-validate
  await loadBalance();

  if (currentBalance !== null && amount > currentBalance) {

    showTransactionResult(
      "Insufficient balance. Available: " + formatPeso(currentBalance),
      "error"
    );

    return;
  }

    // Confirmation
    receiptName.textContent = recipient.masked;
    accNoReceipt.textContent = verifiedAccountNo;
    AmntReceipt.textContent = formatPeso(amount)
    MessReceipt.textContent = message || "No message"
    

  if (!confirmed) return;

  setSending(true);

  try {

    // Send account number, NOT username
    const result = await PSBB.expressSend(
      verifiedAccountNo,
      amountText,
      message
    );

    if (!result || result.success === false) {

      throw new Error(
        result?.message || "Transfer failed."
      );

    }

    // Transaction successful
    // FIX: ang "success" ay dapat pangalawang argument (class), hindi bahagi ng text
    showTransactionResult(

      "Transfer Successful!\n\n" +

      "Recipient: " + verifiedRecipient + "\n" +

      "Account Number: " + verifiedAccountNo + "\n" +

      "Amount: " + formatPeso(result.amount ?? amount) + "\n" +

      "Reference Number: " + (result.refNo || "N/A") + "\n" +

      "Message: " + (message || "No Message"),

      "success"

    );

    // I-refresh ang balance pagkatapos ng padala
    loadBalance();
    setAmountWarning(false);

    // Clear transaction inputs
    amountInput.value = "";
    messageInput.value = "";

    // Prevent accidental duplicate transfer
    verifiedRecipient = null;
    verifiedAccountNo = null;

    recipientInput.value = "";

    setRecipientResult("");

  } catch (error) {

    console.error("Send Money Error:", error);

    showTransactionResult(
      error.message || "Transaction failed. Please try again.",
      "error"
    );

  } finally {

    isSending = false;

    sendBtn.disabled = !verifiedAccountNo;

    sendBtn.textContent = "Send Money";

  }

});

// FIX: tinanggal ang lumang `blur` block na gumagamit ng #recipientAccount
// at #recipientResultName. Walang ganoong element sa HTML mo, kaya null ang
// accountInput at nagka-TypeError. Ang input listener sa itaas na ang gumagawa nito.

// Live check habang nagta-type ng amount
function setAmountWarning(tooMuch) {
  const availableEl = document.getElementById("availableBal");

  amountInput.classList.toggle("active", tooMuch);
  if (availableEl) availableEl.style.display = tooMuch ? "none" : "";
}

amountInput.addEventListener("input", () => {
  const tooMuch =
    currentBalance !== null && Number(amountInput.value) > currentBalance;

  setAmountWarning(tooMuch);

  if (tooMuch) {
    showTransactionResult("Insufficient balance.", "error");
  } else {
    clearTransactionResult();
  }
});

function goBack() {
    window.location.href = "/dashboard.html"
}