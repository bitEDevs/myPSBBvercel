"use strict";

const API_URL = "https://mypsbbbackend.onrender.com";
const JWT_ENDPOINT = `${API_URL}/api/check-session`;

// Kabaligtaran ng routeMap: prefix -> totoong page
const PREFIX_TO_PAGE = {
  welcome: "ladingIndex.html",
  auth: "index.html",
  portal: "dashboard.html",
  access: "loginPage.html",
  verify: "email.html",
  recover: "resetPass.html",
  message: "inbox.html",
  send: "sendMoney.html",
  receive: "receiveMoney.html",
};

// Mga page na bukas sa lahat (walang kailangang login)
const PUBLIC_PAGES = ["", "index.html", "ladingIndex.html", "loginPage.html"];

// Forgot password pages: bukas kahit naka-login o hindi
const RECOVERY_PAGES = ["email", "email.html", "resetPass", "resetPass.html"];

// Totoong pangalan ng page kahit naka-mask ang URL. Kinukuha ISANG BESES, bago mag-mask.
const REAL_PAGE = (() => {
  const path = window.location.pathname;
  if (path.startsWith("/s/")) return PREFIX_TO_PAGE[path.split("/")[2]] || "";
  return path.split("/").pop();
})();

function readUser() {
  try {
    return JSON.parse(localStorage.getItem("currentUser"));
  } catch {
    return null;
  }
}

async function verifySession(token) {
  try {
    const res = await fetch(JWT_ENDPOINT, {
      headers: { Authorization: `Bearer ${token}` },
    });
    // Explicit na unauthorized lang ang ire-redirect, hindi ang timeout ng Render
    if (res.status === 401 || res.status === 403) {
      localStorage.removeItem("currentUser");
      window.location.replace("/index.html");
    }
  } catch (err) {
    console.error("JWT check failed:", err);
  }
}

// ---------- GUARD ----------
(function guard() {
  if (RECOVERY_PAGES.includes(REAL_PAGE)) return;

  const user = readUser();
  const hasToken = !!(user && user.token);

  if (PUBLIC_PAGES.includes(REAL_PAGE)) {
    // May token na: diretso agad sa home, walang hinihintay na fetch.
    // Ang home page ang magve-verify at ibabalik ka rito kung expired.
    if (hasToken) window.location.replace("/index2.html");
    return;
  }

  // Protected page
  if (!hasToken) {
    window.location.replace("/index.html");
    return;
  }
  verifySession(user.token);
})();

// ---------- MASK URL ----------
(function maskUrlPro() {
  // Naka-mask na (may sid)? Huwag nang baguhin ulit.
  if (new URLSearchParams(window.location.search).has("sid")) return;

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
    "receiveMoney.html": "receive"
  };

  const prefix = routeMap[REAL_PAGE];
  if (prefix) {
    const newUrl = `/s/${prefix}/${extraToken}?sid=${randomUuid}&v=${Date.now().toString(36)}`;
    window.history.replaceState(null, "", newUrl);
  }
})();

// ---------- Helpers ----------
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

function showToast(mess) {
  const container = document.getElementById("toastNotif");
  if (!container) return;

  const toastEff = document.createElement("div");
  toastEff.className = "toastBox";
  toastEff.innerHTML = mess;

  container.appendChild(toastEff);

  setTimeout(() => {
    toastEff.classList.add("toastOut");
    setTimeout(() => {
      toastEff.remove();
    }, 600);
  }, 2000);
}

// Ligtas na pagkuha ng user mula sa localStorage (hindi mamamatay ang script kapag sira ang laman)
function getSavedUser() {
  try {
    return JSON.parse(localStorage.getItem("currentUser"));
  } catch {
    localStorage.removeItem("currentUser");
    return null;
  }
}

// ---------- Attempts & Lockout Logic ----------
const MAX_ATTEMPTS = 5;
const LOCK_DURATION = 5 * 60 * 1000; // 5 minutes in milliseconds (gawing 10 * 1000 kung 10 secs test)
let wrongAttempts = parseInt(localStorage.getItem("wrongAttempts")) || 0;
let timerInterval;

function pinBoxblocked() {
  document.querySelectorAll(".pin-Input").forEach((input) => {
    input.disabled = true;
  });
  document.querySelectorAll(".KeyBtn").forEach((btn) => {
    btn.disabled = true;
  });
}

function pinBoxbunlock() {
  document.querySelectorAll(".pin-Input").forEach((input) => {
    input.disabled = false;
  });
  document.querySelectorAll(".KeyBtn").forEach((btn) => {
    btn.disabled = false;
  });
}

function failedAttempts() {
  wrongAttempts++;
  localStorage.setItem("wrongAttempts", wrongAttempts);

  if (wrongAttempts >= MAX_ATTEMPTS) {
    pinBoxblocked();
    hide("notaccWrp2");
    show("attemptsFailed");
    show("timeRemaining");
    startLockTimer();
  } else {
    let leftAttempts = MAX_ATTEMPTS - wrongAttempts;
    hide("timeRemaining");
    show("notaccWrp2");
    const attemptsEl = $("attemptsCode");
    if (attemptsEl) {
      attemptsEl.textContent = `${leftAttempts} attempt(s) left.`;
    }
  }
}

function startLockTimer() {
  let unlockTime = parseInt(localStorage.getItem("unlockTime"));

  if (!unlockTime) {
    unlockTime = Date.now() + LOCK_DURATION;
    localStorage.setItem("unlockTime", unlockTime);
  }

  clearInterval(timerInterval);
  updateTimerDisplay(unlockTime);

  timerInterval = setInterval(() => {
    updateTimerDisplay(unlockTime);
  }, 1000);
}

function updateTimerDisplay(unlockTime) {
  let timeLeft = unlockTime - Date.now();

  if (timeLeft <= 0) {
    clearInterval(timerInterval);
    localStorage.removeItem("wrongAttempts");
    localStorage.removeItem("unlockTime");
    wrongAttempts = 0;
    pinBoxbunlock();
    hide("timeRemaining");
    hide("attemptsFailed");
  } else {
    let minutes = Math.floor(timeLeft / 60000);
    let seconds = Math.floor((timeLeft % 60000) / 1000);
    let formattedSecs = String(seconds).padStart(2, "0");
    const timerEl = $("timeRemaining");
    if (timerEl) {
      timerEl.textContent = `Unlock in: ${minutes}:${formattedSecs}`;
    }
  }
}

function successAttempts() {
  localStorage.removeItem("wrongAttempts");
  localStorage.removeItem("unlockTime");
  wrongAttempts = 0;
}

// Ginagawang "Juan Dela Cruz" ang input habang nagta-type
function capitalizeWords(input) {
  input.addEventListener("input", function () {
    const cursorPos = this.selectionStart;
    this.value = this.value.replace(/(^\w|\s\w|-\w)/g, (letter) =>
      letter.toUpperCase(),
    );
    this.setSelectionRange(cursorPos, cursorPos);
  });
}

// 1. LOADER
window.addEventListener("load", function () {
  setLoader(false);
});

// 2. PASSCODE / CUSTOM KEYBOARD SECTION (Tatakbo lang kung nasa Passcode Page)
const pinBoxes = document.querySelectorAll(".pin-Input");
const keyboard = document.querySelector(".CustomKeyboard");
const passBtn = $("passcodeBtn");
const delBtn = $("action-Btn");
let closeTimer;
let isVerifying = false;

function updatePin() {
  let hasVal = false;
  pinBoxes.forEach((dot) => {
    if (dot.value !== "") {
      dot.classList.add("active");
      hasVal = true;
    } else {
      dot.classList.remove("active");
    }
  });
  if (delBtn) {
    delBtn.style.visibility = hasVal ? "visible" : "hidden";
  }
}

pinBoxes.forEach((input, index) => {
  input.addEventListener("input", (e) => {
    if (input.value !== "") {
      input.classList.add("active");

      if (index < input.length - 1) {
        pinBoxes[index + 1].focus();
      }
    } else {
      input.classList.remove("active");
    }
  });
});

function pressKey(num) {
  if (wrongAttempts >= MAX_ATTEMPTS) return;

  for (let i = 0; i < pinBoxes.length; i++) {
    if (pinBoxes[i].value === "") {
      pinBoxes[i].value = num;

      if (i === pinBoxes.length - 1 && typeof checkComplete === "function") {
        checkComplete();
      }
      break;
    }
  }
  updatePin();
}

function deleteKey() {
  if (wrongAttempts >= MAX_ATTEMPTS) return;

  for (let i = pinBoxes.length - 1; i >= 0; i--) {
    if (pinBoxes[i].value !== "") {
      pinBoxes[i].value = "";
      break;
    }
  }
  updatePin();
}

async function checkComplete() {
  if (isVerifying || wrongAttempts >= MAX_ATTEMPTS) return;

  let enteredPin = "";
  pinBoxes.forEach((box) => {
    enteredPin += box.value;
  });

  if (enteredPin.length < pinBoxes.length) return;

  if (enteredPin.length === 4) {
    setLoader(true);
  }

  const savedUser = getSavedUser();
  if (!savedUser || !savedUser.id) {
    show("notaccWrp3");
    setLoader(false);
    return;
  }

  isVerifying = true;
  try {
    const response = await fetch(`${API_URL}/api/login-passcode`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${savedUser.token}`,
      },
      body: JSON.stringify({ passcode: enteredPin }),
    });

    const data = await response.json();

    if (data.success) {
      successAttempts();
      hide("timeRemaining");
      window.location.replace("/dashboard.html");
      return;
    }

    // MALING PIN! I-clear ang inputs at magpakita ng error
    pinBoxes.forEach((box) => (box.value = ""));

    if (response.status === 403) {
      // Walang token o expired na: kailangan mag-sign in ulit
      localStorage.removeItem("currentUser");
      window.location.replace("/loginPage.html");
    } else if (response.status === 404) {
      show("notaccWrp");
      localStorage.removeItem("currentUser");
      setLoader(false);
    } else if (response.status === 401) {
      failedAttempts();
      setLoader(false);
    } else {
      showToast(data.message || "Something went wrong!");
      setLoader(false);
    }
  } catch (error) {
    console.error("Error verifying passcode:", error);
    pinBoxes.forEach((box) => (box.value = ""));
    showToast("Something went wrong");
    setLoader(false);
  } finally {
    isVerifying = false;
  }
}

function conLog() {
  window.location.replace("/loginPage.html");
}

function rediLog() {
  hide("loginWrap");
  show("loginWrap2");
}

function rediSignUp() {
  hide("loginWrap2");
  show("loginWrap");
}

function enterPass(event) {
  if (event) event.stopPropagation();
  if (!keyboard || !passBtn) return;

  clearTimeout(closeTimer);
  keyboard.classList.remove("pileDown");
  keyboard.style.display = "flex";
  passBtn.style.display = "none";
}

if (keyboard && passBtn) {
  document.addEventListener("pointerdown", function (event) {
    if (
      keyboard.style.display === "flex" &&
      !keyboard.contains(event.target) &&
      !passBtn.contains(event.target)
    ) {
      passBtn.style.display = "flex";
      keyboard.classList.add("pileDown");
      clearTimeout(closeTimer);

      closeTimer = setTimeout(() => {
        keyboard.style.display = "none";
        keyboard.classList.remove("pileDown");
      }, 900);
    }
  });
}

function nextToPage() {
  window.location.replace("/loginPage.html");
}

// 3. LOGIN PAGE SECTION (Tatakbo lang kung nasa loginPage.html)
const nameInput = $("fullName");
const loginInput = $("loginName");
const loginPass = $("loginPass");
const inputPass = $("userPass");
const inputPin = $("fullPin");
const toggleBtn = $("toggleBtn");
const toggleBtn2 = $("toggleBtn2");
const eyeOpen = $("eyeOpen");
const eyeOpen2 = $("eyeOpen2");
const eyeClosed = $("eyeClosed");
const eyeClosed2 = $("eyeClosed2");
const loginForm = $("loginForm");
const loginForm2 = $("loginForm2");

if (nameInput) capitalizeWords(nameInput);
if (loginInput) capitalizeWords(loginInput);

function closeWrapacc() {
  hide("notaccWrp");
  hide("notaccWrp2");
  hide("notaccWrp3");
  hide("attemptsFailed");
}

// Name display (iisang DOMContentLoaded para sa welName at names)
document.addEventListener("DOMContentLoaded", function () {
  const savedUser = getSavedUser();
  if (!savedUser || !savedUser.username) return;

  const displayName = $("welName");
  const displayNames = $("names");

  if (displayName) {
    displayName.textContent = savedUser.username
      .trim()
      .toUpperCase()
      .split(/\s+/)[0];
  }
  if (displayNames) {
    displayNames.textContent = savedUser.username;
  }
});

// ---------- Password show/hide toggle (reusable) ----------
function setupPasswordToggle(input, btn, eyeOpenEl, eyeClosedEl) {
  if (!input || !btn || !eyeOpenEl || !eyeClosedEl) return;

  const showClosedEye = () => {
    input.type = "password";
    eyeOpenEl.style.display = "none";
    eyeClosedEl.style.display = "block";
  };

  // Default: nakatago ang button, closed eye ang naka-ready
  btn.style.display = "none";
  showClosedEye();

  // Lalabas ang button pag may input, mawawala pag wala
  input.addEventListener("input", function () {
    if (input.value.length > 0) {
      btn.style.display = "flex";
    } else {
      btn.style.display = "none";
      showClosedEye();
    }
  });

  // Toggle open/closed eye pag pinindot
  btn.addEventListener("click", function () {
    if (input.type === "password") {
      input.type = "text";
      eyeOpenEl.style.display = "block";
      eyeClosedEl.style.display = "none";
    } else {
      showClosedEye();
    }
    input.focus();
  });
}

// Sign Up:  userPass  -> toggleBtn  / eyeOpen  / eyeClosed
setupPasswordToggle(inputPass, toggleBtn, eyeOpen, eyeClosed);
// Sign In:  loginPass -> toggleBtn2 / eyeOpen2 / eyeClosed2
setupPasswordToggle(loginPass, toggleBtn2, eyeOpen2, eyeClosed2);

// PIN: numbers lang, max 4
if (inputPin) {
  inputPin.addEventListener("input", function () {
    this.value = this.value.replace(/\D/g, "").slice(0, 4);
  });
}

// ---------- Warning box: "Account already exist" ----------
function closeD() {
  hide("warningAc");
}

// ---------- Sign Up / Sign In ----------
const REGISTER_ENDPOINT = `${API_URL}/api/register`;
const LOGIN_ENDPOINT = `${API_URL}/api/login`;

let isSubmitting = false;

async function postJSON(url, body) {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  let data = {};
  try {
    data = await response.json();
  } catch {
    // walang JSON na bumalik
  }
  return { response, data };
}

async function handleSignUp(event) {
  event.preventDefault();
  if (isSubmitting) return;

  const username = nameInput.value.trim().replace(/\s+/g, " ");
  const password = inputPass.value;
  const passcode = inputPin.value;

  if (!username || !password) {
    showToast("Please fill in all fields");
    return;
  }
  if (!/^\d{4}$/.test(passcode)) {
    showToast("PIN must be exactly 4 digits");
    return;
  }

  isSubmitting = true;
  setLoader(true);
  try {
    const { response, data } = await postJSON(REGISTER_ENDPOINT, {
      username,
      password,
      passcode,
    });

    if (response.status === 409) {
      show("warningAc", "block");
    } else if (response.ok && data.success !== false) {
      if (data.user) {
        localStorage.setItem(
          "currentUser",
          JSON.stringify({ ...data.user, token: data.token }),
        );
      }
      showToast("Account created! Please sign in.");
      loginForm.reset();
      if (toggleBtn) toggleBtn.style.display = "none";
      rediLog();
    } else {
      showToast(data.message || "Failed to create account");
    }
  } catch (error) {
    console.error("Sign up error:", error);
    showToast("Something went wrong. Please try again");
  } finally {
    isSubmitting = false;
    setLoader(false);
  }
}

async function handleSignIn(event) {
  event.preventDefault();
  if (isSubmitting) return;

  const username = loginInput.value.trim().replace(/\s+/g, " ");
  const password = loginPass.value;

  if (!username || !password) {
    showToast("Please fill in all fields");
    return;
  }

  isSubmitting = true;
  setLoader(true);
  try {
    const { response, data } = await postJSON(LOGIN_ENDPOINT, {
      username,
      password,
    });

    if (response.ok && data.success && data.user) {
      localStorage.setItem(
        "currentUser",
        JSON.stringify({ ...data.user, token: data.token }),
      );
      window.location.replace("/index2.html");
      return;
    }

    if (response.status === 404) {
      showToast("Account not found");
    } else if (response.status === 401) {
      showToast("Incorrect name or password");
    } else {
      showToast(data.message || "Something went wrong!");
    }
    loginPass.value = "";
    loginPass.dispatchEvent(new Event("input")); // i-reset ang eye icon
    setLoader(false);
  } catch (error) {
    console.error("Sign in error:", error);
    showToast("Something went wrong. Please try again");
    setLoader(false);
  } finally {
    isSubmitting = false;
  }
}

if (loginForm && nameInput && inputPass && inputPin) {
  loginForm.addEventListener("submit", handleSignUp);
}
if (loginForm2 && loginInput && loginPass) {
  loginForm2.addEventListener("submit", handleSignIn);
}

// ---------- Email OTP (Send + Verify) ----------
const emailOtpForm = document.getElementById("emailOtpForm");
const otpEmailInput = document.getElementById("email");
const sendOtpBtn = document.getElementById("sendOtpBtn");
const otpVerifySection = document.getElementById("secondApp");
const otpCodeInput = document.getElementById("codeInput");

// Siguraduhing hindi mag-submit ng form ang Send OTP button
if (sendOtpBtn) sendOtpBtn.type = "button";

// Kunin ang Verify button; kung wala sa HTML, gagawa dito
let verifyOtpBtn = document.getElementById("checkOTP");
if (!verifyOtpBtn && otpVerifySection) {
  verifyOtpBtn = document.createElement("button");
  verifyOtpBtn.id = "checkOTP";
  verifyOtpBtn.type = "button";
  verifyOtpBtn.textContent = "Verify OTP";
  // Kopyahin ang style ng Send button para magmukhang magkapareho
  if (sendOtpBtn) verifyOtpBtn.className = sendOtpBtn.className;
  otpVerifySection.appendChild(verifyOtpBtn);
}
if (verifyOtpBtn) verifyOtpBtn.type = "button";

// Limitahan sa numbers lang ang OTP input (max 6 digits)
if (otpCodeInput) {
  otpCodeInput.addEventListener("input", function () {
    this.value = this.value.replace(/\D/g, "").slice(0, 6);
  });
  // Enter key = Verify
  otpCodeInput.addEventListener("keydown", function (e) {
    if (e.key === "Enter") {
      e.preventDefault();
      verifyOtp();
    }
  });
}

// 1. SEND OTP BUTTON CLICK
if (sendOtpBtn) {
  sendOtpBtn.addEventListener("click", async function () {
    const email = otpEmailInput.value.trim();

    if (!email) {
      showToast("Please enter your email address");
      return;
    }

    sendOtpBtn.disabled = true;
    sendOtpBtn.textContent = "Sending...";

    try {
      const response = await fetch(`${API_URL}/api/send-otp`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });

      const data = await response.json();

      if (response.ok && data.success) {
        showToast(data.message);
        const shownEmail = document.getElementById("inputtedEmail");
        if (shownEmail) shownEmail.textContent = email; // Ipakita ang email na pinagpadalhan
        otpVerifySection.style.display = "flex"; // Ipakita ang OTP input at Verify button
        otpEmailInput.readOnly = true;
        sendOtpBtn.textContent = "Resend";
      } else {
        showToast(data.message || "Failed to send OTP.");
        sendOtpBtn.textContent = otpEmailInput.readOnly ? "Resend" : "Send OTP";
      }
    } catch (error) {
      console.error("Send OTP Error:", error);
      showToast("Server error. Please try again later");
      sendOtpBtn.textContent = otpEmailInput.readOnly ? "Resend" : "Send OTP";
    } finally {
      sendOtpBtn.disabled = false;
    }
  });
}

// 2. VERIFY OTP
async function verifyOtp() {
  const email = otpEmailInput.value.trim();
  const otp = otpCodeInput.value.trim();

  if (otp.length < 6) {
    showToast("Please enter the complete 6-digit OTP");
    return;
  }

  if (verifyOtpBtn) {
    verifyOtpBtn.disabled = true;
    verifyOtpBtn.textContent = "Verifying...";
  }

  try {
    const response = await fetch(`${API_URL}/api/verify-otp`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, otp }),
    });

    const data = await response.json();

    if (response.ok && data.success) {
      sessionStorage.setItem("resetToken", data.resetToken);
      showToast("Email successfully verified!");
      window.location.replace("/resetPass.html");
    } else {
      showToast(data.message || "Invalid or expired OTP");
    }
  } catch (error) {
    console.error("Verify OTP Error:", error);
    showToast("Server error. Please try again later");
  } finally {
    if (verifyOtpBtn) {
      verifyOtpBtn.disabled = false;
      verifyOtpBtn.textContent = "Verify OTP";
    }
  }
}

if (verifyOtpBtn) verifyOtpBtn.addEventListener("click", verifyOtp);

// Fallback: kung <form> ang emailOtpForm mo, gagana rin ang submit
if (emailOtpForm) {
  emailOtpForm.addEventListener("submit", function (e) {
    e.preventDefault();
    verifyOtp();
  });
}

// ---------- Reset Password ----------
const resetPassForm = document.getElementById("resetPassForm");
const passcodeInput = document.getElementById("passcodeInput");

// 4-digit numbers lang ang passcode
if (passcodeInput) {
  passcodeInput.addEventListener("input", function () {
    this.value = this.value.replace(/\D/g, "").slice(0, 4);
  });
}

if (resetPassForm) {
  resetPassForm.addEventListener("submit", async function (e) {
    e.preventDefault();

    const passcode = passcodeInput.value;
    const newPassword = document.getElementById("newPassinput").value;
    const confirmPass = document.getElementById("confirmPass").value;

    // 1. Validation
    if (!/^\d{4}$/.test(passcode)) {
      showToast("Passcode must be exactly 4 digits");
      return;
    }
    if (newPassword.length < 8) {
      showToast("Password must be at least 8 characters");
      return;
    }
    if (newPassword !== confirmPass) {
      showToast("Passwords do not match!");
      return;
    }

    // 2. Kunin ang reset token mula sa OTP verification
    const resetToken = sessionStorage.getItem("resetToken");
    if (!resetToken) {
      showToast("Please verify your email first.");
      setTimeout(() => window.location.replace("/email.html"), 1500);
      return;
    }

    setLoader(true);
    try {
      const { response, data } = await postJSON(`${API_URL}/api/reset-password`, {
        resetToken,
        passcode,
        newPassword,
      });

      if (response.ok && data.success) {
        sessionStorage.removeItem("resetToken");
        localStorage.removeItem("currentUser");
        showToast("Password updated successfully!");
        resetPassForm.reset();
        setTimeout(() => window.location.replace("/loginPage.html"), 1500);
      } else {
        showToast(data.message || "Failed to update password.");
      }
    } catch (error) {
      console.error("Reset Password Error:", error);
      showToast("Something went wrong. Please try again");
    } finally {
      setLoader(false);
    }
  });
}

function forget() {
  window.location.replace("/email.html");
}

function goToLOg() {
  window.location.replace("/loginPage.html")
}