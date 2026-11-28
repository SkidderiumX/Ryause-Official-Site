/* ==========================================================================
   Ryause ClickGUI preview
   A browser reimplementation of the client's MiauClickGui screen.
   Layout, sizes, colours and timings mirror the Java sources.
   ========================================================================== */
(function () {
  "use strict";

  var DATA = Array.isArray(window.RYAUSE_MODULES) ? window.RYAUSE_MODULES : [];
  var stage = document.getElementById("cg-stage");
  var canvas = document.getElementById("cg-canvas");
  var columnHost = document.getElementById("cg-columns");
  if (!stage || !canvas || !columnHost || !DATA.length) return;

  /* ------------------------------------------------------------------------
     Metrics (client values, in GUI pixels)
     ------------------------------------------------------------------------ */

  var CATEGORY_ORDER = [
    "combat", "movement", "player", "world", "render", "network",
    "minigames", "other", "client", "scripts", "profiles",
  ];

  var COL_W = 92;
  var COL_GAP = 10;
  var PAD = 5;
  var TITLE_H = 13;
  var HEAD_GAP = 3;
  var CONTENT_PAD = 2;
  var MODULE_H = 16;
  var OPEN_MS = 320;
  var EXPAND_MS = 280;
  var CAP_RATIO = 0.8;
  var SCALES = [1.2, 1.5, 1.9];
  var STORE = "ryause.clickgui.v1";

  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ------------------------------------------------------------------------
     Icons — 8x8 pixel-art stand-ins for the client's item icons
     ------------------------------------------------------------------------ */

  function icon(inner) {
    return '<svg viewBox="0 0 8 8" shape-rendering="geometricPrecision" aria-hidden="true">' + inner + "</svg>";
  }

  var ICONS = {
    combat: icon('<path d="M6.6 1.4 3.1 4.9" stroke="#8fe6ff" stroke-width="1.5" stroke-linecap="round"/><path d="M2 4.6 3.4 6" stroke="#d7b06a" stroke-width="1.3"/><path d="M1.4 6.2 2.4 7.2" stroke="#8a5f34" stroke-width="1.2" stroke-linecap="round"/>'),
    movement: icon('<path d="M2.2 1.8h2v3.1h2.6v2.1H2.2z" fill="#cbd5e3"/><path d="M2.2 6.4h4.6v.8H2.2z" fill="#7b8698"/>'),
    player: icon('<circle cx="4" cy="4.4" r="2.7" fill="#f0c04b"/><path d="M4 2.1c.5-.6 1.3-.6 1.7-.4-.2.7-1 1-1.7.8z" fill="#6ec96a"/><rect x="3.6" y="1" width=".8" height="1.3" fill="#7c5230"/>'),
    world: icon('<rect x="1" y="1.6" width="6" height="4.8" rx=".5" fill="#d8c89c"/><path d="M3 1.8v4.4M5 1.8v4.4" stroke="#b6a676" stroke-width=".5"/><path d="M1.4 2.6h1.2v1.6H1.4z" fill="#6fae63"/>'),
    render: icon('<ellipse cx="4" cy="4" rx="2.9" ry="2.2" fill="#5fe0c0"/><ellipse cx="4" cy="4" rx="1.05" ry="1.8" fill="#17263a"/><circle cx="3.1" cy="3.1" r=".42" fill="#d8fff6"/>'),
    network: icon('<rect x="1.4" y="2" width="5.2" height="4" rx=".6" fill="#9aa6b8"/><rect x="2.4" y="3" width="1" height="1" fill="#ff5050"/><rect x="4.4" y="3" width="1" height="1" fill="#ff5050"/><rect x="2.4" y="5" width="1" height=".5" fill="#5b6678"/>'),
    minigames: icon('<path d="M2.1 2.8h3.8l1 1.1-1 2.3H2.1l-1-2.3z" fill="#f3c341"/><path d="M2.1 2.8h3.8l.6.7H1.5z" fill="#ffe37a"/>'),
    other: icon('<circle cx="4" cy="4.2" r="2.9" fill="#dfe7f2"/><circle cx="4" cy="4.2" r="2.25" fill="#c2cddd"/><path d="M4 2.4v1.9l1.3.8" stroke="#33405a" stroke-width=".65" fill="none" stroke-linecap="round"/><rect x="3.5" y=".9" width="1" height=".8" fill="#8a6a3a"/>'),
    client: icon('<circle cx="4" cy="4" r="2.9" fill="#cbd5e3"/><circle cx="4" cy="4" r="2" fill="#22304a"/><path d="M4 1.9 4.7 4 4 6.1 3.3 4z" fill="#ff5050"/>'),
    scripts: icon('<path d="M4 1v2M4 5v2M1 4h2M5 4h2" stroke="#ff3b3b" stroke-width="1.1" stroke-linecap="round"/><circle cx="4" cy="4" r="1.1" fill="#ff2020"/>'),
    profiles: icon('<rect x="1.4" y="1.4" width="5.2" height="5.2" rx=".6" fill="#b98a4e"/><rect x="2.4" y="2.4" width="3.2" height="3.2" fill="#f2ead8"/><path d="M4 2.4v3.2" stroke="#cabfa4" stroke-width=".5"/>'),
  };

  var CHEVRON = '<svg viewBox="0 0 8 8" aria-hidden="true"><path d="M3 1.6 5.4 4 3 6.4" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';

  /* ------------------------------------------------------------------------
     Helpers
     ------------------------------------------------------------------------ */

  function clamp(v, min, max) {
    return v < min ? min : v > max ? max : v;
  }

  function round(v, p) {
    var m = Math.pow(10, p == null ? 6 : p);
    return Math.round(v * m) / m;
  }

  function easeInOutCubic(t) {
    if (t <= 0) return 0;
    if (t >= 1) return 1;
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  }

  function escapeHtml(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  var MC_COLORS = {
    0: "#000000", 1: "#0000aa", 2: "#00aa00", 3: "#00aaaa",
    4: "#aa0000", 5: "#aa00aa", 6: "#ffaa00", 7: "#aaaaaa",
    8: "#555555", 9: "#5555ff", a: "#55ff55", b: "#55ffff",
    c: "#ff5555", d: "#ff55ff", e: "#ffff55", f: "#ffffff",
  };

  /* Renders Minecraft colour codes as spans; formatting codes are dropped. */
  function colorize(raw) {
    var parts = String(raw).split(/(\u00a7[0-9a-fk-or])/i);
    var color = null;
    var html = "";
    for (var i = 0; i < parts.length; i++) {
      var part = parts[i];
      if (!part) continue;
      if (part.charAt(0) === "\u00a7") {
        var code = part.charAt(1).toLowerCase();
        if (MC_COLORS[code]) color = MC_COLORS[code];
        continue;
      }
      html += color ? '<span style="color:' + color + '">' + escapeHtml(part) + "</span>" : escapeHtml(part);
    }
    return html;
  }

  function formatNumber(value) {
    if (!isFinite(value)) return "0";
    if (Math.abs(value - Math.round(value)) < 1e-9) return String(Math.round(value));
    return String(Number(value.toFixed(6)));
  }

  function labelFor(setting, value) {
    if (!setting.labels) return null;
    var keys = Object.keys(setting.labels);
    for (var i = 0; i < keys.length; i++) {
      if (Number(keys[i]) === value) return setting.labels[keys[i]];
    }
    return null;
  }

  function snapSetting(setting, value) {
    var min = typeof setting.min === "number" ? setting.min : 0;
    var max = typeof setting.max === "number" ? setting.max : 1;
    value = clamp(Number(value) || 0, min, max);
    if (setting.options) {
      return clamp(Math.round(value), min, Math.max(min, setting.options.length - 1));
    }
    var step = Number(setting.step) > 0 ? Number(setting.step) : 0.01;
    return round(min + Math.round((value - min) / step) * step, 6);
  }

  function settingDisplay(setting, value) {
    if (setting.options) {
      var index = clamp(Math.round(value), 0, setting.options.length - 1);
      var label = labelFor(setting, value);
      if (label == null) label = labelFor(setting, index);
      return label != null ? label : "\u00a7e" + setting.options[index];
    }
    var named = labelFor(setting, value);
    if (named != null) return named;
    return "\u00a7b" + (setting.prefix || "") + formatNumber(value) + (setting.suffix || "");
  }

  function settingHeight(setting) {
    return setting.t === "slider" || setting.t === "mode" ? 17 : 12;
  }

  /* ------------------------------------------------------------------------
     Key names (LWJGL keycodes, matching what profiles store)
     ------------------------------------------------------------------------ */

  var KEY_NAMES = {
    0: "NONE", 1: "ESCAPE", 12: "MINUS", 13: "EQUALS", 14: "BACK", 15: "TAB",
    28: "RETURN", 29: "LCONTROL", 39: "SEMICOLON", 40: "APOSTROPHE", 41: "GRAVE",
    42: "LSHIFT", 43: "BACKSLASH", 54: "RSHIFT", 55: "MULTIPLY", 56: "LMENU",
    57: "SPACE", 58: "CAPITAL", 69: "NUMLOCK", 70: "SCROLL", 74: "SUBTRACT",
    78: "ADD", 83: "DECIMAL", 87: "F11", 88: "F12", 156: "NUMPADENTER",
    157: "RCONTROL", 181: "DIVIDE", 184: "RMENU", 197: "PAUSE", 199: "HOME",
    200: "UP", 201: "PRIOR", 203: "LEFT", 205: "RIGHT", 207: "END", 208: "DOWN",
    210: "INSERT", 211: "DELETE", 219: "LMETA", 220: "RMETA", 221: "APPS",
  };

  (function () {
    var letters = {
      30: "A", 48: "B", 46: "C", 32: "D", 18: "E", 33: "F", 34: "G", 35: "H",
      23: "I", 36: "J", 37: "K", 38: "L", 50: "M", 49: "N", 24: "O", 25: "P",
      16: "Q", 19: "R", 31: "S", 20: "T", 22: "U", 47: "V", 17: "W", 45: "X",
      21: "Y", 44: "Z",
    };
    Object.keys(letters).forEach(function (code) { KEY_NAMES[code] = letters[code]; });
    for (var d = 0; d <= 9; d++) KEY_NAMES[2 + d] = String((d + 1) % 10);
    for (var f = 1; f <= 10; f++) KEY_NAMES[58 + f] = "F" + f;
    var numpad = [82, 79, 80, 81, 75, 76, 77, 71, 72, 73];
    for (var n = 0; n <= 9; n++) KEY_NAMES[numpad[n]] = "NUMPAD" + n;
  })();

  var BROWSER_KEYS = {
    8: 14, 9: 15, 13: 28, 16: 42, 17: 29, 18: 56, 19: 197, 20: 58, 27: 1,
    32: 57, 33: 201, 34: 209, 35: 207, 36: 199, 37: 203, 38: 200, 39: 205,
    40: 208, 45: 210, 46: 211, 91: 219, 92: 220, 93: 221, 96: 82, 97: 79,
    98: 80, 99: 81, 100: 75, 101: 76, 102: 77, 103: 71, 104: 72, 105: 73,
    106: 55, 107: 78, 109: 74, 110: 83, 111: 181, 122: 87, 123: 88,
    186: 39, 187: 13, 188: 51, 189: 12, 190: 52, 191: 53, 192: 41,
    219: 26, 220: 43, 221: 27, 222: 40,
  };

  (function () {
    var letterCodes = {
      65: 30, 66: 48, 67: 46, 68: 32, 69: 18, 70: 33, 71: 34, 72: 35,
      73: 23, 74: 36, 75: 37, 76: 38, 77: 50, 78: 49, 79: 24, 80: 25,
      81: 16, 82: 19, 83: 31, 84: 20, 85: 22, 86: 47, 87: 17, 88: 45,
      89: 21, 90: 44,
    };
    Object.keys(letterCodes).forEach(function (code) { BROWSER_KEYS[code] = letterCodes[code]; });
    for (var d = 0; d <= 9; d++) BROWSER_KEYS[48 + d] = d === 0 ? 11 : d + 1;
  })();

  function mapBrowserKey(code) {
    if (BROWSER_KEYS[code] != null) return BROWSER_KEYS[code];
    return code || 0;
  }

  function keyName(code) {
    if (code < 0) return "MB" + (code + 100);
    return KEY_NAMES[code] || "KEY" + code;
  }

  /* ------------------------------------------------------------------------
     Module state
     ------------------------------------------------------------------------ */

  var state = new Map();

  function keyOf(mod) {
    return mod.category + "/" + mod.name;
  }

  DATA.forEach(function (mod) {
    var values = {};
    (mod.settings || []).forEach(function (setting) {
      if (setting.t === "desc") return;
      if (setting.t === "toggle") values[setting.name] = !!setting.value;
      else values[setting.name] = typeof setting.value === "number" ? setting.value : 0;
    });
    state.set(keyOf(mod), { enabled: false, hidden: false, key: 0, values: values });
  });

  var byKey = new Map();
  DATA.forEach(function (mod) { byKey.set(keyOf(mod), mod); });

  function restoreState() {
    var raw;
    try {
      raw = window.localStorage.getItem(STORE);
    } catch (err) {
      return;
    }
    if (!raw) return;
    var saved;
    try {
      saved = JSON.parse(raw);
    } catch (err) {
      return;
    }
    if (!saved || saved.v !== 2 || !saved.m) return;
    Object.keys(saved.m).forEach(function (name) {
      var mod = byKey.get(name);
      var entry = saved.m[name];
      if (!mod || !entry) return;
      var st = state.get(name);
      if (typeof entry.enabled === "boolean") st.enabled = entry.enabled;
      if (typeof entry.hidden === "boolean") st.hidden = entry.hidden;
      if (typeof entry.key === "number") st.key = entry.key;
      if (!entry.values) return;
      mod.settings.forEach(function (setting) {
        if (setting.t === "desc") return;
        var value = entry.values[setting.name];
        if (value == null) return;
        if (setting.t === "toggle") st.values[setting.name] = value === true;
        else if (typeof value === "number" && isFinite(value)) st.values[setting.name] = snapSetting(setting, value);
      });
    });
  }

  var saveTimer = 0;

  function saveSoon() {
    window.clearTimeout(saveTimer);
    saveTimer = window.setTimeout(function () {
      var out = {};
      state.forEach(function (st, name) { out[name] = st; });
      try {
        window.localStorage.setItem(STORE, JSON.stringify({ v: 2, m: out }));
      } catch (err) { /* private mode */ }
    }, 300);
  }

  /* ------------------------------------------------------------------------
     Build
     ------------------------------------------------------------------------ */

  var categories = [];
  var modules = [];
  var byCategory = new Map();
  var liteMode = false;
  var bindingModule = null;

  CATEGORY_ORDER.forEach(function (name) { byCategory.set(name, []); });
  DATA.forEach(function (mod) {
    if (!byCategory.has(mod.category)) byCategory.set(mod.category, []);
    byCategory.get(mod.category).push(mod);
  });

  function buildModule(mod) {
    var st = state.get(keyOf(mod));
    var el = document.createElement("div");
    el.className = "cg-mod";
    el.dataset.module = mod.name;

    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "cg-mod-btn";
    btn.textContent = mod.name;
    btn.setAttribute("aria-pressed", "false");
    btn.title = mod.name + " — click to toggle, right-click for settings";
    el.appendChild(btn);

    var caret = document.createElement("button");
    caret.type = "button";
    caret.className = "cg-caret";
    caret.setAttribute("aria-label", "Settings for " + mod.name);
    caret.setAttribute("aria-expanded", "false");
    caret.innerHTML = CHEVRON;
    el.appendChild(caret);

    var settingsEl = document.createElement("div");
    settingsEl.className = "cg-settings";
    settingsEl.style.height = "0px";
    settingsEl.inert = true;
    el.appendChild(settingsEl);

    var m = {
      data: mod,
      st: st,
      el: el,
      btn: btn,
      caret: caret,
      settingsEl: settingsEl,
      settings: [],
      bindEl: null,
      settingsHeight: 0,
      expanded: false,
      progress: 0,
      from: 0,
      startedAt: 0,
      animating: false,
      lastHeight: -1,
      lastSettingHeight: -1,
    };

    (mod.settings || []).forEach(function (setting) {
      var entry = buildSetting(m, setting);
      if (!entry) return;
      settingsEl.appendChild(entry.el);
      m.settings.push(entry);
      m.settingsHeight += settingHeight(setting);
    });

    m.bindEl = buildBind(m);
    settingsEl.appendChild(m.bindEl);
    m.settingsHeight += 12;

    btn.addEventListener("click", function () { toggleModule(m); });
    btn.addEventListener("contextmenu", function (event) {
      event.preventDefault();
      setExpanded(m, !m.expanded);
    });
    caret.addEventListener("click", function (event) {
      event.stopPropagation();
      setExpanded(m, !m.expanded);
    });

    modules.push(m);
    return m;
  }

  function buildSetting(m, setting) {
    var st = m.st;

    if (setting.t === "desc") {
      var desc = document.createElement("div");
      desc.className = "cg-set cg-set-desc";
      desc.textContent = setting.name;
      desc.title = setting.name;
      return { el: desc, update: function () {} };
    }

    if (setting.t === "toggle") {
      var toggle = document.createElement("button");
      toggle.type = "button";
      toggle.className = "cg-set cg-set-toggle";
      toggle.setAttribute("role", "switch");
      toggle.title = setting.name;

      var updateToggle = function () {
        var on = !!st.values[setting.name];
        toggle.textContent = (on ? "[+]" : "[-]") + "\u00a0\u00a0" + setting.name;
        toggle.setAttribute("aria-checked", String(on));
        toggle.classList.toggle("is-on", on);
      };

      toggle.addEventListener("click", function () {
        st.values[setting.name] = !st.values[setting.name];
        updateToggle();
        saveSoon();
        syncGui();
        wake();
      });

      updateToggle();
      return { el: toggle, update: updateToggle };
    }

    if (setting.t === "button") {
      var method = document.createElement("button");
      method.type = "button";
      method.className = "cg-set cg-set-toggle is-method";
      method.textContent = "[=]" + "\u00a0\u00a0" + setting.name;
      method.title = setting.name + " — in-game action";
      method.addEventListener("click", function () {
        method.classList.add("is-flash");
        window.setTimeout(function () { method.classList.remove("is-flash"); }, 260);
        if (setting.name === "Reset positions") resetLayout();
        else if (setting.name === "Save category positions") toast("Layout is kept for this tab");
        else toast("In-game action · not available in the preview");
      });
      return { el: method, update: function () {} };
    }

    var row = document.createElement("div");
    row.className = "cg-set cg-set-row";
    row.tabIndex = 0;
    row.setAttribute("role", "slider");
    row.setAttribute("aria-label", setting.name);
    row.title = setting.name;

    var cap = document.createElement("span");
    cap.className = "cg-cap";
    var track = document.createElement("span");
    track.className = "cg-track";
    var fill = document.createElement("span");
    fill.className = "cg-fill";
    track.appendChild(fill);
    row.appendChild(cap);
    row.appendChild(track);

    var isMode = setting.t === "mode";
    var min = isMode ? 0 : Number(setting.min) || 0;
    var max = isMode ? Math.max(0, (setting.options || []).length - 1) : Number(setting.max) || 0;

    row.setAttribute("aria-valuemin", String(min));
    row.setAttribute("aria-valuemax", String(max));

    var updateSlider = function () {
      var value = Number(st.values[setting.name]) || 0;
      var span = max - min;
      var fraction = span > 0 ? clamp((value - min) / span, 0, 1) : 0;
      fill.style.width = (fraction * 100).toFixed(2) + "%";
      cap.innerHTML = colorize(setting.name + ": " + settingDisplay(setting, value));
      row.setAttribute("aria-valuenow", String(value));
      row.setAttribute("aria-valuetext", settingDisplay(setting, value).replace(/\u00a7[0-9a-fk-or]/gi, ""));
    };

    var setFromPointer = function (event) {
      var rect = row.getBoundingClientRect();
      var x = (event.clientX - rect.left) / scale;
      var usable = COL_W - 8;
      var raw = min + clamp((x - 4) / usable, 0, 1) * (max - min);
      st.values[setting.name] = snapSetting(setting, raw);
      updateSlider();
      saveSoon();
      syncGui();
      wake();
    };

    var dragging = false;
    row.addEventListener("pointerdown", function (event) {
      if (event.button !== 0) return;
      dragging = true;
      try { row.setPointerCapture(event.pointerId); } catch (err) { /* ignore */ }
      setFromPointer(event);
      event.preventDefault();
    });
    row.addEventListener("pointermove", function (event) {
      if (dragging) setFromPointer(event);
    });
    row.addEventListener("pointerup", function () { dragging = false; });
    row.addEventListener("pointercancel", function () { dragging = false; });

    row.addEventListener("keydown", function (event) {
      var value = Number(st.values[setting.name]) || 0;
      var step = isMode ? 1 : Number(setting.step) > 0 ? Number(setting.step) : 0.01;
      var next = null;
      switch (event.key) {
        case "ArrowRight": case "ArrowUp": next = value + step; break;
        case "ArrowLeft": case "ArrowDown": next = value - step; break;
        case "PageUp": next = value + step * 10; break;
        case "PageDown": next = value - step * 10; break;
        case "Home": next = min; break;
        case "End": next = max; break;
        default: return;
      }
      event.preventDefault();
      st.values[setting.name] = snapSetting(setting, next);
      updateSlider();
      saveSoon();
      syncGui();
      wake();
    });

    updateSlider();
    return { el: row, update: updateSlider };
  }

  function buildBind(m) {
    var button = document.createElement("button");
    button.type = "button";
    button.className = "cg-set cg-set-bind";
    button.title = "Click to bind, right-click to hide from the module list";

    button.addEventListener("click", function (event) {
      event.stopPropagation();
      startBinding(m);
    });
    button.addEventListener("contextmenu", function (event) {
      event.preventDefault();
      event.stopPropagation();
      m.st.hidden = !m.st.hidden;
      updateBind(m);
      saveSoon();
    });

    return button;
  }

  function updateBind(m) {
    if (!m.bindEl) return;
    if (bindingModule === m) {
      m.bindEl.classList.add("is-binding");
      m.bindEl.classList.remove("is-hidden");
      m.bindEl.textContent = "Press a key...";
      return;
    }
    m.bindEl.classList.remove("is-binding");
    m.bindEl.classList.toggle("is-hidden", !!m.st.hidden);
    m.bindEl.innerHTML = "Current bind: '<span style=\"color:var(--cg-yellow)\">" + escapeHtml(keyName(m.st.key)) + "</span>'";
  }

  function startBinding(m) {
    bindingModule = m;
    modules.forEach(function (mod) { updateBind(mod); });
  }

  function toggleModule(m) {
    m.st.enabled = !m.st.enabled;
    refreshModule(m);
    saveSoon();
  }

  function setExpanded(m, open) {
    if (m.expanded === open) return;
    m.expanded = open;
    m.from = m.progress;
    m.startedAt = performance.now();
    m.animating = true;
    m.el.classList.toggle("is-open", open);
    m.caret.setAttribute("aria-expanded", String(open));
    m.settingsEl.inert = !open;
    wake();
  }

  function refreshModule(m) {
    m.el.classList.toggle("is-on", !!m.st.enabled);
    m.el.classList.toggle("is-error", m.data.name === "IRC");
    m.btn.setAttribute("aria-pressed", String(!!m.st.enabled));
    m.settings.forEach(function (entry) { entry.update(); });
    updateBind(m);
  }

  function buildCategory(name) {
    var mods = byCategory.get(name) || [];
    if (!mods.length) return null;

    var el = document.createElement("section");
    el.className = "cg-col is-closed";
    el.dataset.category = name;
    el.setAttribute("aria-label", name + " category");

    var head = document.createElement("div");
    head.className = "cg-head";
    head.tabIndex = 0;
    head.setAttribute("role", "button");
    head.setAttribute("aria-expanded", "false");
    head.setAttribute("aria-label", "Open " + name);
    head.innerHTML = '<span class="cg-icon">' + (ICONS[name] || ICONS.other) + '</span><span class="cg-name">' + escapeHtml(name) + "</span>";

    var scroll = document.createElement("div");
    scroll.className = "cg-scroll";
    scroll.style.height = "0px";
    var content = document.createElement("div");
    content.className = "cg-content";
    content.inert = true;
    scroll.appendChild(content);

    el.appendChild(head);
    el.appendChild(scroll);

    var category = {
      name: name,
      el: el,
      head: head,
      nameEl: head.querySelector(".cg-name"),
      scroll: scroll,
      content: content,
      modules: [],
      opened: false,
      progress: 0,
      from: 0,
      startedAt: 0,
      animating: false,
      x: PAD,
      y: PAD,
      targetY: PAD,
      col: 0,
      height: TITLE_H + HEAD_GAP,
      dragging: false,
      dragDX: 0,
      dragDY: 0,
      pointerStart: null,
      moved: false,
      shift: 0,
      lastScrollHeight: -1,
      lastColHeight: -1,
      lastNameShift: null,
    };

    mods.forEach(function (mod) {
      var built = buildModule(mod);
      category.modules.push(built);
      content.appendChild(built.el);
      refreshModule(built);
    });

    head.addEventListener("pointerdown", function (event) {
      if (event.button !== 0) return;
      category.pointerStart = { x: event.clientX, y: event.clientY };
      category.moved = false;
      try { head.setPointerCapture(event.pointerId); } catch (err) { /* ignore */ }
    });

    head.addEventListener("pointermove", function (event) {
      if (!category.pointerStart) return;
      var dx = event.clientX - category.pointerStart.x;
      var dy = event.clientY - category.pointerStart.y;
      if (!category.dragging && Math.abs(dx) + Math.abs(dy) < 5) return;
      if (!category.dragging) {
        var p = toCanvas(event);
        category.dragging = true;
        category.moved = true;
        category.dragDX = p.x - category.x;
        category.dragDY = p.y - category.y;
        category.el.classList.add("is-dragging");
      }
      var point = toCanvas(event);
      category.x = point.x - category.dragDX;
      category.y = point.y - category.dragDY;
      category.targetY = category.y;
      var cols = columnCount();
      category.col = clamp(Math.floor((category.x + COL_W / 2 - PAD) / (COL_W + COL_GAP)), 0, cols - 1);
      wake();
    });

    head.addEventListener("pointerup", function (event) {
      if (!category.pointerStart) return;
      try { head.releasePointerCapture(event.pointerId); } catch (err) { /* ignore */ }
      category.pointerStart = null;
      if (category.dragging) {
        category.dragging = false;
        category.el.classList.remove("is-dragging");
        fit();
        wake();
      } else {
        setCategoryOpen(category, !category.opened);
      }
    });

    head.addEventListener("pointercancel", function () {
      category.pointerStart = null;
      category.dragging = false;
      category.el.classList.remove("is-dragging");
    });

    head.addEventListener("lostpointercapture", function () {
      if (!category.dragging) return;
      category.dragging = false;
      category.pointerStart = null;
      category.el.classList.remove("is-dragging");
      fit();
      wake();
    });

    head.addEventListener("contextmenu", function (event) {
      event.preventDefault();
      setCategoryOpen(category, !category.opened);
    });

    head.addEventListener("keydown", function (event) {
      if (event.key !== "Enter" && event.key !== " ") return;
      event.preventDefault();
      setCategoryOpen(category, !category.opened);
    });

    return category;
  }

  function setCategoryOpen(category, open) {
    if (category.opened === open) return;
    category.opened = open;
    category.from = category.progress;
    category.startedAt = performance.now();
    category.animating = true;
    category.el.classList.toggle("is-closed", !open);
    category.content.inert = !open;
    category.head.setAttribute("aria-expanded", String(open));
    category.head.setAttribute("aria-label", (open ? "Close " : "Open ") + category.name);
    fit();
    wake();
  }

  /* ------------------------------------------------------------------------
     Layout
     ------------------------------------------------------------------------ */

  var scale = 1.5;
  var baseHeight = 660;
  var capLogical = 480;
  var canvasW = 800;
  var canvasH = 440;
  var nameTimer = 0;

  function columnCount() {
    return Math.max(1, Math.floor((canvasW - PAD * 2) / (COL_W + COL_GAP)));
  }

  function columnX(col) {
    return PAD + col * (COL_W + COL_GAP);
  }

  function moduleVisible(m) {
    return !liteMode || !!m.data.lite;
  }

  function moduleCurrentHeight(m) {
    return MODULE_H + m.progress * m.settingsHeight;
  }

  function moduleTargetHeight(m) {
    return MODULE_H + (m.expanded ? m.settingsHeight : 0);
  }

  function contentCurrent(category) {
    var height = CONTENT_PAD;
    category.modules.forEach(function (m) {
      if (moduleVisible(m)) height += moduleCurrentHeight(m);
    });
    return height;
  }

  function contentTarget(category) {
    var height = CONTENT_PAD;
    category.modules.forEach(function (m) {
      if (moduleVisible(m)) height += moduleTargetHeight(m);
    });
    return height;
  }

  function syncCanvas() {
    var width = stage.clientWidth;
    var height = stage.clientHeight;
    if (!width || !height) return;
    canvasW = width / scale;
    canvasH = height / scale;
    canvas.style.width = canvasW + "px";
    canvas.style.height = canvasH + "px";
    canvas.style.transform = "scale(" + scale + ")";
    capLogical = Math.max(140, CAP_RATIO * (baseHeight / scale));
  }

  function measureNames() {
    categories.forEach(function (category) {
      category.shift = COL_W / 2 - category.nameEl.offsetWidth / 2 - 13.5;
      category.lastNameShift = null;
    });
  }

  var stageHeight = 0;

  function fit() {
    var bottom = 0;
    categories.forEach(function (category) {
      var content = Math.min(contentTarget(category), capLogical);
      var height = TITLE_H + HEAD_GAP + (category.opened ? content : 0);
      var y = category.dragging ? category.y : category.targetY;
      bottom = Math.max(bottom, y + height);
    });
    var needed = Math.max(baseHeight, Math.ceil((bottom + PAD) * scale));
    if (needed !== stageHeight) {
      stageHeight = needed;
      stage.style.height = needed + "px";
      syncCanvas();
    }
  }

  function resetStageSize() {
    stageHeight = baseHeight;
    stage.style.height = baseHeight + "px";
    syncCanvas();
    var cols = columnCount();
    categories.forEach(function (category) {
      if (category.col > cols - 1) category.col = cols - 1;
    });
    fit();
  }

  function pack(dt) {
    var cols = columnCount();
    var columns = [];
    for (var i = 0; i < cols; i++) columns.push([]);

    categories.forEach(function (category) {
      var col = clamp(category.col, 0, cols - 1);
      columns[col].push(category);
    });

    columns.forEach(function (list) {
      list.sort(function (a, b) {
        return (a.targetY + a.height / 2) - (b.targetY + b.height / 2);
      });
      var y = PAD;
      list.forEach(function (category) {
        if (category.dragging) {
          category.targetY = category.y;
          y = Math.max(y, category.y) + category.height + COL_GAP;
        } else {
          category.targetY = y;
          y += category.height + COL_GAP;
        }
      });
    });

    var alpha = 1 - Math.exp(-dt / 70);
    var moving = false;

    categories.forEach(function (category) {
      if (!category.dragging) {
        var targetX = columnX(category.col);
        category.y += (category.targetY - category.y) * alpha;
        category.x += (targetX - category.x) * alpha;
        if (Math.abs(category.targetY - category.y) < 0.05) category.y = category.targetY;
        if (Math.abs(targetX - category.x) < 0.05) category.x = targetX;
        if (category.y !== category.targetY) moving = true;
        if (category.x !== targetX) moving = true;
      }
      category.el.style.transform = "translate3d(" + round(category.x, 2) + "px," + round(category.y, 2) + "px,0)";
      if (category.shift) {
        var shift = round(category.shift * category.progress, 2);
        if (shift !== category.lastNameShift) {
          category.lastNameShift = shift;
          category.nameEl.style.transform = "translateX(" + shift + "px)";
        }
      }
    });

    return moving;
  }

  /* ------------------------------------------------------------------------
     Animation loop
     ------------------------------------------------------------------------ */

  var raf = 0;
  var fallback = 0;
  var lastFrame = 0;

  /*
   * Browsers suspend requestAnimationFrame in background or occluded tabs.
   * Keep a timer fallback so the GUI still reaches its final layout instead of
   * staying collapsed until the tab is focused.
   */
  function schedule() {
    if (raf || fallback) return;
    var ran = false;
    raf = window.requestAnimationFrame(function (now) {
      ran = true;
      raf = 0;
      if (fallback) {
        window.clearTimeout(fallback);
        fallback = 0;
      }
      tick(now);
    });
    fallback = window.setTimeout(function () {
      fallback = 0;
      if (ran) return;
      if (raf) {
        window.cancelAnimationFrame(raf);
        raf = 0;
      }
      tick(performance.now());
    }, 60);
  }

  function wake() {
    lastFrame = 0;
    schedule();
  }

  function tick(now) {
    raf = 0;
    if (!lastFrame) lastFrame = now;
    var dt = clamp(now - lastFrame, 1, 64);
    lastFrame = now;

    var moving = categoryModulesTick(now);

    categories.forEach(function (category) {
      var goal = category.opened ? 1 : 0;
      if (category.animating) {
        var t = (now - category.startedAt) / OPEN_MS;
        if (t >= 1) {
          category.progress = goal;
          category.animating = false;
        } else {
          category.progress = category.from + (goal - category.from) * easeInOutCubic(t);
          moving = true;
        }
      } else {
        category.progress = goal;
      }

      var full = contentCurrent(category);
      var view = Math.min(full, capLogical);
      category.height = TITLE_H + HEAD_GAP + category.progress * view;

      var wantedScroll = round(category.progress * view, 2);
      if (wantedScroll !== category.lastScrollHeight) {
        category.lastScrollHeight = wantedScroll;
        category.scroll.style.height = wantedScroll + "px";
      }
      var wantedCol = round(category.height, 2);
      if (wantedCol !== category.lastColHeight) {
        category.lastColHeight = wantedCol;
        category.el.style.height = wantedCol + "px";
      }
    });

    if (pack(dt)) moving = true;
    fit();

    if (moving) {
      schedule();
    } else {
      lastFrame = 0;
    }
  }

  function categoryModulesTick(now) {
    var moving = false;
    modules.forEach(function (m) {
      var goal = m.expanded ? 1 : 0;
      if (m.animating) {
        var t = (now - m.startedAt) / EXPAND_MS;
        if (t >= 1) {
          m.progress = goal;
          m.animating = false;
        } else {
          m.progress = m.from + (goal - m.from) * easeInOutCubic(t);
          moving = true;
        }
      } else {
        m.progress = goal;
      }
      var height = round(m.progress * m.settingsHeight, 2);
      if (height !== m.lastSettingHeight) {
        m.lastSettingHeight = height;
        m.settingsEl.style.height = height + "px";
      }
      var total = round(MODULE_H + height, 2);
      if (total !== m.lastHeight) {
        m.lastHeight = total;
        m.el.style.height = total + "px";
      }
    });
    return moving;
  }

  /* ------------------------------------------------------------------------
     GUI module side effects (blur, fill, outlines, lite mode)
     ------------------------------------------------------------------------ */

  function syncGui() {
    var gui = byKey.get("client/Gui");
    if (!gui) return;
    var values = state.get(keyOf(gui)).values;

    var blur = Number(values["Background blur"]);
    if (isFinite(blur)) {
      stage.style.setProperty("--cg-blur", ((blur / 100) * 50).toFixed(1) + "px");
    }

    var dark = values["Dark background"] !== false;
    document.body.style.setProperty("--cg-fill", dark ? "0.43" : "0.51");

    var rainbow = values["Rainbow outlines"] !== false;
    document.body.classList.toggle("cg-no-rainbow", !rainbow);

    var hideWatermark = !!values["Hide watermark"];
    var mark = document.querySelector(".cg-watermark");
    if (mark) mark.style.display = hideWatermark ? "none" : "";

    var lite = !!values["Lite mode"];
    if (lite !== liteMode) {
      liteMode = lite;
      modules.forEach(function (m) {
        m.el.style.display = moduleVisible(m) ? "" : "none";
      });
      fit();
      wake();
    }
  }

  /* ------------------------------------------------------------------------
     Online config
     ------------------------------------------------------------------------ */

  var REPO_RAW = "https://raw.githubusercontent.com/SkidderiumX/Ryause-Official-Profiles/main/";
  var REPO_CDN = "https://cdn.jsdelivr.net/gh/SkidderiumX/Ryause-Official-Profiles@main/";

  function decodeProfile(buffer) {
    try {
      return new TextDecoder("utf-8", { fatal: true }).decode(buffer);
    } catch (err) {
      // The client writes profiles with raw section signs (0xA7), so fall back
      // to the Windows-1252 charset Java uses on Windows.
      return new TextDecoder("windows-1252").decode(buffer);
    }
  }

  async function requestJSON(path) {
    var bases = [REPO_RAW, REPO_CDN];
    var lastError = null;
    for (var i = 0; i < bases.length; i++) {
      var base = bases[i];
      var url = base + path + (base === REPO_RAW ? "?t=" + Date.now() : "");
      try {
        var response = await fetch(url, { cache: "no-store", mode: "cors" });
        if (!response.ok) throw new Error("HTTP " + response.status);
        var buffer = await response.arrayBuffer();
        var text = decodeProfile(buffer);
        return { json: JSON.parse(text), text: text, bytes: buffer };
      } catch (err) {
        lastError = err;
      }
    }
    throw lastError || new Error("Request failed");
  }

  function shortHash(hash) {
    return hash ? String(hash).slice(0, 7) : "";
  }

  async function verifyHash(buffer, expected) {
    if (!expected || !window.crypto || !window.crypto.subtle) return null;
    try {
      var digest = await window.crypto.subtle.digest("SHA-1", buffer);
      var bytes = Array.from(new Uint8Array(digest));
      var hex = bytes.map(function (b) { return b.toString(16).padStart(2, "0"); }).join("");
      return hex === expected;
    } catch (err) {
      return null;
    }
  }

  function applyProfile(config, meta) {
    var enabled = 0;
    var entries = Array.isArray(config.modules) ? config.modules : [];

    entries.forEach(function (entry) {
      if (!entry || !entry.name) return;
      var m = null;
      for (var i = 0; i < modules.length; i++) {
        if (modules[i].data.name === entry.name) { m = modules[i]; break; }
      }
      if (!m) return;

      if (typeof entry.enabled === "boolean") m.st.enabled = entry.enabled;
      if (typeof entry.hidden === "boolean") m.st.hidden = entry.hidden;
      if (typeof entry.keybind === "number") m.st.key = entry.keybind;

      m.data.settings.forEach(function (setting) {
        if (setting.t === "desc") return;
        if (!Object.prototype.hasOwnProperty.call(entry, setting.name)) return;
        var value = entry[setting.name];
        if (setting.t === "toggle") {
          m.st.values[setting.name] = value === true;
        } else if (typeof value === "number" && isFinite(value)) {
          m.st.values[setting.name] = snapSetting(setting, value);
        }
      });

      if (m.st.enabled) enabled++;

      var category = categories.find(function (c) {
        return c.modules.indexOf(m) !== -1;
      });
      if (category && m.st.enabled) setCategoryOpen(category, true);
    });

    bindingModule = null;
    modules.forEach(refreshModule);
    syncGui();
    saveSoon();
    wake();

    var chip = document.getElementById("cg-profile-chip");
    if (chip && meta && meta.title) {
      chip.textContent = meta.title;
      chip.hidden = false;
    }

    toast("Loaded " + ((meta && meta.title) || "profile") + " · " + enabled + (enabled === 1 ? " module" : " modules") + " enabled");
  }

  var indexCache = null;

  function openConfigDialog() {
    var dialog = document.getElementById("cg-config");
    if (!dialog) return;
    if (typeof dialog.showModal === "function") dialog.showModal();
    else dialog.setAttribute("open", "");
    if (!indexCache) loadIndex();
  }

  function closeConfigDialog() {
    var dialog = document.getElementById("cg-config");
    if (!dialog) return;
    if (typeof dialog.close === "function") dialog.close();
    else dialog.removeAttribute("open");
  }

  function profilesLoading() {
    var list = document.getElementById("cg-profiles");
    if (!list) return;
    list.setAttribute("aria-busy", "true");
    list.innerHTML = '<div class="cg-profiles-state"><span class="cg-spinner"></span>Fetching profiles…</div>';
  }

  function profilesError(message) {
    var list = document.getElementById("cg-profiles");
    if (!list) return;
    list.removeAttribute("aria-busy");
    list.innerHTML = '<div class="cg-profiles-state is-error">Could not reach the profile repository.<br><span>' + escapeHtml(message) + "</span></div>";
  }

  async function loadIndex() {
    profilesLoading();
    try {
      var result = await requestJSON("index.json");
      indexCache = result.json;
      renderIndex(indexCache);
    } catch (err) {
      profilesError(err && err.message ? err.message : "Unknown error");
    }
  }

  function renderIndex(index) {
    var list = document.getElementById("cg-profiles");
    if (!list) return;
    list.removeAttribute("aria-busy");

    var profiles = Array.isArray(index && index.profiles) ? index.profiles : [];
    if (!profiles.length) {
      list.innerHTML = '<div class="cg-profiles-state">No profiles are published yet.</div>';
      return;
    }

    list.innerHTML = "";
    profiles.forEach(function (profile) {
      var row = document.createElement("article");
      row.className = "cg-profile";

      var title = String(profile.title || profile.file || "Profile");
      var author = String(profile.author || "").trim();
      var description = String(profile.description || "").trim();
      var hash = String(profile.sha1 || "").trim();

      var copy = document.createElement("div");
      var heading = document.createElement("h3");
      heading.textContent = title;
      copy.appendChild(heading);

      var text = document.createElement("p");
      text.textContent = (author ? "by " + author + " · " : "") + (description || "Official config");
      copy.appendChild(text);

      var meta = document.createElement("div");
      meta.className = "cg-profile-meta";
      var hashLabel = document.createElement("span");
      hashLabel.textContent = hash ? "sha1 " + shortHash(hash) : "no checksum";
      meta.appendChild(hashLabel);
      copy.appendChild(meta);

      var button = document.createElement("button");
      button.type = "button";
      button.className = "btn btn-secondary btn-sm";
      button.textContent = "Apply";
      button.addEventListener("click", function () { applyRemote(profile, row, button, meta, hash); });

      row.appendChild(copy);
      row.appendChild(button);
      list.appendChild(row);
    });
  }

  async function applyRemote(profile, row, button, meta, hash) {
    var file = String(profile.file || "").trim();
    if (!file) return;
    row.classList.add("is-loading");
    button.textContent = "…";
    try {
      var result = await requestJSON("profiles/" + encodeURIComponent(file) + ".json");
      var verified = await verifyHash(result.bytes, hash);

      if (verified === true) {
        var badge = document.createElement("span");
        badge.textContent = "✓ verified";
        meta.appendChild(badge);
      } else if (verified === false) {
        var warn = document.createElement("span");
        warn.textContent = "hash mismatch";
        meta.appendChild(warn);
      }

      applyProfile(result.json, profile);
      row.classList.add("is-active");
      button.textContent = "Applied";
      window.setTimeout(closeConfigDialog, 350);
    } catch (err) {
      row.classList.remove("is-loading");
      button.textContent = "Apply";
      toast("Could not load that profile.");
      if (window.console) console.error(err);
    }
  }

  /* ------------------------------------------------------------------------
     Toolbar actions
     ------------------------------------------------------------------------ */

  var allExpanded = false;

  function setAllExpanded(open) {
    allExpanded = open;
    var button = document.getElementById("cg-expand");
    if (button) {
      button.setAttribute("aria-pressed", String(open));
      button.textContent = open ? "Hide all settings" : "Show all settings";
    }
    categories.forEach(function (category) {
      if (open) setCategoryOpen(category, true);
    });
    modules.forEach(function (m, index) {
      if (!open) {
        setExpanded(m, false);
        return;
      }
      var delay = reduceMotion ? 0 : Math.min(index * 3, 260);
      window.setTimeout(function () { setExpanded(m, true); }, delay);
    });
    fit();
    wake();
  }

  function resetLayout() {
    modules.forEach(function (m) { setExpanded(m, false); });
    categories.forEach(function (category) { setCategoryOpen(category, false); });
    categories.forEach(function (category, index) {
      category.col = index % columnCount();
      category.x = columnX(category.col);
      category.y = PAD;
      category.targetY = PAD;
    });
    if (allExpanded) setAllExpanded(false);
    fit();
    wake();
    toast("Layout reset");
  }

  function applyScale(value) {
    scale = value;
    var buttons = document.querySelectorAll(".cg-seg button");
    Array.prototype.forEach.call(buttons, function (button) {
      button.setAttribute("aria-pressed", String(Number(button.dataset.scale) === value));
    });
    resetStageSize();
    measureNames();
    wake();
  }

  function toast(message) {
    var element = document.getElementById("toast");
    if (!element) return;
    element.textContent = message;
    element.classList.add("show");
    window.clearTimeout(toast.timer);
    toast.timer = window.setTimeout(function () { element.classList.remove("show"); }, 2400);
  }

  /* ------------------------------------------------------------------------
     Input coordinates
     ------------------------------------------------------------------------ */

  function toCanvas(event) {
    var rect = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) / scale,
      y: (event.clientY - rect.top) / scale,
    };
  }

  window.addEventListener("keydown", function (event) {
    if (!bindingModule) return;
    event.preventDefault();
    event.stopPropagation();
    var m = bindingModule;
    bindingModule = null;
    var code = mapBrowserKey(event.keyCode || 0);
    if (code === 1) code = 0;
    m.st.key = code;
    modules.forEach(function (mod) { updateBind(mod); });
    saveSoon();
  }, true);

  /* ------------------------------------------------------------------------
     Boot
     ------------------------------------------------------------------------ */

  function buildAll() {
    CATEGORY_ORDER.forEach(function (name) {
      var category = buildCategory(name);
      if (!category) return;
      categories.push(category);
      columnHost.appendChild(category.el);
      void category.el.offsetWidth;
    });

    var cols = columnCount();
    categories.forEach(function (category, index) {
      category.col = index % cols;
      category.x = columnX(category.col);
      category.y = PAD;
      category.targetY = PAD;
    });

    measureNames();
  }

  function bindToolbar() {
    var load = document.getElementById("cg-load");
    if (load) load.addEventListener("click", openConfigDialog);

    var close = document.getElementById("cg-config-close");
    if (close) close.addEventListener("click", closeConfigDialog);

    var refresh = document.getElementById("cg-config-refresh");
    if (refresh) {
      refresh.addEventListener("click", function () {
        indexCache = null;
        loadIndex();
      });
    }

    var dialog = document.getElementById("cg-config");
    if (dialog) {
      dialog.addEventListener("click", function (event) {
        if (event.target !== dialog) return;
        var rect = dialog.getBoundingClientRect();
        var inside = event.clientX >= rect.left && event.clientX <= rect.right &&
          event.clientY >= rect.top && event.clientY <= rect.bottom;
        if (!inside) closeConfigDialog();
      });
    }

    var expand = document.getElementById("cg-expand");
    if (expand) expand.addEventListener("click", function () { setAllExpanded(!allExpanded); });

    var reset = document.getElementById("cg-reset");
    if (reset) reset.addEventListener("click", resetLayout);

    var segs = document.querySelectorAll(".cg-seg button");
    Array.prototype.forEach.call(segs, function (button) {
      button.addEventListener("click", function () { applyScale(Number(button.dataset.scale)); });
    });
  }

  function viewportBaseHeight() {
    var mobile = window.matchMedia("(max-width: 899px)").matches;
    return mobile
      ? clamp(Math.round(window.innerHeight * 0.36), 320, 520)
      : clamp(Math.round(window.innerHeight * 0.72), 540, 860);
  }

  function sizeForViewport() {
    baseHeight = viewportBaseHeight();
    var mobile = window.matchMedia("(max-width: 899px)").matches;
    var preferred = mobile ? SCALES[0] : SCALES[1];
    scale = preferred;
    var buttons = document.querySelectorAll(".cg-seg button");
    Array.prototype.forEach.call(buttons, function (button) {
      button.setAttribute("aria-pressed", String(Number(button.dataset.scale) === scale));
    });
    resetStageSize();
  }

  var resizeTimer = 0;
  window.addEventListener("resize", function () {
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(function () {
      baseHeight = viewportBaseHeight();
      stageHeight = baseHeight;
      stage.style.height = baseHeight + "px";
      syncCanvas();
      var cols = columnCount();
      categories.forEach(function (category) {
        if (category.col > cols - 1) category.col = cols - 1;
      });
      measureNames();
      fit();
      wake();
    }, 140);
  });

  restoreState();
  sizeForViewport();
  buildAll();
  syncGui();
  syncCanvas();

  var desktop = window.matchMedia("(min-width: 900px)").matches;
  if (desktop) {
    categories.forEach(function (category, index) {
      var delay = reduceMotion ? 0 : 80 + index * 55;
      window.setTimeout(function () { setCategoryOpen(category, true); }, delay);
    });
  }

  bindToolbar();
  wake();
})();
