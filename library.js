
"use strict";

let libraryGoogleToken = null;
let libraryGoogleEmail = "";
let googleInitAttempts = 0;

const GOOGLE_CLIENT_ID =
  "649147600537-nro1te7iqb2bh8jee0p03n6ag0hn41ht.apps.googleusercontent.com";

function libraryMessage(message) {
  const box = document.getElementById("libraryAdminMessage");
  if (box) box.textContent = message;
}

function libraryLoginStatus(message) {
  const box = document.getElementById("libraryLoginStatus");
  if (box) {
    box.style.display = "block";
    box.textContent = message;
  }
}

async function handleGoogleLogin(response) {
  libraryLoginStatus("Google Login तपासत आहे...");

  try {
    const result = await fetch("/api/auth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ credential: response.credential })
    });

    const data = await result.json();

    if (!result.ok || !data.success) {
      throw new Error(data.message || "Login अयशस्वी.");
    }

    libraryGoogleToken = response.credential;
    libraryGoogleEmail = data.email || "";

    const isAdmin = data.role === "admin";
    const panel = document.getElementById("libraryAdminPanel");
    const logout = document.getElementById("libraryLogoutBtn");

    if (panel) panel.style.display = isAdmin ? "block" : "none";
    if (logout) logout.style.display = "inline-block";

    libraryLoginStatus(
      "Login यशस्वी: " + libraryGoogleEmail +
      (isAdmin ? " (Admin)" : " (सामान्य वापरकर्ता)")
    );

    libraryLoadBooks();

  } catch (error) {
    libraryGoogleToken = null;
    libraryLoginStatus("त्रुटी: " + error.message);
  }
}

function initializeGoogleLogin() {
  const container = document.getElementById("googleLoginButton");
  if (!container) return;

  if (!window.google?.accounts?.id) {
    if (googleInitAttempts < 30) {
      googleInitAttempts++;
      setTimeout(initializeGoogleLogin, 500);
    } else {
      libraryLoginStatus("Google Login सेवा लोड झाली नाही. इंटरनेट तपासा.");
    }
    return;
  }

  google.accounts.id.initialize({
    client_id: GOOGLE_CLIENT_ID,
    callback: handleGoogleLogin
  });

  container.innerHTML = "";

  google.accounts.id.renderButton(container, {
    theme: "outline",
    size: "large",
    text: "signin_with",
    shape: "rectangular",
    width: 280
  });
}

function libraryLogout() {
  libraryGoogleToken = null;
  libraryGoogleEmail = "";

  const panel = document.getElementById("libraryAdminPanel");
  const logout = document.getElementById("libraryLogoutBtn");

  if (panel) panel.style.display = "none";
  if (logout) logout.style.display = "none";

  if (window.google?.accounts?.id) {
    google.accounts.id.disableAutoSelect();
  }

  libraryLoginStatus("आपण Logout केले आहे.");
  libraryMessage("");
}

async function libraryLoadBooks() {
  const host = document.getElementById("libraryBooksList");
  if (!host) return;

  host.textContent = "📚 साहित्य लोड होत आहे...";

  try {
    const response = await fetch("/api/library", {
      method: "GET",
      cache: "no-store"
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || data.error || "साहित्य मिळाले नाही.");
    }

    const books = Array.isArray(data) ? data : (data.books || []);
    const filter = document.getElementById("libraryFilter")?.value || "";

    const filtered = books.filter(book =>
      !filter || book.category === filter
    );

    host.innerHTML = "";

    if (!filtered.length) {
      host.textContent = "या प्रकारातील साहित्य सध्या उपलब्ध नाही.";
      return;
    }

    filtered.forEach(book => {
      const card = document.createElement("div");
      card.className = "tile";
      card.style.marginTop = "12px";

      const title = document.createElement("h3");
      title.textContent = book.title || "नाव उपलब्ध नाही";

      const category = document.createElement("p");
      category.textContent = "प्रकार: " + (book.category || "इतर");

      const description = document.createElement("p");
      description.textContent = book.description || "";

      const open = document.createElement("a");
      open.textContent = "📖 साहित्य उघडा";
      open.target = "_blank";
      open.rel = "noopener noreferrer";

      try {
        const url = new URL(book.url);
        if (["http:", "https:"].includes(url.protocol)) {
          open.href = url.href;
        } else {
          open.textContent = "अवैध साहित्य दुवा";
          open.removeAttribute("target");
        }
      } catch {
        open.textContent = "साहित्याचा दुवा उपलब्ध नाही";
      }

      card.append(title, category, description, open);

      if (libraryGoogleToken) {
        const adminPanel = document.getElementById("libraryAdminPanel");

        if (adminPanel && adminPanel.style.display !== "none") {
          const actions = document.createElement("div");
          actions.style.marginTop = "12px";

          const edit = document.createElement("button");
          edit.type = "button";
          edit.className = "secondary";
          edit.textContent = "✏️ बदल करा";
          edit.addEventListener("click", () => libraryEditBook(book));

          const remove = document.createElement("button");
          remove.type = "button";
          remove.className = "secondary";
          remove.textContent = "🗑️ हटवा";
          remove.addEventListener("click", () => libraryDeleteBook(book.id));

          actions.append(edit, remove);
          card.appendChild(actions);
        }
      }

      host.appendChild(card);
    });

  } catch (error) {
    host.textContent = "त्रुटी: " + error.message;
  }
}

async function libraryAddBook() {
  if (!libraryGoogleToken) {
    libraryMessage("साहित्य जोडण्यासाठी Admin Login आवश्यक आहे.");
    return;
  }

  const title = document.getElementById("libraryTitle").value.trim();
  const category = document.getElementById("libraryCategory").value;
  const description = document.getElementById("libraryDescription").value.trim();
  const url = document.getElementById("libraryUrl").value.trim();

  if (!title || !category || !url) {
    libraryMessage("नाव, प्रकार आणि URL भरणे आवश्यक आहे.");
    return;
  }

  let validUrl;
  try {
    validUrl = new URL(url);
    if (!["http:", "https:"].includes(validUrl.protocol)) throw new Error();
  } catch {
    libraryMessage("योग्य https:// किंवा http:// URL टाका.");
    return;
  }

  try {
    const response = await fetch("/api/library", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": "Bearer " + libraryGoogleToken
      },
      body: JSON.stringify({
        title,
        category,
        description,
        url: validUrl.href
      })
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || data.error || "साहित्य जोडता आले नाही.");
    }

    libraryMessage("✅ साहित्य यशस्वीपणे जोडले!");
    document.getElementById("libraryTitle").value = "";
    document.getElementById("libraryCategory").value = "";
    document.getElementById("libraryDescription").value = "";
    document.getElementById("libraryUrl").value = "";

    await libraryLoadBooks();

  } catch (error) {
    libraryMessage("त्रुटी: " + error.message);
  }
}

async function libraryEditBook(book) {
  if (!libraryGoogleToken) return;

  const title = prompt("साहित्याचे नवीन नाव:", book.title || "");
  if (title === null) return;

  const description = prompt("नवीन वर्णन:", book.description || "");
  if (description === null) return;

  const url = prompt("नवीन URL:", book.url || "");
  if (url === null) return;

  let validUrl;
  try {
    validUrl = new URL(url.trim());
    if (!["http:", "https:"].includes(validUrl.protocol)) throw new Error();
  } catch {
    alert("योग्य URL टाका.");
    return;
  }

  try {
    const response = await fetch("/api/library", {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        "Authorization": "Bearer " + libraryGoogleToken
      },
      body: JSON.stringify({
        id: book.id,
        title: title.trim(),
        category: book.category,
        description: description.trim(),
        url: validUrl.href
      })
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || data.error || "बदल करता आले नाही.");
    }

    libraryMessage("✅ साहित्य अपडेट झाले.");
    await libraryLoadBooks();

  } catch (error) {
    libraryMessage("त्रुटी: " + error.message);
  }
}

async function libraryDeleteBook(id) {
  if (!libraryGoogleToken || !id) return;
  if (!confirm("हे साहित्य कायमचे हटवायचे आहे का?")) return;

  try {
    const response = await fetch(
      "/api/library?id=" + encodeURIComponent(id),
      {
        method: "DELETE",
        headers: {
          "Authorization": "Bearer " + libraryGoogleToken
        }
      }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || data.error || "साहित्य हटवता आले नाही.");
    }

    libraryMessage("✅ साहित्य हटवले.");
    await libraryLoadBooks();

  } catch (error) {
    libraryMessage("त्रुटी: " + error.message);
  }
}

window.addEventListener("load", () => {
  initializeGoogleLogin();
  libraryLoadBooks();
});
