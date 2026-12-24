// link-email.js: i-link ang email sa account (Edit Profile button)
(() => {
  const API = "https://mypsbbbackend.onrender.com";
  const editBtn = document.getElementById("LinkEmail");
  if (!editBtn) return;

  // Ang value sa tabi ng "Email" na label
  const emailValue = [...document.querySelectorAll(".detail-row")]
    .find(
      (row) =>
        row.querySelector(".detail-label")?.textContent.trim() === "Email",
    )
    ?.querySelector(".detail-value");

  async function api(path, body) {
    let token;
    try {
      token = JSON.parse(localStorage.getItem("currentUser"))?.token;
    } catch {
      token = null;
    }
    if (!token) throw new Error("Please log in first.");

    const res = await fetch(API + path, {
      method: body ? "POST" : "GET",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.message || "Something went wrong.");
    return data;
  }

  api("/api/me")
    .then((me) => {
      if (emailValue) emailValue.textContent = me.email || "Not linked";
    })
    .catch((err) => console.error("Load email error:", err));

  document.body.insertAdjacentHTML(
    "beforeend",
    `
    <dialog id="emailDialog" aria-label="Link email"
     >
      <div class="email-box">
        <strong>Link your email</strong>
        <input id="linkEmail" type="email" placeholder="Email address" />
        <button type="button" id="linkSend">Send OTP</button>
        <input id="linkOtp" inputmode="numeric" maxlength="6" placeholder="6-digit OTP" />
        <input id="linkPin" type="password" inputmode="numeric" maxlength="4" placeholder="Your 4-digit PIN" />
        <p id="linkMsg" role="status"></p>
        <button type="button" id="linkSave">Link email</button>
        <button type="button" id="linkClose">Close</button>
      </div>
    </dialog>
  `,
  );

  const $ = (id) => document.getElementById(id);
  const say = (text) => ($("linkMsg").textContent = text);

  async function run(button, task) {
    button.disabled = true;
    say("Please wait...");
    try {
      await task();
    } catch (err) {
      say(err.message);
    } finally {
      button.disabled = false;
    }
  }

  editBtn.addEventListener("click", () => $("emailDialog").showModal());
  $("linkClose").addEventListener("click", () => {
    const dlg = $("emailDialog");
    dlg.classList.add("outs");
    setTimeout(() => {
      dlg.close();
      dlg.classList.remove("outs");
    }, 500);
  });

  $("linkSend").addEventListener("click", (e) =>
    run(e.target, async () => {
      const data = await api("/api/email/send-otp", {
        email: $("linkEmail").value.trim(),
      });
      say(data.message);
    }),
  );

  $("linkSave").addEventListener("click", (e) =>
    run(e.target, async () => {
      const email = $("linkEmail").value.trim().toLowerCase();
      const data = await api("/api/email/link", {
        email,
        otp: $("linkOtp").value.trim(),
        passcode: $("linkPin").value,
      });
      if (emailValue) emailValue.textContent = email;
      say(data.message);
      $("emailDialog").classList.add("outs");
      setTimeout(() => {
        $("emailDialog").close();
        $("emailDialog").classList.remove("outs");
        $("linkEmail").value = "";
        $("linkOtp").value = "";
        $("linkPin").value = "";
      }, 500);
    }),
  );
})();
