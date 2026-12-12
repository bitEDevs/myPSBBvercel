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