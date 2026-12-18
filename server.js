require("dotenv").config();

// Gumamit ng IPv4 muna para pare-pareho ang IP na nakikita ng Brevo
// (mas madaling i-whitelist sa Authorised IPs kaysa IPv6)
require("dns").setDefaultResultOrder("ipv4first");

const express = require("express");
const cors = require("cors");
const crypto = require("crypto");
const { Pool } = require("pg");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");

// ---------- JWT ----------
const JWT_KEY = process.env.JWT_KEY;
if (!JWT_KEY) {
  throw new Error("Missing JWT_KEY sa .env");
}
const JWT_EXPIRES_IN = "30d";

const createToken = (userId) =>
  jwt.sign({}, JWT_KEY, {
    algorithm: "HS256",
    expiresIn: JWT_EXPIRES_IN,
    subject: String(userId),
  });

// 403 ang gamit para hindi mapagkamalang "maling passcode" (401) ng frontend
function requireAuth(req, res, next) {
  const [scheme, token] = (req.headers.authorization || "").split(" ");

  try {
    if (scheme !== "Bearer" || !token) throw new Error("No token");
    const payload = jwt.verify(token, JWT_KEY, { algorithms: ["HS256"] });
    req.userId = payload.sub;
    next();
  } catch {
    res.status(403).json({
      success: false,
      message: "Session expired. Please log in again.",
    });
  }
}

const app = express();
app.use(cors());
app.use(express.json());

// Connect sa Neon PostgreSQL
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: {
    rejectUnauthorized: false,
  },
});

// Helpers para sa validation
const isNonEmptyString = (v) => typeof v === "string" && v.trim() !== "";
const isValidPin = (v) => typeof v === "string" && /^\d{4}$/.test(v);
// True kapag ang password ay may kasamang username (kapag 3+ characters ang username)
const passwordContainsUsername = (password, username) => {
  const u = String(username || "").trim().toLowerCase();
  return u.length >= 3 && String(password).toLowerCase().includes(u);
};
const normalizeEmail = (v) =>
  typeof v === "string" ? v.trim().toLowerCase() : "";
const isValidEmail = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);

// Test route para makita kung connected na sa Neon
app.get("/", async (req, res) => {
  try {
    const result = await pool.query("SELECT NOW()");
    res.send("Connected to Neon DB! Server time: " + result.rows[0].now);
  } catch (err) {
    console.error(err);
    res.status(500).send("Database connection failed");
  }
});

// 1. LOGIN ENDPOINT (Verify Username + Password at ibalik ang User ID)
app.post("/api/login", async (req, res) => {
  const { username, password } = req.body;

  if (!isNonEmptyString(username) || !isNonEmptyString(password)) {
    return res.status(400).json({
      success: false,
      message: "Username and password are required",
    });
  }

  try {
    // Case-insensitive para hindi mag "Not found" kapag iba ang capitalization
    const result = await pool.query(
      "SELECT id, username, password FROM users WHERE LOWER(username) = LOWER($1)",
      [username.trim()],
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Account not found",
      });
    }

    // I-check kung tugma ang password
    let matchedUser = null;
    for (const row of result.rows) {
      const isMatch = await bcrypt.compare(password, row.password);
      if (isMatch) {
        matchedUser = row;
        break;
      }
    }

    if (!matchedUser) {
      return res.status(401).json({
        success: false,
        message: "Incorrect password",
      });
    }

    // Ibalik ang ID at Username sa frontend
    res.json({
      success: true,
      message: "Login successful!",
      token: createToken(matchedUser.id),
      user: {
        id: matchedUser.id,
        username: matchedUser.username,
      },
    });
  } catch (error) {
    console.error("Login error:", error);
    res.status(500).json({ success: false, message: "Server error" });
  }
});

// 2. PASSCODE ENDPOINT (Para sa checkComplete() sa frontend)
app.post("/api/login-passcode", requireAuth, async (req, res) => {
  const { passcode } = req.body;
  const userId = req.userId; // galing sa token, hindi sa body

  if (!isNonEmptyString(passcode)) {
    return res.status(400).json({
      success: false,
      message: "Missing passcode",
    });
  }

  try {
    const result = await pool.query(
      "SELECT passcode FROM users WHERE id = $1",
      [userId],
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    const isMatch = await bcrypt.compare(passcode, result.rows[0].passcode);

    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: "Incorrect passcode",
      });
    }

    res.json({
      success: true,
      message: "Passcode verified!",
    });
  } catch (error) {
    console.error("Passcode verification error:", error);
    res.status(500).json({ success: false, message: "Server error" });
  }
});

// 3. REGISTER ENDPOINT (Create Account)
app.post("/api/register", async (req, res) => {
  const { username, password, passcode } = req.body;

  if (!isNonEmptyString(username) || !isNonEmptyString(password)) {
    return res.status(400).json({
      success: false,
      message: "Username and password are required",
    });
  }
  if (!isValidPin(passcode)) {
    return res.status(400).json({
      success: false,
      message: "Passcode must be exactly 4 digits",
    });
  }

  const cleanUsername = username.trim();

  // Bawal ang password na kasama ang username (case-insensitive)
  if (passwordContainsUsername(password, cleanUsername)) {
    return res.status(400).json({
      success: false,
      message: "Password must not contain your username",
    });
  }

  try {
    const checkUser = await pool.query(
      "SELECT id FROM users WHERE LOWER(username) = LOWER($1)",
      [cleanUsername],
    );

    if (checkUser.rows.length > 0) {
      return res.status(409).json({
        success: false,
        message: "Account already exists!",
      });
    }

    // Hash ng password at passcode
    const hashedPassword = await bcrypt.hash(password, 10);
    const hashedPasscode = await bcrypt.hash(passcode, 10);

    // Save sa Neon DB
    const newUser = await pool.query(
      "INSERT INTO users (username, password, passcode) VALUES ($1, $2, $3) RETURNING id, username",
      [cleanUsername, hashedPassword, hashedPasscode],
    );

    res.status(201).json({
      success: true,
      message: "Account created successfully!",
      token: createToken(newUser.rows[0].id),
      user: newUser.rows[0],
    });
  } catch (error) {
    // Race condition: may UNIQUE constraint sa DB
    if (error.code === "23505") {
      return res.status(409).json({
        success: false,
        message: "Account already exists!",
      });
    }
    console.error("Register error:", error);
    res.status(500).json({ success: false, message: "Server error" });
  }
});

// 4. RESET PASSWORD ENDPOINT
// userId + 4-digit passcode ang pang-verify bago palitan ang password
const resetAttempts = new Map(); // userId -> { count, lockUntil }
const RESET_MAX_ATTEMPTS = 5;
const RESET_LOCK_MS = 10 * 60 * 1000; // 10 minutes

app.post("/api/reset-password", requireAuth, async (req, res) => {
  const { passcode, newPassword } = req.body;
  const userId = req.userId; // galing sa token, hindi sa body

  if (!isValidPin(passcode) || !isNonEmptyString(newPassword)) {
    return res.status(400).json({
      success: false,
      message: "4-digit passcode and new password are required",
    });
  }
  if (newPassword.length < 8) {
    return res.status(400).json({
      success: false,
      message: "Password must be at least 8 characters",
    });
  }

  // Limitahan ang maling try (4 digits lang ang PIN kaya madaling i-brute force)
  const key = String(userId);
  const attempt = resetAttempts.get(key);
  if (attempt && attempt.lockUntil && Date.now() < attempt.lockUntil) {
    return res.status(429).json({
      success: false,
      message: "Too many failed attempts. Please try again later.",
    });
  }

  try {
    const result = await pool.query(
      "SELECT passcode FROM users WHERE id = $1",
      [userId],
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    const isMatch = await bcrypt.compare(passcode, result.rows[0].passcode);

    if (!isMatch) {
      const current = resetAttempts.get(key) || { count: 0, lockUntil: 0 };
      current.count += 1;
      if (current.count >= RESET_MAX_ATTEMPTS) {
        current.lockUntil = Date.now() + RESET_LOCK_MS;
        current.count = 0;
      }
      resetAttempts.set(key, current);

      return res.status(401).json({
        success: false,
        message: "Incorrect passcode",
      });
    }

    resetAttempts.delete(key);

    const hashedPassword = await bcrypt.hash(newPassword, 10);
    await pool.query("UPDATE users SET password = $1 WHERE id = $2", [
      hashedPassword,
      userId,
    ]);

    res.json({ success: true, message: "Password updated successfully!" });
  } catch (error) {
    console.error("Reset password error:", error);
    res.status(500).json({ success: false, message: "Server error" });
  }
});

// ===================== OTP (BREVO) =====================

const otpStore = new Map(); // Temporary storage ng OTPs
const OTP_TTL_MS = 5 * 60 * 1000; // 5 minutes
const OTP_RESEND_COOLDOWN_MS = 30 * 1000; // 30 seconds bago makapag-resend
const OTP_MAX_ATTEMPTS = 5; // max na maling try bago ma-invalidate

// FIXED: tamang Brevo Transactional Email API URL
const BREVO_ENDPOINT = "https://api.brevo.com/v3/smtp/email";

// FIXED: public URL ng logo (hindi gagana ang "PSBB.png" na relative path sa email)
// Ilagay sa .env: LOGO_URL=https://raw.githubusercontent.com/<username>/<repo>/main/PSBB.png
const LOGO_URL = process.env.LOGO_URL || "";

// Linisin ang expired na OTPs kada minuto
setInterval(() => {
  const now = Date.now();
  for (const [key, record] of otpStore.entries()) {
    if (now > record.expiresAt) otpStore.delete(key);
  }
}, 60 * 1000).unref();

// Helper function para magpadala ng email via Brevo API
async function sendOTPEmail(toEmail, otpCode) {
  const logoHtml = LOGO_URL
    ? `<img src="${LOGO_URL}" alt="PSBB Logo" width="160" style="display: block; margin: 0 auto 15px auto;" />`
    : "";

  const response = await fetch(BREVO_ENDPOINT, {
    method: "POST",
    headers: {
      accept: "application/json",
      "api-key": process.env.BREVO_API_KEY,
      "content-type": "application/json",
    },
    body: JSON.stringify({
      sender: {
        name: process.env.SENDER_NAME,
        email: process.env.SENDER_EMAIL,
      },
      to: [{ email: toEmail }],
      subject: "Your Verification OTP Code",
      htmlContent: `
        <div
          style="
            font-family: Arial, sans-serif;
            padding: 25px;
            background: #15803d;
            color: #ffffff;
            border-radius: 20px;
            text-align: center;
            max-width: 480px;
            margin: 0 auto;
          "
        >
          ${logoHtml}

          <h2 style="margin-bottom: 5px;">Verification Code</h2>
          <p style="margin-top: 0;">Your Email OTP code is</p>

          <h1
            style="
              letter-spacing: 6px;
              color: #facc15;
              background: #1b263b;
              padding: 12px 20px;
              border-radius: 15px;
              display: inline-block;
              margin: 10px 0;
            "
          >
            ${otpCode}
          </h1>

          <p style="font-size: 14px;">Code will remain valid within 5 minutes.</p>
          <p style="font-size: 12px; color: #e2e8f0; margin-top: 20px;">
            Do not share your Email OTP to anyone. If you did not initiate this request,
            immediately ignore this message.
          </p>
        </div>
      `,
    }),
  });

  if (!response.ok) {
    // Para makita ang totoong dahilan ng Brevo sa console
    const errorData = await response.json().catch(() => ({}));
    console.error("Brevo response:", response.status, errorData);
    throw new Error(errorData.message || "Failed to send email via Brevo");
  }

  return await response.json();
}

// 1. SEND OTP ROUTE
app.post("/api/send-otp", async (req, res) => {
  const email = normalizeEmail(req.body.email);

  if (!email) {
    return res
      .status(400)
      .json({ success: false, message: "Email is required." });
  }
  if (!isValidEmail(email)) {
    return res
      .status(400)
      .json({ success: false, message: "Invalid email address." });
  }

  // Cooldown para hindi ma-spam ang email at Brevo quota
  const existing = otpStore.get(email);
  if (existing && Date.now() - existing.sentAt < OTP_RESEND_COOLDOWN_MS) {
    return res.status(429).json({
      success: false,
      message: "Please wait a few seconds before requesting a new OTP.",
    });
  }

  // Mas secure kaysa Math.random
  const otp = crypto.randomInt(100000, 1000000).toString();
  const now = Date.now();

  try {
    await sendOTPEmail(email, otp);

    // I-save lang ang OTP kapag successful ang pagpapadala
    otpStore.set(email, {
      otp,
      expiresAt: now + OTP_TTL_MS,
      sentAt: now,
      attempts: 0,
    });

    res.status(200).json({ success: true, message: "OTP sent successfully!" });
  } catch (error) {
    console.error("Brevo Error:", error);
    res.status(500).json({ success: false, message: "Failed to send OTP." });
  }
});

// 2. VERIFY OTP ROUTE
app.post("/api/verify-otp", (req, res) => {
  const email = normalizeEmail(req.body.email);
  const otp = typeof req.body.otp === "string" ? req.body.otp.trim() : "";

  if (!email || !otp) {
    return res
      .status(400)
      .json({ success: false, message: "Email and OTP are required." });
  }

  const record = otpStore.get(email);

  if (!record) {
    return res
      .status(400)
      .json({ success: false, message: "No OTP requested for this email." });
  }

  if (Date.now() > record.expiresAt) {
    otpStore.delete(email);
    return res
      .status(400)
      .json({ success: false, message: "OTP has expired." });
  }

  if (record.otp !== otp) {
    record.attempts += 1;
    if (record.attempts >= OTP_MAX_ATTEMPTS) {
      otpStore.delete(email);
      return res.status(429).json({
        success: false,
        message: "Too many incorrect attempts. Please request a new OTP.",
      });
    }
    return res
      .status(401)
      .json({ success: false, message: "Incorrect OTP code." });
  }

  otpStore.delete(email);
  res.status(200).json({ success: true, message: "OTP verified!" });
});

app.get("/api/check-session", requireAuth, (req, res) => {
  res.json({ success: true });
});

(async () => {
  // 1. Pigilan ang loop kung nasa landing/login page na ang user
  const currentPage = window.location.pathname.split("/").pop();
  if (currentPage === "ladingIndex.html" || currentPage === "loginPage.html") {
    return;
  }

  try {
    const user = JSON.parse(localStorage.getItem("currentUser"));

    // 2. Kung walang token, redirect agad nang hindi na nagfe-fetch
    if (!user || !user.token) {
      window.location.replace("ladingIndex.html");
      return;
    }

    const res = await fetch(JWT_ENDPOINT, {
      headers: { Authorization: `Bearer ${user.token}` },
    });

    // 3. I-redirect lang kung explicit na unauthorized (401/403), hindi pag nag-timeout ang Render
    if (res.status === 401 || res.status === 403) {
      localStorage.removeItem("currentUser");
      window.location.replace("ladingIndex.html");
    }
  } catch (err) {
    console.error("JWT check failed:", err);
  }
})();


const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});