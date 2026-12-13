<<<<<<< HEAD
const API_URL = "http://localhost:3000";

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

function getSavedUser() {
  try {
    return JSON.parse(localStorage.getItem("currentUser"));
  } catch {
    localStorage.removeItem("currentUser");
    return null;
  }
}

// Ginagawang "Juan Dela Cruz" ang input habang nagta-type
function capitalizeWords(input) {
  input.addEventListener("input", function () {
    const cursorPos = this.selectionStart;
    this.value = this.value.replace(/(^\w|\s\w|-\w)/g, (letter) =>
      letter.toUpperCase()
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
let closeTimer;
let isVerifying = false;

// Check agad pagka-load ng page kung naka-lock pa ang passcode
if (
  pinBoxes.length > 0 &&
  (wrongAttempts >= MAX_ATTEMPTS || localStorage.getItem("unlockTime"))
) {
  pinBoxblocked();
  show("attemptsFailed");
  show("timeRemaining");
  startLockTimer();
}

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
}

function deleteKey() {
  if (wrongAttempts >= MAX_ATTEMPTS) return;

  for (let i = pinBoxes.length - 1; i >= 0; i--) {
    if (pinBoxes[i].value !== "") {
      pinBoxes[i].value = "";
      break;
    }
  }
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
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        userId: savedUser.id,
        passcode: enteredPin,
      }),
    });

    const data = await response.json();

    if (data.success) {
      successAttempts();
      hide("timeRemaining");
      window.location.replace("dashboard.html");
      return;
    }

    // MALING PIN! I-clear ang inputs at magpakita ng error
    pinBoxes.forEach((box) => (box.value = ""));

    if (response.status === 404) {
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
    window.location.replace("loginPage.html");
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
  window.location.replace("loginPage.html");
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

// Name display
document.addEventListener("DOMContentLoaded", function () {
  const savedUser = getSavedUser();
  const displayName = $("welName");
  const displayNames = $("names");

  if (savedUser && savedUser.username && displayName && displayNames) {
    const firstName = savedUser.username.trim().toUpperCase().split(/\s+/)[0];
    displayName.textContent = firstName;
    displayNames.textContent = firstName;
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
// NOTE: palitan kung iba ang endpoints ng backend mo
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
        localStorage.setItem("currentUser", JSON.stringify(data.user));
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
    showToast("Cannot connect to the server");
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
      localStorage.setItem("currentUser", JSON.stringify(data.user));
      window.location.replace("index.html");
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
    showToast("Cannot connect to the server");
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
        showToast("OTP sent successfully! Please check your email inbox");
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
      showToast("Email successfully verified!");
      window.location.replace("resetPass.html")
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

// Fallback: kung may submit button sa form mo, gagana rin
if (emailOtpForm) {
  emailOtpForm.addEventListener("submit", function (e) {
    e.preventDefault();
    verifyOtp();
  });
}


document.addEventListener("DOMContentLoaded", function () {
  const savedUser = getSavedUser();
  const displayNames = $("names");

  if (savedUser && savedUser.username && displayNames) {
    const firstName = savedUser.username;
    displayNames.textContent = firstName;
  }
});

const resetPassForm = document.getElementById("resetPassForm");
const passcodeInput = document.getElementById("passcodeInput");

// 4-digit numbers lang ang passcode
if (passcodeInput) {
  passcodeInput.addEventListener("input", function () {
    this.value = this.value.replace(/\D/g, "").slice(0, 4);
  });
}

// Ligtas na pagkuha ng user mula sa localStorage (hindi mag-crash kapag sira ang laman)
function getSavedUser() {
  try {
    return JSON.parse(localStorage.getItem("currentUser"));
  } catch {
    return null;
  }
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

    // 2. Kunin ang user ID mula sa localStorage
    const savedUser = getSavedUser();
    if (!savedUser || !savedUser.id) {
      showToast("User session not found. Please log in again.");
      return;
    }

    setLoader(true);
    try {
      const response = await fetch(`${API_URL}/api/reset-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: savedUser.id,
          passcode,
          newPassword,
        }),
      });

      const data = await response.json();

      if (response.ok && data.success) {
        showToast("Password updated successfully!");
        resetPassForm.reset();
        setTimeout(() => {
          window.location.replace("loginPage.html");
        }, 1500);
      } else {
        showToast(data.message || "Failed to update password.");
      }
    } catch (error) {
      console.error("Reset Password Error:", error);
      showToast("Cannot connect to server.");
    } finally {
      setLoader(false);
    }
  });
}

function forget() {
  window.location.replace("email.html")
}
=======
const API_URL = "http://localhost:3000";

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
  const container = document.getElementById('toastNotif');
  if (!container) return;

  const toastEff = document.createElement("div")
  toastEff.className = "toastBox";
  toastEff.innerHTML = mess;

  container.appendChild(toastEff);

  setTimeout(() => {
    toastEff.classList.add('toastOut')
    setTimeout(() => {
      toastEff.remove()
    }, 600)
  }, 2000)
}

// FIX: dati top-level JSON.parse -> kapag sira ang laman ng localStorage, namamatay ang buong script
function getSavedUser() {
  try {
    return JSON.parse(localStorage.getItem("currentUser"));
  } catch {
    localStorage.removeItem("currentUser");
    return null;
  }
}

// Ginagawang "Juan Dela Cruz" ang input habang nagta-type
function capitalizeWords(input) {
  input.addEventListener("input", function () {
    const cursorPos = this.selectionStart;
    this.value = this.value.replace(/(^\w|\s\w|-\w)/g, (letter) =>
      letter.toUpperCase()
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
let closeTimer;
let isVerifying = false;

function pressKey(num) {
  for (let i = 0; i < pinBoxes.length; i++) {
    if (pinBoxes[i].value === "") {
      pinBoxes[i].value = num;

      if (i === pinBoxes.length - 1 && typeof checkComplete === "function") {
        checkComplete();
      }
      break;
    }
  }
}

function deleteKey() {
  for (let i = pinBoxes.length - 1; i >= 0; i--) {
    if (pinBoxes[i].value !== "") {
      pinBoxes[i].value = "";
      break;
    }
  }
}

async function checkComplete() {
  // FIX: iwas double-submit habang naghihintay ng response
  if (isVerifying) return;

  // 1. Pagsamahin ang tinype na digits mula sa lahat ng .pin-Input boxes
  let enteredPin = "";
  pinBoxes.forEach((box) => {
    enteredPin += box.value;
  });

  // Siguraduhing puno na lahat ng boxes
  if (enteredPin.length < pinBoxes.length) return;

  if (enteredPin.length === 4) {
    setLoader(true)
  }

  // FIX: binabasa na rito ang user (hindi na stale sa page load)
  const savedUser = getSavedUser();
  if (!savedUser || !savedUser.id) {
    show(notaccWrp3);
    window.location.replace("loginPage.html");
    return;
  }

  isVerifying = true;
  try {
    // 2. Ipadala ang userId at enteredPin sa server.js para i-compare sa Neon
    const response = await fetch(`${API_URL}/api/login-passcode`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        userId: savedUser.id,
        passcode: enteredPin,
      }),
    });

    const data = await response.json();

    if (data.success) {
      // TAMA ANG PIN! Pasok na sa dashboard
      window.location.replace("dashboard.html");
      return;
    }

    // MALING PIN! I-clear ang inputs at magpakita ng error
    pinBoxes.forEach((box) => (box.value = ""));

    // FIX: null-safe na (dati TypeError kapag wala sa page ang element)
    if (response.status === 404) {
      show("notaccWrp");
      localStorage.removeItem("currentUser");
      setLoader(false)
    } else if (response.status === 401) {
      show("notaccWrp2");
      setLoader(false)
    } else {
      showToast(data.message || "Something went wrong!");
    }
  } catch (error) {
    console.error("Error verifying passcode:", error);
    pinBoxes.forEach((box) => (box.value = ""));
    showToast("Something went wrong");
  } finally {
    isVerifying = false;
  }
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
  window.location.replace("loginPage.html");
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
// FIX: pareho na rin sa Sign In para hindi "Not found" dahil lang sa capitalization
if (loginInput) capitalizeWords(loginInput);

if (inputPin) {
  inputPin.addEventListener("input", function () {
    // Alisin ang kahit anong hindi numero at i-limit sa 4 digits
    this.value = this.value.replace(/\D/g, "").slice(0, 4);
  });
}

// FIX: hiwalay na ang setup ng bawat password field para kung may isang
// element na wala, hindi mamamatay yung isa pa
function setupPasswordToggle(input, btn, openIcon, closedIcon) {
  if (!input || !btn || !openIcon || !closedIcon) return;

  btn.style.display = "none";

  btn.addEventListener("click", function () {
    const isPassword = input.type === "password";
    input.type = isPassword ? "text" : "password";
    openIcon.style.display = isPassword ? "none" : "flex";
    closedIcon.style.display = isPassword ? "flex" : "none";
  });

  input.addEventListener("input", function () {
    if (this.value.trim() === "") {
      btn.style.display = "none";
      this.type = "password";
      openIcon.style.display = "flex";
      closedIcon.style.display = "none";
    } else {
      btn.style.display = "flex";
    }
  });
}

setupPasswordToggle(inputPass, toggleBtn, eyeOpen, eyeClosed);
setupPasswordToggle(loginPass, toggleBtn2, eyeOpen2, eyeClosed2);

// 4. DATABASE SERVER CODE (Create Account / Register)
if (loginForm && nameInput && inputPass && inputPin) {
  loginForm.addEventListener("submit", async function (e) {
    e.preventDefault();

    // FIX: dati, pati submit ng Sign In form nata-trigger din ito (nested forms).
    // Sinisigurado na sariling form lang ang pinoproseso.
    if (e.target !== loginForm) return;

    const username = nameInput.value.trim();
    const password = inputPass.value.trim();
    const passcode = inputPin.value.trim();

    // FIX: dapat eksaktong 4 digits ang PIN
    if (!/^\d{4}$/.test(passcode)) {
      showToast("PIN must be exactly 4 digits.");
      return;
    }

    setLoader(true);

    try {
      const response = await fetch(`${API_URL}/api/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password, passcode }),
      });

      const data = await response.json();
      setLoader(false);

      if (data.success) {
        localStorage.setItem("currentUser", JSON.stringify(data.user));
        show("loginWrap2");
        hide("loginWrap");
      } else if (response.status === 409) {
        // "Account already exists!" lang ang lalabas kapag talagang existing na
        show("warningAc");
      } else {
        // FIX: dati kahit anong error, "Account already exists" ang lumalabas
        showToast(data.message || "Something went wrong!");
      }
    } catch (error) {
      setLoader(false);
      console.error("Fetch error:", error);
      showToast("Something went wrong");
    }
  });
}

// 5. DATABASE SERVER CODE (Login / Verifying)
if (loginForm2 && loginInput && loginPass) {
  loginForm2.addEventListener("submit", async function (e) {
    e.preventDefault();

    const username = loginInput.value.trim();
    const password = loginPass.value.trim();

    setLoader(true);

    try {
      const response = await fetch(`${API_URL}/api/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });

      const data = await response.json();
      setLoader(false);

      
      if (response.status === 404) {
        showToast("Account not found!");
      } else if (response.status === 401) {
        // FIX: inayos ang unprofessional na error message
        showToast("Incorrect password. Please try again.");
      } else if (response.ok && data.success) {
        localStorage.setItem("currentUser", JSON.stringify(data.user));
        window.location.replace("index.html");
      } else {
        showToast(data.message || "Something went wrong!");
      }
    } catch (error) {
      setLoader(false);
      console.error("Fetch error:", error);
      showToast("Something went wrong");
    }
  });
}

function closeD() {
  hide("warningAc");
}

function closeWrapacc() {
  hide("notaccWrp");
  hide("notaccWrp2");
}

//Name display
document.addEventListener("DOMContentLoaded", function () {
  const savedUser = JSON.parse(localStorage.getItem("currentUser"));
  const displayName = document.getElementById('welName');

  if (savedUser && savedUser.username && displayName) {
    const firstName = savedUser.username.trim().split(/\s+/)[0];
    displayName.textContent = firstName;
  }
})
>>>>>>> 9cd50472a2b99a732e7355e08efbd14ac0026621
