const API_URL = "https://mypsbbbackend.onrender.com";

const JWT_ENDPOINT = `${API_URL}/api/check-session`;

(async () => {
  try {
    const user = JSON.parse(localStorage.getItem("currentUser"));
    const res = await fetch(JWT_ENDPOINT, {
      headers: { Authorization: `Bearer ${user?.token}` },
    });
    if (!res.ok) window.location.replace("index.html");
  } catch {
    window.location.replace("index.html");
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

document.addEventListener("DOMContentLoaded", function () {
  const savedUser = JSON.parse(localStorage.getItem("currentUser"));
  const display = document.querySelectorAll(".callName");

  if (savedUser && savedUser.username && display) {
    const fullname = savedUser.username.trim().split(/\s+/)[0];
    const first = fullname;

    display.forEach(function (cn) {
      cn.textContent = `${first} | Dashboard`;
    });
  }
});
