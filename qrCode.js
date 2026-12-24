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
    qrCode: "qr",
    "qrCode.html": "qr",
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

const $ = (id) => document.getElementById(id);

// ========================================
// QR SCANNER (auto-open camera)
// ========================================
(function () {
  "use strict";

  const MAX_FILE_BYTES = 5 * 1024 * 1024;
  const MAX_QR_CHARS = 600;

  function showToast(mess) {
    const container = $("toastNotif");
    if (!container) return;

    const toastEff = document.createElement("div");
    toastEff.className = "toastBox";
    toastEff.textContent = mess;
    container.appendChild(toastEff);

    setTimeout(() => {
      toastEff.classList.add("outs");
      setTimeout(() => toastEff.remove(), 600);
    }, 2000);
  }

  const $ = (id) => document.getElementById(id);

  let scanner = null;
  let done = false; // true kapag may nabasa nang valid QR
  let queue = Promise.resolve(); // para hindi magsabay ang open/stop ng camera

  $("backBtn").addEventListener("click", () => {
    window.location.href = "/dashboard.html";
  });

  if (typeof Html5Qrcode === "undefined") {
    showToast("Scanner failed to load. Check your connection, then refresh.");
    $("fileInput").disabled = true;
    return;
  }

  scanner = new Html5Qrcode("reader", {
    formatsToSupport: [Html5QrcodeSupportedFormats.QR_CODE],
    verbose: false,
  });

  function setStatus(message) {
    const el = $("status");
    if (el) el.textContent = message;
  }

  function run(task) {
    queue = queue.then(task).catch(() => {});
    return queue;
  }

  // ---------- VALIDATION ----------
  // Lahat ng laman ng QR ay itinuturing na hindi mapagkakatiwalaan.
  function parsePsbbQr(text) {
    if (typeof text !== "string" || text.length > MAX_QR_CHARS) return null;

    let data;
    try {
      data = JSON.parse(text);
    } catch {
      return null;
    }
    if (!data || data.bank !== "PSBB") return null;

    const name =
      typeof data.accountName === "string" ? data.accountName.trim() : "";
    // Bawal ang control at text-direction characters na pwedeng manloko
    if (!name || name.length > 60) return null;
    if (
      /[\u0000-\u001F\u007F\u200B-\u200F\u202A-\u202E\u2066-\u2069]/.test(name)
    )
      return null;

    if (typeof data.accountNo !== "string" || !/^\d{10}$/.test(data.accountNo))
      return null;

    const account = { accountName: name, accountNo: data.accountNo };

    if (data.type === "account") {
      return { type: "account", ...account };
    }

    // Deposit QR (format ng deposit.js)
    const validAmount =
      typeof data.amount === "string" &&
      /^\d{1,9}\.\d{2}$/.test(data.amount) &&
      Number(data.amount) > 0;
    const validRef =
      typeof data.ref === "string" && /^PSBB-\d{13}-\d{4}$/.test(data.ref);

    if (!validAmount || !validRef || data.currency !== "PHP") return null;

    return { type: "deposit", ...account, amount: data.amount, ref: data.ref };
  }

  // ---------- DISPLAY ----------
  function showResult(info) {
    const rows = [
      ["Account name", info.accountName],
      ["Account no.", info.accountNo],
    ];

    if (info.type === "deposit") {
      const amount = Number(info.amount).toLocaleString("en-PH", {
        style: "currency",
        currency: "PHP",
      });
      rows.push(["Amount", amount], ["Reference", info.ref]);
    }

    $("resultTitle").textContent =
      info.type === "deposit" ? "Deposit details" : "Account details";

    const list = $("resultList");
    list.replaceChildren();
    for (const [label, value] of rows) {
      const dt = document.createElement("dt");
      const dd = document.createElement("dd");
      dt.textContent = label;
      dd.textContent = value; // textContent lang, iwas XSS
      list.append(dt, dd);
    }

    $("result").hidden = false;
    showToast("QR code read.");

    // Para magamit ng ibang script mo (hal. auto-fill)
    document.dispatchEvent(new CustomEvent("psbb:qr", { detail: info }));
  }

  function handleText(text) {
    const info = parsePsbbQr(text);
    if (info) {
      done = true;
      showResult(info);
    } else {
      showToast("This is not a valid PSBB QR code.");
    }
  }

  // ---------- CAMERA ----------
  function startCamera() {
    return run(async () => {
      if (done || document.hidden || scanner.isScanning) return;

      if (!window.isSecureContext || !navigator.mediaDevices) {
        showToast(
          "The camera needs HTTPS or localhost. You can upload an image.",
        );
        return;
      }

      let handled = false;

      try {
        await scanner.start(
          { facingMode: "environment" },
          {
            fps: 10,
          },
          async (text) => {
            if (handled) return;
            handled = true;
            await stopCamera();
            handleText(text);
            // Kapag invalid ang QR, bubukas ulit pagkatapos ng 2 segundo
            if (!done) setTimeout(startCamera, 2000);
          },
          () => {}, // walang QR sa frame, normal lang ito
        );
        if (document.hidden) stopCamera();
      } catch {
        showToast(
          "Cannot open the camera. Allow camera access or upload an image.",
        );
      }
    });
  }

  async function closeCamera() {
    if (!scanner.isScanning) return;
    await scanner.stop();
    scanner.clear();
  }

  function stopCamera() {
    return run(closeCamera);
  }

  // ---------- IMAGE UPLOAD (hindi ina-upload sa server) ----------
  async function scanImage(event) {
    const input = event.target;
    const file = input.files[0];
    input.value = "";
    if (!file) return;

    if (
      !/^image\/(png|jpeg|webp)$/.test(file.type) ||
      file.size > MAX_FILE_BYTES
    ) {
      showToast("Use a PNG, JPG or WEBP image up to 5 MB.");
      return;
    }

    await run(async () => {
      await closeCamera();
      $("result").hidden = true;
      done = false;
      showToast("Reading image...");
      try {
        handleText(await scanner.scanFile(file, false));
      } catch {
        showToast("No QR code found. Try a clearer image.");
      } finally {
        scanner.clear();
      }
    });

    if (!done) setTimeout(startCamera, 2000);
  }

  function scanAgain() {
    done = false;
    $("result").hidden = true;
    startCamera();
  }

  $("closeBtn").addEventListener("click", function () {
    const box = $("result");
    box.classList.add("off"); // fade out

    setTimeout(() => {
      box.hidden = true;
      box.classList.remove("off");
      done = false;
      startCamera(); // bukas ulit ang camera
    }, 300);
  });

  $("GenBtns").addEventListener("click", function () {
    const wrap = $("GenOp");

    wrap.style.display = "none";
    wrap.classList.add("offs");
    setTimeout(() => {
      wrap.classList.remove("offs");
      done = false;
    }, 300);
  });

  $("againBtn").addEventListener("click", scanAgain);
  $("fileInput").addEventListener("change", scanImage);

  // Patay ang camera kapag umalis, bukas ulit pagbalik
  window.addEventListener("pagehide", stopCamera);
  window.addEventListener("pageshow", startCamera);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) stopCamera();
    else startCamera();
  });

  startCamera(); // auto-open
})();

function onGen() {
  const wrap = $("GenOp");

  wrap.style.display = "flex";
}

function DepositQr() {
    window.location.replace('/deposit.html')
  }
