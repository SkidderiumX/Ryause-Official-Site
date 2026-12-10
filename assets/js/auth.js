/* Ryause Discord login — OAuth2 authorization-code flow with PKCE, browser only.
   The Client Secret is never needed here: Discord treats this as a public client. */
(function () {
  "use strict";

  var CONFIG = {
    // Discord Developer Portal -> OAuth2 -> Client ID (public, safe to ship).
    clientId: "1580502190416732243",
    // Leave empty to use <origin><current folder>/login.html. Must match the portal exactly.
    redirectUri: "",
    // identify = user id, username, display name and avatar. Add "email" later if needed.
    scope: "identify"
  };

  var STORE = {
    session: "ryause.auth.session",
    flow: "ryause.auth.flow"
  };

  var busy = false;
  var accountMenuOpen = false;

  /* ----------------------------------------------------------------------
     Small helpers
     ---------------------------------------------------------------------- */

  function basePath() {
    return location.pathname.replace(/[^/]*$/, "");
  }

  function homeUrl() {
    return basePath() || "./";
  }

  function redirectUri() {
    var configured = String(CONFIG.redirectUri || "").trim();
    return configured || location.origin + basePath() + "login.html";
  }

  function isConfigured() {
    return /^\d{15,25}$/.test(String(CONFIG.clientId || "").trim());
  }

  function isLoginPage() {
    return document.body && document.body.getAttribute("data-auth-page") === "login";
  }

  function readJson(storage, key) {
    try {
      return JSON.parse(storage.getItem(key) || "null");
    } catch (error) {
      return null;
    }
  }

  function writeJson(storage, key, value) {
    try {
      storage.setItem(key, JSON.stringify(value));
    } catch (error) {
      /* private mode / quota: the login still works for this tab */
    }
  }

  function remove(storage, key) {
    try {
      storage.removeItem(key);
    } catch (error) {
      /* ignore */
    }
  }

  function readFlow() {
    return readJson(sessionStorage, STORE.flow) || {};
  }

  function writeFlow(flow) {
    writeJson(sessionStorage, STORE.flow, flow);
  }

  function readSession() {
    return readJson(localStorage, STORE.session);
  }

  function saveSession(session) {
    writeJson(localStorage, STORE.session, session);
  }

  function clearSession() {
    remove(localStorage, STORE.session);
  }

  function randomToken(bytes) {
    var buffer = new Uint8Array(bytes);
    crypto.getRandomValues(buffer);
    return base64Url(buffer);
  }

  function base64Url(bytes) {
    var binary = "";
    for (var index = 0; index < bytes.length; index++) {
      binary += String.fromCharCode(bytes[index]);
    }
    return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }

  function sha256(value) {
    return crypto.subtle.digest("SHA-256", new TextEncoder().encode(value)).then(function (digest) {
      return base64Url(new Uint8Array(digest));
    });
  }

  function escapeText(value) {
    return String(value == null ? "" : value);
  }

  function displayName(user) {
    return user.global_name || user.username || "Discord user";
  }

  function avatarUrl(user, size) {
    if (user.avatar) {
      var extension = String(user.avatar).indexOf("a_") === 0 ? "gif" : "png";
      return "https://cdn.discordapp.com/avatars/" + user.id + "/" + user.avatar + "." + extension +
        "?size=" + (size || 64);
    }
    var index = 0;
    try {
      index = Number((BigInt(user.id) >> BigInt(22)) % BigInt(6));
    } catch (error) {
      index = 0;
    }
    return "https://cdn.discordapp.com/embed/avatars/" + index + ".png";
  }

  /* ----------------------------------------------------------------------
     Session
     ---------------------------------------------------------------------- */

  function currentUser() {
    var session = readSession();
    if (!session || !session.user) return null;
    if (!session.expiresAt || Date.now() >= Number(session.expiresAt) - 60000) {
      clearSession();
      return null;
    }
    return session.user;
  }

  function logout() {
    clearSession();
    remove(sessionStorage, STORE.flow);
    notify();
  }

  function notify() {
    document.dispatchEvent(new CustomEvent("ryause:auth", { detail: currentUser() }));
  }

  /* ----------------------------------------------------------------------
     OAuth2 + PKCE
     ---------------------------------------------------------------------- */

  function login() {
    if (busy) return Promise.reject(new Error("A Discord login is already in progress."));
    if (!isConfigured()) {
      return Promise.reject(new Error("Discord login is not configured yet: add the Client ID in assets/js/auth.js."));
    }
    if (!window.crypto || !crypto.subtle || typeof TextEncoder === "undefined") {
      return Promise.reject(new Error("This browser cannot complete the Discord login. Open the site over HTTPS in a current browser."));
    }

    busy = true;
    var verifier = randomToken(64);
    var state = randomToken(24);

    return sha256(verifier).then(function (challenge) {
      writeFlow({
        verifier: verifier,
        state: state,
        redirectUri: redirectUri(),
        createdAt: Date.now()
      });
      var query = [
        "response_type=code",
        "client_id=" + encodeURIComponent(CONFIG.clientId),
        "redirect_uri=" + encodeURIComponent(redirectUri()),
        "scope=" + encodeURIComponent(CONFIG.scope),
        "state=" + encodeURIComponent(state),
        "code_challenge=" + encodeURIComponent(challenge),
        "code_challenge_method=S256"
      ];
      location.href = "https://discord.com/oauth2/authorize?" + query.join("&");
    });
  }

  function exchangeCode(code) {
    var flow = readFlow();
    var body = new URLSearchParams();
    body.set("client_id", CONFIG.clientId);
    body.set("grant_type", "authorization_code");
    body.set("code", code);
    body.set("redirect_uri", flow.redirectUri || redirectUri());
    body.set("code_verifier", flow.verifier || "");

    return fetch("https://discord.com/api/oauth2/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: body.toString(),
      credentials: "omit"
    }).then(function (response) {
      return response.json().catch(function () {
        return {};
      }).then(function (data) {
        if (!response.ok || !data.access_token) {
          throw new Error(data.error_description || data.error ||
            ("Discord rejected the login (HTTP " + response.status + ")."));
        }
        return data;
      });
    });
  }

  function fetchUser(accessToken) {
    return fetch("https://discord.com/api/users/@me", {
      headers: { Authorization: "Bearer " + accessToken },
      credentials: "omit"
    }).then(function (response) {
      return response.json().catch(function () {
        return {};
      }).then(function (user) {
        if (!response.ok || !user.id) {
          throw new Error(user.message || "Could not read your Discord profile.");
        }
        return user;
      });
    });
  }

  function cleanUrl() {
    try {
      history.replaceState(null, "", location.pathname);
    } catch (error) {
      /* ignore */
    }
  }

  function handleCallback() {
    var params = new URLSearchParams(location.search);
    var error = params.get("error");
    if (error) {
      remove(sessionStorage, STORE.flow);
      cleanUrl();
      return Promise.reject(new Error(error === "access_denied"
        ? "You cancelled the Discord login."
        : (params.get("error_description") || "Discord returned an error: " + error)));
    }

    var code = params.get("code");
    if (!code) {
      busy = false;
      return Promise.resolve(currentUser());
    }

    var returnedState = params.get("state") || "";
    var flow = readFlow();
    cleanUrl();

    if (!flow.verifier || !flow.state || returnedState !== flow.state) {
      remove(sessionStorage, STORE.flow);
      busy = false;
      return Promise.reject(new Error("The login response did not match this browser. Please try again."));
    }
    if (flow.createdAt && Date.now() - Number(flow.createdAt) > 10 * 60 * 1000) {
      remove(sessionStorage, STORE.flow);
      busy = false;
      return Promise.reject(new Error("The login took too long and expired. Please try again."));
    }

    return exchangeCode(code).then(function (token) {
      return fetchUser(token.access_token).then(function (user) {
        saveSession({
          user: {
            id: user.id,
            username: user.username,
            global_name: user.global_name || null,
            discriminator: user.discriminator || null,
            avatar: user.avatar || null
          },
          accessToken: token.access_token,
          refreshToken: token.refresh_token || "",
          scope: token.scope || CONFIG.scope,
          savedAt: Date.now(),
          expiresAt: Date.now() + Math.max(60, Number(token.expires_in) || 604800) * 1000
        });
        remove(sessionStorage, STORE.flow);
        busy = false;
        notify();
        return user;
      });
    }).catch(function (error) {
      busy = false;
      throw error;
    });
  }

  /* ----------------------------------------------------------------------
     Header account chip
     ---------------------------------------------------------------------- */

  function discordIcon() {
    var svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("aria-hidden", "true");
    var path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute("d", "M20.317 4.369A19.79 19.79 0 0 0 15.885 3c-.2.36-.43.85-.59 1.23a18.27 18.27 0 0 0-5.59 0A12.6 12.6 0 0 0 9.11 3a19.74 19.74 0 0 0-4.432 1.369C1.82 8.8 1.017 13.1 1.42 17.34a19.9 19.9 0 0 0 5.99 3.03c.48-.66.91-1.36 1.28-2.09-.7-.27-1.37-.6-2-1 .17-.12.33-.25.49-.38a14.2 14.2 0 0 0 12.64 0c.16.13.32.26.49.38-.63.4-1.3.73-2 1 .37.73.8 1.43 1.28 2.09a19.86 19.86 0 0 0 5.99-3.03c.49-4.92-.84-9.18-3.17-12.97ZM8.02 14.75c-1.17 0-2.13-1.07-2.13-2.38 0-1.3.94-2.38 2.13-2.38 1.2 0 2.15 1.08 2.13 2.38 0 1.31-.94 2.38-2.13 2.38Zm7.96 0c-1.17 0-2.13-1.07-2.13-2.38 0-1.3.94-2.38 2.13-2.38 1.2 0 2.15 1.08 2.13 2.38 0 1.31-.93 2.38-2.13 2.38Z");
    svg.appendChild(path);
    return svg;
  }

  function setMenu(open) {
    var menu = document.querySelector(".account-menu");
    var button = document.querySelector(".account-btn");
    if (!menu || !button) return;
    accountMenuOpen = open;
    menu.hidden = !open;
    button.setAttribute("aria-expanded", open ? "true" : "false");
  }

  function renderAccountChip() {
    var actions = document.querySelector(".header-actions");
    if (!actions) return;

    var existing = actions.querySelector(".auth-entry");
    if (existing) existing.remove();

    var user = currentUser();
    var entry = document.createElement("div");
    entry.className = "auth-entry";

    if (!user) {
      var link = document.createElement("a");
      link.className = "btn btn-ghost btn-sm auth-login";
      link.href = "login.html";
      link.appendChild(discordIcon());
      var label = document.createElement("span");
      label.textContent = "Login";
      link.appendChild(label);
      entry.appendChild(link);
    } else {
      var account = document.createElement("div");
      account.className = "account";

      var button = document.createElement("button");
      button.className = "account-btn";
      button.type = "button";
      button.setAttribute("aria-haspopup", "menu");
      button.setAttribute("aria-expanded", "false");

      var avatar = document.createElement("img");
      avatar.className = "account-avatar";
      avatar.src = avatarUrl(user, 64);
      avatar.alt = "";
      avatar.width = 26;
      avatar.height = 26;

      var name = document.createElement("span");
      name.className = "account-name";
      name.textContent = displayName(user);

      var chevron = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      chevron.setAttribute("class", "account-chevron");
      chevron.setAttribute("viewBox", "0 0 16 16");
      chevron.setAttribute("aria-hidden", "true");
      var chevronPath = document.createElementNS("http://www.w3.org/2000/svg", "path");
      chevronPath.setAttribute("d", "M4 6l4 4 4-4");
      chevron.appendChild(chevronPath);

      button.appendChild(avatar);
      button.appendChild(name);
      button.appendChild(chevron);
      button.addEventListener("click", function (event) {
        event.stopPropagation();
        setMenu(!accountMenuOpen);
      });

      var menu = document.createElement("div");
      menu.className = "account-menu";
      menu.setAttribute("role", "menu");
      menu.hidden = true;

      var title = document.createElement("p");
      title.className = "account-menu-title";
      title.appendChild(document.createTextNode("Signed in as "));
      var strong = document.createElement("strong");
      strong.textContent = "@" + escapeText(user.username);
      title.appendChild(strong);

      var accountLink = document.createElement("a");
      accountLink.className = "account-menu-item";
      accountLink.href = "login.html";
      accountLink.setAttribute("role", "menuitem");
      accountLink.textContent = "Account";

      var logoutButton = document.createElement("button");
      logoutButton.className = "account-menu-item is-danger";
      logoutButton.type = "button";
      logoutButton.setAttribute("role", "menuitem");
      logoutButton.textContent = "Log out";
      logoutButton.addEventListener("click", function () {
        logout();
      });

      menu.appendChild(title);
      menu.appendChild(accountLink);
      menu.appendChild(logoutButton);
      account.appendChild(button);
      account.appendChild(menu);
      entry.appendChild(account);
    }

    var toggle = actions.querySelector(".nav-toggle");
    if (toggle && toggle.parentNode === actions) {
      actions.insertBefore(entry, toggle);
    } else {
      actions.appendChild(entry);
    }
  }

  /* ----------------------------------------------------------------------
     Login page
     ---------------------------------------------------------------------- */

  function loginElements() {
    return {
      card: document.getElementById("auth-card"),
      logo: document.getElementById("auth-logo"),
      title: document.getElementById("auth-title"),
      copy: document.getElementById("auth-copy"),
      user: document.getElementById("auth-user"),
      avatar: document.getElementById("auth-avatar"),
      userName: document.getElementById("auth-user-name"),
      userTag: document.getElementById("auth-user-tag"),
      login: document.getElementById("auth-login"),
      continue: document.getElementById("auth-continue"),
      logout: document.getElementById("auth-logout"),
      error: document.getElementById("auth-error"),
      note: document.getElementById("auth-note")
    };
  }

  function showError(error) {
    var elements = loginElements();
    if (!elements.error) return;
    elements.error.textContent = error && error.message ? error.message : String(error);
    elements.error.hidden = false;
    if (elements.login) elements.login.disabled = false;
  }

  function hideError() {
    var elements = loginElements();
    if (elements.error) elements.error.hidden = true;
  }

  function showSignedOut() {
    var elements = loginElements();
    if (!elements.login) return;
    elements.card.setAttribute("data-state", "signed-out");
    if (elements.user) elements.user.hidden = true;
    if (elements.logo) elements.logo.hidden = false;
    if (elements.title) elements.title.textContent = "Sign in with Discord";
    if (elements.copy) {
      elements.copy.textContent = "Use your Discord account to sign in to the Ryause site. Only your username, display name and avatar are requested.";
    }
    elements.login.hidden = false;
    elements.login.disabled = !isConfigured();
    if (elements.continue) elements.continue.hidden = true;
    if (elements.logout) elements.logout.hidden = true;
    if (elements.note) {
      elements.note.hidden = false;
      elements.note.textContent = isConfigured()
        ? "Discord login is free and takes a few seconds. Ryause never sees your password."
        : "Login is not configured yet: add the Discord Client ID in assets/js/auth.js.";
    }
    if (!isConfigured()) showError(new Error("Discord login is not configured yet."));
  }

  function showSignedIn(user, justNow) {
    var elements = loginElements();
    if (!elements.user) return;
    elements.card.setAttribute("data-state", "signed-in");
    if (elements.logo) elements.logo.hidden = true;
    if (elements.title) elements.title.textContent = justNow ? "You're signed in" : "Discord account";
    if (elements.copy) {
      elements.copy.textContent = justNow
        ? "Login complete. Taking you back to the site…"
        : "You are signed in on this browser.";
    }
    elements.user.hidden = false;
    if (elements.avatar) elements.avatar.src = avatarUrl(user, 128);
    if (elements.userName) elements.userName.textContent = displayName(user);
    if (elements.userTag) elements.userTag.textContent = "@" + escapeText(user.username);
    if (elements.login) elements.login.hidden = true;
    if (elements.continue) {
      elements.continue.hidden = false;
      elements.continue.href = homeUrl();
    }
    if (elements.logout) elements.logout.hidden = false;
    if (elements.note) elements.note.hidden = true;
    hideError();

    if (justNow) {
      window.setTimeout(function () {
        location.replace(homeUrl());
      }, 1200);
    }
  }

  function initLoginPage() {
    var elements = loginElements();
    if (!elements.card) return;

    if (elements.login) {
      elements.login.addEventListener("click", function () {
        hideError();
        elements.login.disabled = true;
        login().catch(function (error) {
          showError(error);
          elements.login.disabled = false;
        });
      });
    }
    if (elements.logout) {
      elements.logout.addEventListener("click", function () {
        logout();
        showSignedOut();
      });
    }

    var params = new URLSearchParams(location.search);
    var fromDiscord = params.has("code") || params.has("error");
    if (fromDiscord) {
      if (elements.title) elements.title.textContent = "Finishing sign-in…";
      if (elements.copy) elements.copy.textContent = "Checking your Discord response…";
      if (elements.login) elements.login.hidden = true;
      handleCallback().then(function (user) {
        if (user) showSignedIn(user, true);
        else showSignedOut();
      }).catch(showError);
      return;
    }

    var user = currentUser();
    if (user) showSignedIn(user, false);
    else showSignedOut();
  }

  /* ----------------------------------------------------------------------
     Wiring
     ---------------------------------------------------------------------- */

  document.addEventListener("click", function (event) {
    if (!accountMenuOpen) return;
    if (event.target.closest && event.target.closest(".account")) return;
    setMenu(false);
  });

  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape" && accountMenuOpen) setMenu(false);
  });

  document.addEventListener("ryause:auth", function () {
    if (isLoginPage()) return;
    renderAccountChip();
  });

  window.addEventListener("storage", function (event) {
    if (event.key === STORE.session) renderAccountChip();
  });

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", function () {
      if (isLoginPage()) initLoginPage();
      else renderAccountChip();
    });
  } else if (isLoginPage()) {
    initLoginPage();
  } else {
    renderAccountChip();
  }

  window.RyauseAuth = {
    config: CONFIG,
    login: login,
    logout: logout,
    currentUser: currentUser,
    redirectUri: redirectUri,
    homeUrl: homeUrl,
    avatarUrl: avatarUrl,
    displayName: displayName
  };
})();
