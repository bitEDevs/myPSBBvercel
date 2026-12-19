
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
const message = messageInput.value.trim();

const amountInput = document.getElementById("amountInput");

const sendBtn = document.getElementById("sendBtn");
const sendMoneyForm = document.getElementById("sendMoneyForm");

const transactionResult = document.getElementById("transactionResult");


// ===== STATE VARIABLES =====

let verifiedRecipient = null;
let verifiedAccountNo = null;

let lookupTimer = null;
let lookupSeq = 0;

let isSending = false;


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


// ========================================
// OFFICIAL ACCOUNT NUMBER VALIDATION
// ========================================

async function validateRecipientAccount(accountNo) {

  // 1. Format validation
  if (!/^\d{10}$/.test(accountNo)) {
    throw new showToast("Enter a valid 10-digit account number.");
  }

  // 2. Ensure API method exists
  if (typeof PSBB.lookupUser !== "function") {
    throw new showToast("Recipient verification API is unavailable.");
  }

  // 3. Query the backend database
  const result = await PSBB.verifyRecipientAccount(accountNo);

  // 4. Check actual backend response
  if (!result || result.success === false) {
    throw new showToast(
        result?.message
        // Dito ang acc no. not found
    );
  }

  // 5. Ensure a real account record was returned
  if (!result.username || !result.accountNo) {
    throw new showToast("No registered account found.");
  }

  // 6. Confirm the returned account matches the requested account
  if (String(result.accountNo) !== accountNo) {
    throw new showToast("Account verification mismatch.");
  }

  // 7. Reject inactive or restricted recipients if backend provides status
  if (
    result.active === false ||
    result.is_active === false ||
    result.canReceive === false
  ) {
    throw new showToast("This account cannot receive transfers.");
  }

  return {
    username: result.username,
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

      verifiedRecipient = recipient.username;
      verifiedAccountNo = recipient.accountNo;

      setRecipientResult(
        "✓ Registered account verified\nRecipient: " +
        recipient.username,
        "success"
      );

      sendBtn.disabled = false;

    } catch (error) {

      if (currentSeq !== lookupSeq) return;

      verifiedRecipient = null;
      verifiedAccountNo = null;

      sendBtn.disabled = true;

      setRecipientResult(
          error.message
          // Dito ilagay ang Same receipient err
      );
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

  // Validate amount
  const amount = Number(amountInput.value);

  if (!Number.isFinite(amount) || amount <= 0) {

    showTransactionResult(
      "Please enter a valid transfer amount.",
      "error"
    );

    return;
  }

  // Maximum two decimal places
  if (Math.round(amount * 100) !== amount * 100) {

    showTransactionResult(
      "Amount must not exceed 2 decimal places.",
      "error"
    );

    return;
  }

  // Confirmation
  const confirmed = window.confirm(

    "Confirm Money Transfer\n\n" +

    "Recipient: " + verifiedRecipient + "\n" +

    "Account Number: " + verifiedAccountNo + "\n" +

    "Amount: " + formatPeso(amount) + "\n\n" +
      
    "Message: " + (message || "No Message")  + "\n\n" +

    "Continue with this transaction?"

  );

  if (!confirmed) return;

  setSending(true);

  try {

    // Send account number, NOT username
    const result = await PSBB.expressSend(
      verifiedAccountNo,
      amount,
      message
    );

    if (!result || result.success === false) {

      throw new Error(
        result?.message || "Transfer failed."
      );

    }

    // Transaction successful
    showTransactionResult(

      "Transfer Successful!\n\n" +

      "Recipient: " + verifiedRecipient + "\n" +

      "Account Number: " + verifiedAccountNo + "\n" +

      "Amount: " + formatPeso(result.amount ?? amount) + "\n" +

      "Reference Number: " + (result.refNo || "N/A") +
      
      "Message:" + (message || "No Message") + "\n" +

      "success"

    );

    // Clear transaction inputs
    amountInput.value = "";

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

const accountInput = document.getElementById("recipientAccount");
const recipientName = document.getElementById("recipientResultName");

accountInput.addEventListener("blur", async () => {
  const accountNo = accountInput.value.trim();

  recipientName.textContent = "";

  if (!/^\d{10}$/.test(accountNo)) {
    recipientName.textContent = "Enter a valid 10-digit account number.";
    return;
  }

  try {
    const result = await PSBB.verifyRecipientAccount(accountNo);

    if (result.success && result.exists) {
      recipientName.textContent = `Recipient: ${result.username}`;
    } else {
      recipientName.textContent = "Account not found.";
    }
  } catch (error) {
    recipientName.textContent = error.message || "Unable to verify account.";
  }
});

function goBack() {
    window.location.href = "/dashboard.html"
}
