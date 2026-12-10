/* Ryause Discord login — powered by Supabase Auth.
   The publishable key is safe to ship: Row Level Security decides what the browser may read.
   Never put a secret key (sb_secret_...) in this file. */
(function () {
  "use strict";

  var SUPABASE_URL = "https://lqkokegmgwtfilscrjay.supabase.co";
  var SUPABASE_KEY = "sb_publishable_yAscorxG2u_4RzhslsMybw_uWe-mwiu";
  var STORAGE_KEY = "ryause.auth";

  var client = null;
  var busy = false;
  var accountMenuOpen = false;

  /* ----------------------------------------------------------------------
     Helpers
     ---------------------------------------------------------------------- */

  function basePath() {
    return location.pathname.replace(/[^/]*$/, "");
  }

  function homeUrl() {
    return basePath() || "./";
  }

  function redirectUri() {
    return location.origin + basePath() + "login.html";
  }

  function isLoginPage() {
    return document.body && document.body.getAttribute("data-auth-page") === "login";
  }

  function isConfigured() {
    return /^https?:\/\/.+\.supabase\.co\/?$/.test(SUPABASE_URL) && String(SUPABASE_KEY).length > 20;
  }

  function getClient() {
    if (client) return client;
    if (!isConfigured()) return null;
    if (!window.supabase || typeof window.supabase.createClient !== "function") return null;

    client = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        flowType: "pkce",
        storageKey: STORAGE_KEY
      }
    });
    return client;
  }

  function getSession() {
    var sb = getClient();
    if (!sb) return Promise.resolve(null);
    return sb.auth.getSession().then(function (result) {
      if (result && result.error) throw result.error;
      return result && result.data ? result.data.session : null;
    });
  }

  function defaultAvatar(discordId) {
    var index = 0;
    try {
      index = Number((BigInt(discordId) >> BigInt(22)) % BigInt(6));
    } catch (error) {
      index = 0;
    }
    if (isNaN(index) || index < 0 || index > 5) index = 0;
    return "https://cdn.discordapp.com/embed/avatars/" + index + ".png";
  }

  function userFromSession(session) {
    if (!session || !session.user) return null;
    var user = session.user;
    var meta = user.user_metadata || {};
    var discordId = meta.provider_id || meta.sub || "";
    return {
      id: discordId || user.id,
      username: meta.user_name || meta.preferred_username ||
        (user.email ? String(user.email).split("@")[0] : "user"),
      name: meta.full_name || meta.name || meta.user_name || "Discord user",
      avatar: meta.avatar_url || defaultAvatar(discordId)
    };
  }

  function displayName(user) {
    return (user && user.name) || "Discord user";
  }

  function avatarUrl(user, size) {
    if (!user) return defaultAvatar("");
    var url = user.avatar || defaultAvatar(user.id);
    if (!size) return url;
    return url + (url.indexOf("?") === -1 ? "?" : "&") + "size=" + size;
  }

  function escapeText(value) {
    return String(value == null ? "" : value);
  }

  function cleanUrl() {
    try {
      history.replaceState(null, "", location.pathname);
    } catch (error) {
      /* ignore */
    }
  }

  function readUrlError() {
    var search = new URLSearchParams(location.search);
    var hash = new URLSearchParams(location.hash.replace(/^#/, ""));
    var code = search.get("error") || hash.get("error");
    if (!code) return null;
    var description = search.get("error_description") || hash.get("error_description") || "";
    if (code === "access_denied") return new Error("You cancelled the Discord login.");
    return new Error(description || "Discord returned an error: " + code);
  }

  function hasProviderResponse() {
    var search = new URLSearchParams(location.search);
    var hash = new URLSearchParams(location.hash.replace(/^#/, ""));
    return search.has("code") || search.has("error") ||
      hash.has("access_token") || hash.has("error");
  }

  /* ----------------------------------------------------------------------
     Session actions
     ---------------------------------------------------------------------- */

  function login() {
    if (busy) return Promise.reject(new Error("A Discord login is already in progress."));

    var sb = getClient();
    if (!sb) {
      return Promise.reject(new Error("Discord login could not load. Check your connection and refresh the page."));
    }

    busy = true;
    return sb.auth.signInWithOAuth({
      provider: "discord",
      options: {
        redirectTo: redirectUri()
      }
    }).then(function (result) {
      if (result && result.error) {
        busy = false;
        throw result.error;
      }
      /* The browser is navigating to Discord; keep busy until the page unloads. */
    }).catch(function (error) {
      busy = false;
      throw error;
    });
  }

  function logout() {
    var sb = getClient();
    if (!sb) return Promise.resolve();

    return sb.auth.signOut().then(function () {
      notify();
    }).catch(function (error) {
      notify();
      throw error;
    });
  }

  function notify() {
    document.dispatchEvent(new CustomEvent("ryause:auth"));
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

  function renderAccountChip(session) {
    var actions = document.querySelector(".header-actions");
    if (!actions) return;

    var existing = actions.querySelector(".auth-entry");
    if (existing) existing.remove();
    accountMenuOpen = false;

    var user = userFromSession(session);
    var entry = document.createElement("div");
    entry.className = "auth-entry";

    if (!user) {
      var link = document.createElement("a");
      link.className = "btn btn-ghost btn-sm auth-login";
      link.href = isLoginPage() ? homeUrl() + "login.html" : "login.html";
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
        logout().catch(function () {
          /* even if the network call fails, the local session is gone */
        });
        renderAccountChip(null);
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

  function refreshChip() {
    getSession().then(renderAccountChip).catch(function () {
      renderAccountChip(null);
    });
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
    if (!elements.card || !elements.login) return;
    elements.card.setAttribute("data-state", "signed-out");
    if (elements.user) elements.user.hidden = true;
    if (elements.logo) elements.logo.hidden = false;
    if (elements.title) elements.title.textContent = "Sign in with Discord";
    if (elements.copy) {
      elements.copy.textContent = "Use your Discord account to sign in to the Ryause site. Only your username, display name and avatar are used.";
    }
    elements.login.hidden = false;
    elements.login.disabled = !isConfigured();
    if (elements.continue) elements.continue.hidden = true;
    if (elements.logout) elements.logout.hidden = true;
    if (elements.note) {
      elements.note.hidden = false;
      elements.note.textContent = isConfigured()
        ? "Discord login is free and takes a few seconds. Ryause never sees your password."
        : "Login is not configured yet: add the Supabase URL and publishable key in assets/js/auth.js.";
    }
  }

  function showSignedIn(user, justNow) {
    var elements = loginElements();
    if (!elements.card || !elements.user) return;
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

  function showFinishing() {
    var elements = loginElements();
    if (elements.title) elements.title.textContent = "Finishing sign-in…";
    if (elements.copy) elements.copy.textContent = "Checking your Discord response…";
    if (elements.login) elements.login.hidden = true;
    if (elements.note) elements.note.hidden = true;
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
        elements.logout.disabled = true;
        logout().then(function () {
          showSignedOut();
        }).catch(function () {
          showSignedOut();
        }).then(function () {
          elements.logout.disabled = false;
        });
      });
    }

    if (!getClient()) {
      showSignedOut();
      showError(new Error("Discord login could not load. Check your connection and refresh the page."));
      return;
    }

    var urlError = readUrlError();
    var fromProvider = hasProviderResponse();
    if (fromProvider) showFinishing();

    getSession().then(function (session) {
      cleanUrl();
      if (session) {
        showSignedIn(userFromSession(session), fromProvider);
        return;
      }
      showSignedOut();
      if (urlError) {
        showError(urlError);
      } else if (fromProvider) {
        showError(new Error("Sign-in could not be completed. Please try again."));
      }
    }).catch(function (error) {
      cleanUrl();
      showSignedOut();
      showError(error);
    });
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
    if (!isLoginPage()) refreshChip();
  });

  window.addEventListener("storage", function (event) {
    if (event.key === STORAGE_KEY) refreshChip();
  });

  function watchAuth() {
    var sb = getClient();
    if (!sb) return;
    sb.auth.onAuthStateChange(function (event, session) {
      if (isLoginPage()) return;
      /* Keep this callback synchronous: no calls back into supabase here. */
      renderAccountChip(session);
    });
  }

  function boot() {
    if (isLoginPage()) {
      initLoginPage();
      return;
    }
    refreshChip();
    watchAuth();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }

  window.RyauseAuth = {
    login: login,
    logout: logout,
    getSession: getSession,
    userFromSession: userFromSession,
    redirectUri: redirectUri,
    homeUrl: homeUrl,
    avatarUrl: avatarUrl,
    displayName: displayName,
    client: getClient
  };
})();
