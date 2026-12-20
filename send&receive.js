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

  // Landing/login pages
  if (currentPage === "index.html" || currentPage === "loginPage.html") {
    if (!user || !user.token) return;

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
      }
    } catch (err) {
      console.error("JWT check failed:", err);
    }

    return;
  }

  // Protected pages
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

// ========================================
// URL MASKING
// ========================================

(function maskUrlPro() {
  const isLocal =
    window.location.hostname === "localhost" ||
    window.location.hostname === "127.0.0.1";

  const array = new Uint8Array(64);
  window.crypto.getRandomValues(array);

  const longHex = Array.from(array, (b) =>
    b.toString(16).padStart(2, "0")
  ).join("");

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
    "receipt.html": "receipt"
  };

  let prefix = routeMap[page];

  if (!prefix && path.startsWith("/s/")) {
    prefix = path.split("/")[2];
  }

  if (prefix) {
    const newUrl =
      `/s/${prefix}/${extraToken}?sid=${randomUuid}&v=${Date.now().toString(36)}`;

    window.history.replaceState(null, "", newUrl);
  }
})();

// ========================================
// TOAST
// ========================================

function showToast(mess) {
  const container = document.getElementById("toastNotif");
  if (!container) return;

  const toastEff = document.createElement("div");
  toastEff.className = "toastBox";

  // Use textContent to avoid accidental HTML injection
  toastEff.textContent = mess;

  container.appendChild(toastEff);

  setTimeout(() => {
    toastEff.classList.add("outs");

    setTimeout(() => {
      toastEff.remove();
    }, 600);
  }, 2000);
}

// ========================================
// SEND MONEY ELEMENTS
// ========================================

const recipientInput = document.getElementById("recipientInput");
const recipientResult = document.getElementById("recipientResult");

const messageInput = document.getElementById("transferMessage");
const amountInput = document.getElementById("amountInput");

const receiptName = document.getElementById("receiptName");
const accNoReceipt = document.getElementById("accNoReceipt");
const BalReceipt = document.getElementById("BalReceipt");
const AmntReceipt = document.getElementById("AmntReceipt");
const MessReceipt = document.getElementById("MessReceipt");
const TotalReceipt = document.getElementById("TotalReceipt");

const sendBtn = document.getElementById("sendBtn");
const conBtn = document.getElementById("conBtn");
const sendMoneyForm = document.getElementById("sendMoneyForm");

const transactionResult = document.getElementById("transactionResult");
const availableBal = document.getElementById("availableBal");

const MAX_MESSAGE_LENGTH = 100;

// ========================================
// STATE
// ========================================

let verifiedRecipient = null;
let verifiedAccountNo = null;

let lookupTimer = null;
let lookupSeq = 0;

let isSending = false;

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

function formatPeso(amount) {
  if (typeof PSBB === "undefined" || typeof PSBB.peso !== "function") {
    return "₱ " + Number(amount).toFixed(2);
  }

  return PSBB.peso(amount);
}

// Panlaban lang: ginagamit KUNG ang server ay buong username pa ang ibinalik
// (ibig sabihin luma pa ang server sa Render). Ang server na ang dapat mag-mask.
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

function setSending(sending) {
  isSending = sending;

  if (!conBtn) return;

  conBtn.disabled =
    sending ||
    !verifiedAccountNo ||
    !balanceLoaded ||
    balanceLoading;

  conBtn.textContent = sending
    ? "Processing Transaction..."
    : "Send Money";
}

// FIX: null-safe. Dati, kapag may nawawalang element (backBtn, h1, main, mainReceipt),
// nagka-TypeError DITO pagkatapos nang naipadala na ang pera, kaya mukhang failed ang transfer.
function proceedBtn() {
  const hideEl = (id) => {
    const el = document.getElementById(id);
    if (el) el.style.display = "none";
  };

  hideEl("backBtn");
  hideEl("h1");
  hideEl("main");

  const receipt = document.getElementById("mainReceipt");
  if (receipt) receipt.style.display = "flex";
}

function backToSend() {
  const showEl = (id) => {
    const el = document.getElementById(id);
    if (el) el.style.display = "flex";
  };

  showEl("backBtn");
  showEl("h1");
  showEl("main");

  const receipt = document.getElementById("mainReceipt");
  if (receipt) receipt.style.display = "none";
}

// ========================================
// BALANCE
// ========================================

// FIX: iisang request lang sa bawat oras, at ang ibang tumawag habang naglo-load pa
// ay hihintayin ang parehong request. Dati, kapag pinindot ang Send habang naglo-load pa,
// nagre-return ito ng false at lumalabas ang "balance could not be loaded".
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

  if (conBtn) {
    conBtn.disabled = true;
  }

  if (availableBal) {
    availableBal.textContent = "Loading balance...";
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
      availableBal.textContent =
        "Available balance: " + formatPeso(currentBalance);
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

    showTransactionResult(
      "Unable to load wallet balance. " + balanceError,
      "error"
    );

    return false;

  } finally {
    balanceLoading = false;

    if (conBtn) {
      conBtn.disabled = !verifiedAccountNo || !balanceLoaded || isSending;
    }
  }
}

// Load balance when page starts
loadBalance();

// ========================================
// OFFICIAL RECIPIENT VERIFICATION
// ========================================

async function validateRecipientAccount(accountNo) {
  if (!/^\d{10}$/.test(accountNo)) {
    throw new Error("Enter a valid 10-digit account number.");
  }

  if (
    typeof PSBB === "undefined" ||
    typeof PSBB.verifyRecipientAccount !== "function"
  ) {
    throw new Error("Recipient verification API is unavailable.");
  }

  const result = await PSBB.verifyRecipientAccount(accountNo);

  console.log("VERIFY RECIPIENT RESULT:", result);

  if (!result || result.success !== true) {
    throw new Error(result?.message || "Account number not found.");
  }

  if (result.exists !== true) {
    throw new Error("Account does not exist.");
  }

  // Kung walang ibinalik na accountNo, gamitin ang tinype (na-verify na ng server)
  const returnedAccountNo = String(result.accountNo || accountNo);

  if (returnedAccountNo !== accountNo) {
    throw new Error("Account verification mismatch.");
  }

  // Tanggapin ang `masked` (bagong server). Kung buong `username` pa ang
  // dumating (luma pa ang server sa Render), i-mask ito rito para hindi lumabas ang buong pangalan.
  const masked =
    result.masked ||
    (result.username ? maskNameLocal(result.username) : "");

  if (!masked) {
    throw new Error("Recipient name is unavailable.");
  }

  return {
    masked,
    accountNo: returnedAccountNo
  };
}

// ========================================
// RECIPIENT INPUT VALIDATION
// ========================================

if (recipientInput && conBtn && sendBtn) {
  recipientInput.addEventListener("input", () => {
    clearTimeout(lookupTimer);

    lookupSeq++;

    verifiedRecipient = null;
    verifiedAccountNo = null;

    sendBtn.disabled = true;
    conBtn.disabled = true;
    clearTransactionResult();

    const accountNo = recipientInput.value.trim();

    if (!accountNo) {
      setRecipientResult("");
      return;
    }

    if (!/^\d+$/.test(accountNo)) {
      setRecipientResult(
        "Account number must contain digits only.",
        "error"
      );
      return;
    }

    if (accountNo.length !== 10) {
      setRecipientResult(
        "Enter a valid 10-digit account number.",
        "error"
      );
      return;
    }

    setRecipientResult(
      "Verifying account",
      "checking"
    );

    lookupTimer = setTimeout(async () => {
      const currentSeq = lookupSeq;

      try {
        const recipient = await validateRecipientAccount(accountNo);

        if (currentSeq !== lookupSeq) return;

        verifiedRecipient = recipient.masked;
        verifiedAccountNo = recipient.accountNo;

        setRecipientResult(
          "Valid Account ",
          "success"
        );

        sendBtn.disabled = !balanceLoaded || balanceLoading;
        conBtn.disabled = !balanceLoaded || balanceLoading;

      } catch (error) {
        if (currentSeq !== lookupSeq) return;

        verifiedRecipient = null;
        verifiedAccountNo = null;

        sendBtn.disabled = true;
        conBtn.disabled = true;

        setRecipientResult(error.message, "error");
      }
    }, 400);
  });
}

// ========================================
// SEND MONEY TRANSACTION
// ========================================

if (sendMoneyForm) {
  sendMoneyForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    if (isSending) return;

    clearTransactionResult();

    if (!verifiedAccountNo) {
      showTransactionResult(
        "Please verify the recipient account first.",
        "error"
      );
      return;
    }

    const currentAccountNo = recipientInput?.value.trim();

    if (currentAccountNo !== verifiedAccountNo) {
      verifiedRecipient = null;
      verifiedAccountNo = null;

      if (sendBtn) sendBtn.disabled = true;
      if (conBtn) conBtn.disabled = true;

      showTransactionResult(
        "Recipient account changed. Please verify again.",
        "error"
      );

      return;
    }

    const message = messageInput ? messageInput.value.trim() : "";

    if (message.length > MAX_MESSAGE_LENGTH) {
      showTransactionResult(
        `Message must be ${MAX_MESSAGE_LENGTH} characters or less.`,
        "error"
      );
      return;
    }

    const amountText = amountInput ? amountInput.value.trim() : "";
    const amount = Number(amountText);

    if (!amountText || !Number.isFinite(amount) || amount <= 0) {
      showTransactionResult(
        "Please enter a valid transfer amount.",
        "error"
      );
      return;
    }

    if (!/^\d+(\.\d{1,2})?$/.test(amountText)) {
      showTransactionResult(
        "Amount must not exceed 2 decimal places.",
        "error"
      );
      return;
    }

    // Refresh balance before validation
    const balanceOK = await loadBalance();

    if (!balanceOK || currentBalance === null) {
      showTransactionResult(
        "Cannot send money because your balance could not be loaded.",
        "error"
      );
      return;
    }

    if (amount > currentBalance) {
      showTransactionResult(
        "Insufficient balance. Available: " + formatPeso(currentBalance),
        "error"
      );
      return;
    }

    setSending(true);

    // Kapag true na ito, naipadala na ang pera sa server. Anumang error pagkatapos nito
    // ay problema na lang sa pag-display, at HINDI dapat magmukhang failed ang transfer.
    let transferDone = false;

    try {
      const result = await PSBB.expressSend(
        verifiedAccountNo,
        amountText,
        message
      );

      console.log("EXPRESS SEND RESULT:", result);

      if (!result || result.success !== true) {
        throw new Error(result?.message || "Transfer failed.");
      }

      transferDone = true;

      // Update receipt/confirmation elements if they exist
      if (receiptName) receiptName.textContent = verifiedRecipient;
      if (accNoReceipt) accNoReceipt.textContent = verifiedAccountNo;
      if (BalReceipt) BalReceipt.textContent = formatPeso(currentBalance);
      if (AmntReceipt) AmntReceipt.textContent = `PHP ${amount}.00`;
      if (MessReceipt) MessReceipt.textContent = "Personal Savings";
      if (TotalReceipt) TotalReceipt.textContent = `${formatPeso(amount)}`;

      proceedBtn()

      // Refresh balance after transaction
      await loadBalance();

      setAmountWarning(false);

      if (amountInput) amountInput.value = "";
      if (messageInput) messageInput.value = "";

      verifiedRecipient = null;
      verifiedAccountNo = null;

      if (recipientInput) recipientInput.value = "";

      setRecipientResult("");

    } catch (error) {
      if (transferDone) {
        // Naipadala na ang pera; display error lang ito. Huwag i-retry ang padala.
        console.error("Post-transfer display error:", error);

        showToast("Transfer successful. Check your Inbox for the receipt.");
      } else {
        console.error("Send Money Error:", error);

        showTransactionResult(
          error.message || "Transaction failed. Please try again.",
          "error"
        );

        // Kung nakatago ang #transactionResult sa disenyo mo, makikita pa rin ang error
        showToast(error.message || "Transaction failed. Please try again.");
      }

    } finally {
      isSending = false;

      if (sendBtn) {
        sendBtn.disabled = !verifiedAccountNo || !balanceLoaded;
        sendBtn.textContent = "Send Money";
      }

      if (conBtn) {
        conBtn.disabled = !verifiedAccountNo || !balanceLoaded;
        conBtn.textContent = "Continue";
      }
    }
  });
}

// ========================================
// AMOUNT WARNING
// ========================================

function setAmountWarning(tooMuch) {
  const availableEl = document.getElementById("availableBal");

  if (amountInput) {
    amountInput.classList.toggle("active", tooMuch);
  }

  if (availableEl) {
    availableEl.style.display = tooMuch ? "none" : "";
  }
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

// ========================================
// NAVIGATION
// ========================================

function goBack() {
  window.location.href = "/dashboard.html";
}