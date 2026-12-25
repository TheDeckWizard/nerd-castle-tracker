/* Nerd Castle private tracker: persistent selections + Clear selections (DT-55).
   Also DT-53 creation-date sort data hook is in app.js. Private pages only. */
(function () {
  "use strict";
  if (/\/public(\/|$)/.test(location.pathname)) return;
  var KEY = "nc-sel:" + location.pathname.replace(/index\.html$/, "");
  var restoring = false;
  var cleared = false;

  function load() {
    try { return JSON.parse(localStorage.getItem(KEY) || "null"); } catch (e) { return null; }
  }
  function save(obj) {
    try { localStorage.setItem(KEY, JSON.stringify(obj)); } catch (e) {}
  }
  function cssEscape(s) {
    if (window.CSS && CSS.escape) return CSS.escape(s);
    return String(s).replace(/[^a-zA-Z0-9_-]/g, "\\$&");
  }
  function controlKey(el) {
    if (el.id) return "id:" + el.id;
    var p = el.closest("[id]");
    if (!p) return null;
    if (el.type === "checkbox" || el.type === "radio") return "box:" + p.id + ":" + el.value;
    return null;
  }
  function skip(el) {
    if (!el || el.disabled) return true;
    if (el.closest("#deckpanel")) return false;
    if (el.type === "file" || el.type === "hidden" || el.type === "button" || el.type === "submit") return true;
    if (el.id === "nc-clear-sel") return true;
    if (el.closest("#nc-scan")) return true;
    return false;
  }
  function snapshot() {
    var prev = load() || {};
    var controls = prev.controls || {};
    var chips = prev.chips || {};
    document.querySelectorAll("input, select, textarea").forEach(function (el) {
      if (skip(el)) return;
      var k = controlKey(el);
      if (!k) return;
      if (el.type === "checkbox" || el.type === "radio") controls[k] = !!el.checked;
      else controls[k] = el.value;
    });
    document.querySelectorAll("button.on, a.on[data-tab], .chip.on, .chips label.on").forEach(function (el) {
      var box = el.closest("[id]");
      if (!box || box.id === "tabs" || box.id === "subnav") {
        if (el.dataset && (el.dataset.tab || el.dataset.t || el.dataset.v || el.dataset.d || el.dataset.o || el.dataset.bw)) box = el.parentElement;
        else return;
      }
      var pid = box.id || (box.parentElement && box.parentElement.id) || "";
      if (!pid) return;
      var val = el.dataset.tab || el.dataset.t || el.dataset.v || el.dataset.d || el.dataset.o || el.dataset.bw || el.getAttribute("data-v") || "";
      if (!val && el.tagName === "LABEL") {
        var inp = el.querySelector("input");
        val = inp ? inp.value : "";
      }
      if (val) chips[pid] = val;
    });
    var extra = prev.extra || {};
    if (window.NC_PAGE_STATE && typeof window.NC_PAGE_STATE.save === "function") {
      try { extra = window.NC_PAGE_STATE.save() || extra; } catch (e) {}
    }
    save({ controls: controls, chips: chips, extra: extra, hash: location.hash || "" });
  }
  function apply() {
    if (cleared) return;
    var st = load();
    if (!st) return;
    restoring = true;
    try {
      if (window.NC_PAGE_STATE && typeof window.NC_PAGE_STATE.restore === "function" && st.extra) {
        try { window.NC_PAGE_STATE.restore(st.extra); } catch (e) {}
      }
      var controls = st.controls || {};
      Object.keys(controls).forEach(function (k) {
        var el = null;
        if (k.indexOf("id:") === 0) el = document.getElementById(k.slice(3));
        else if (k.indexOf("box:") === 0) {
          var rest = k.slice(4);
          var cut = rest.indexOf(":");
          var pid = rest.slice(0, cut);
          var val = rest.slice(cut + 1);
          var box = document.getElementById(pid);
          if (box) el = box.querySelector('input[value="' + cssEscape(val) + '"]');
        }
        if (!el || skip(el)) return;
        if (el.type === "checkbox" || el.type === "radio") {
          if (!!el.checked !== !!controls[k]) {
            el.checked = !!controls[k];
            el.dispatchEvent(new Event("change", { bubbles: true }));
            var lab = el.closest("label");
            if (lab) lab.classList.toggle("on", el.checked);
          }
        } else if (String(el.value) !== String(controls[k])) {
          el.value = controls[k];
          el.dispatchEvent(new Event(el.tagName === "SELECT" ? "change" : "input", { bubbles: true }));
          if (el.tagName === "SELECT") el.dispatchEvent(new Event("change", { bubbles: true }));
        }
      });
      var chips = st.chips || {};
      Object.keys(chips).forEach(function (pid) {
        var box = document.getElementById(pid);
        if (!box) return;
        var val = chips[pid];
        var btn = box.querySelector('[data-tab="' + cssEscape(val) + '"],[data-t="' + cssEscape(val) + '"],[data-v="' + cssEscape(val) + '"],[data-d="' + cssEscape(val) + '"],[data-o="' + cssEscape(val) + '"],[data-bw="' + cssEscape(val) + '"]');
        if (btn && !btn.classList.contains("on")) btn.click();
      });
    } finally {
      restoring = false;
    }
  }
  function addButton() {
    if (document.getElementById("nc-clear-sel")) return;
    var b = document.createElement("button");
    b.type = "button";
    b.id = "nc-clear-sel";
    b.textContent = "Clear selections";
    b.style.cssText = "margin:8px 0;background:#21262d;color:#e6edf3;border:1px solid #30363d;border-radius:6px;padding:6px 12px;cursor:pointer";
    b.addEventListener("click", function () {
      cleared = true;
      try { localStorage.removeItem(KEY); } catch (e) {}
      if (window.NC_PAGE_STATE && typeof window.NC_PAGE_STATE.clear === "function") {
        try { window.NC_PAGE_STATE.clear(); } catch (e) {}
      }
      location.reload();
    });
    var host = document.querySelector("main") || document.body;
    host.insertBefore(b, host.firstChild);
  }
  var t = null;
  function scheduleApply() {
    if (restoring || cleared) return;
    clearTimeout(t);
    t = setTimeout(function () { apply(); addButton(); }, 80);
  }
  document.addEventListener("input", function () { if (!restoring && !cleared) snapshot(); }, true);
  document.addEventListener("change", function () { if (!restoring && !cleared) snapshot(); }, true);
  document.addEventListener("click", function (e) {
    if (restoring || cleared) return;
    if (e.target.closest("button, .chip, .chips label, a[data-tab]")) setTimeout(snapshot, 30);
  }, true);
  window.addEventListener("hashchange", function () { setTimeout(function () { apply(); snapshot(); }, 120); });
  var mo = new MutationObserver(scheduleApply);
  function start() {
    addButton();
    apply();
    mo.observe(document.body, { childList: true, subtree: true });
    setTimeout(apply, 400);
    setTimeout(apply, 1200);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})();
