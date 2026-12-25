/* Nerd Castle private tracker: persistent selections + Clear selections (DT-55).
   Fixed 2026-12-25:
   - Saved selections are restored on load, but a control the user has changed is not forced back.
   - Snapshots run after the page's own handlers, so clearing a field saves the cleared value.
   - Chip groups remember being turned off.
   - Clear selections removes saved state, resets the page, and reloads without re-saving. */
(function () {
  "use strict";
  if (/\/public(\/|$)/.test(location.pathname)) return;
  var KEY = "nc-sel:" + location.pathname.replace(/index\.html$/, "");
  var restoring = false;
  var blockSave = false;
  var edited = {};

  function load() {
    try { return JSON.parse(localStorage.getItem(KEY) || "null"); } catch (e) { return null; }
  }
  function save(obj) {
    if (blockSave) return;
    try { localStorage.setItem(KEY, JSON.stringify(obj)); } catch (e) {}
  }
  function cssEscape(s) {
    if (window.CSS && CSS.escape) return CSS.escape(s);
    return String(s).replace(/[^a-zA-Z0-9_-]/g, "\\$&");
  }
  function controlKey(el) {
    if (el.id) return "id:" + el.id;
    if (el.classList && el.classList.contains("deckcb") && el.dataset && el.dataset.n) return "deck:" + el.dataset.n;
    if (el.classList && el.classList.contains("detailcb") && el.dataset && el.dataset.n) return "detail:" + el.dataset.n;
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
    if (el.id && el.id.indexOf("ncdb-") === 0) return true;
    if (el.id && el.id.indexOf("wl-") === 0) return true;
    return false;
  }
  function chipValue(el) {
    var val = (el.dataset && (el.dataset.chip || el.dataset.v || el.dataset.tab || el.dataset.t || el.dataset.d || el.dataset.o || el.dataset.bw)) || "";
    if (!val && el.tagName === "LABEL") {
      var inp = el.querySelector("input");
      val = inp ? inp.value : "";
    }
    if (!val) val = (el.textContent || "").trim();
    return val;
  }
  function chipGroupId(el) {
    var box = el.closest(".chips[id], [id]");
    if (box && box.id && box.id !== "main" && box.id !== "tabs" && box.id !== "subnav") return box.id;
    var parent = el.parentElement;
    if (parent && parent.id) return parent.id;
    return parent ? "chips" : "";
  }
  function chipNodes(root) {
    return (root || document).querySelectorAll(".chips label, button.chip, button.abchip, button.dbchip");
  }
  function chipIsOn(el) {
    if (el.classList.contains("on")) return true;
    var inp = el.querySelector && el.querySelector("input");
    return !!(inp && inp.checked);
  }
  function readControls() {
    var controls = {};
    document.querySelectorAll("input, select, textarea").forEach(function (el) {
      if (skip(el)) return;
      var k = controlKey(el);
      if (!k) return;
      if (el.type === "checkbox" || el.type === "radio") controls[k] = !!el.checked;
      else controls[k] = el.value;
    });
    return controls;
  }
  function readChips() {
    var chips = {};
    chipNodes(document).forEach(function (el) {
      var pid = chipGroupId(el);
      if (!pid || pid === "tabs" || pid === "subnav") return;
      if (!chips[pid]) chips[pid] = [];
      if (chipIsOn(el)) {
        var val = chipValue(el);
        if (val && chips[pid].indexOf(val) < 0) chips[pid].push(val);
      }
    });
    return chips;
  }
  function snapshot() {
    if (blockSave || restoring) return;
    var extra = {};
    if (window.NC_PAGE_STATE && typeof window.NC_PAGE_STATE.save === "function") {
      try { extra = window.NC_PAGE_STATE.save() || {}; } catch (e) { extra = {}; }
    }
    save({ controls: readControls(), chips: readChips(), extra: extra, hash: location.hash || "", v: 2 });
  }
  function findControl(k) {
    if (k.indexOf("id:") === 0) return document.getElementById(k.slice(3));
    if (k.indexOf("deck:") === 0) return document.querySelector('input.deckcb[data-n="' + cssEscape(k.slice(5)) + '"]');
    if (k.indexOf("detail:") === 0) return document.querySelector('input.detailcb[data-n="' + cssEscape(k.slice(7)) + '"]');
    if (k.indexOf("box:") === 0) {
      var rest = k.slice(4);
      var cut = rest.indexOf(":");
      var box = document.getElementById(rest.slice(0, cut));
      var val = rest.slice(cut + 1);
      return box ? box.querySelector('input[value="' + cssEscape(val) + '"]') : null;
    }
    return null;
  }
  function apply() {
    if (blockSave) return;
    var st = load();
    if (!st) return;
    restoring = true;
    try {
      if (window.NC_PAGE_STATE && typeof window.NC_PAGE_STATE.restore === "function" && st.extra) {
        try { window.NC_PAGE_STATE.restore(st.extra); } catch (e) {}
      }
      var controls = st.controls || {};
      Object.keys(controls).forEach(function (k) {
        if (edited[k]) return;
        var el = findControl(k);
        if (!el || skip(el)) return;
        if (el.type === "checkbox" || el.type === "radio") {
          if (!!el.checked !== !!controls[k]) {
            el.checked = !!controls[k];
            el.dispatchEvent(new Event("change", { bubbles: true }));
            var lab = el.closest("label");
            if (lab && lab.parentElement && lab.parentElement.classList.contains("chips")) lab.classList.toggle("on", el.checked);
          }
        } else if (String(el.value) !== String(controls[k])) {
          el.value = controls[k];
          el.dispatchEvent(new Event(el.tagName === "SELECT" ? "change" : "input", { bubbles: true }));
        }
      });
      var chips = st.chips || {};
      Object.keys(chips).forEach(function (pid) {
        if (edited["chip:" + pid]) return;
        var want = chips[pid];
        if (!Array.isArray(want)) want = want ? [want] : [];
        var box = document.getElementById(pid) || document;
        chipNodes(box).forEach(function (btn) {
          if (chipGroupId(btn) !== pid && box !== document) return;
          if (box === document && chipGroupId(btn) !== pid) return;
          var should = want.indexOf(chipValue(btn)) >= 0;
          if (should !== chipIsOn(btn)) btn.click();
        });
      });
    } finally {
      restoring = false;
    }
  }
  function markEdited(el) {
    if (!el || !el.closest) return;
    if (el.matches && el.matches("input, select, textarea")) {
      var k = controlKey(el);
      if (k) edited[k] = true;
      var lab = el.closest(".chips label");
      if (lab) edited["chip:" + chipGroupId(lab)] = true;
    }
    var chip = el.closest(".chips label, button.chip, button.abchip, button.dbchip");
    if (chip) edited["chip:" + chipGroupId(chip)] = true;
  }
  function clearAll() {
    blockSave = true;
    try { localStorage.removeItem(KEY); } catch (e) {}
    if (window.NC_PAGE_STATE && typeof window.NC_PAGE_STATE.clear === "function") {
      try { window.NC_PAGE_STATE.clear(); } catch (e) {}
    }
    try { localStorage.removeItem(KEY); } catch (e) {}
    location.reload();
  }
  function addButton() {
    if (document.getElementById("nc-clear-sel")) return;
    var b = document.createElement("button");
    b.type = "button";
    b.id = "nc-clear-sel";
    b.textContent = "Clear selections";
    b.style.cssText = "margin:8px 0;background:#21262d;color:#e6edf3;border:1px solid #30363d;border-radius:6px;padding:6px 12px;cursor:pointer";
    b.addEventListener("click", function (e) {
      e.preventDefault();
      e.stopPropagation();
      clearAll();
    });
    var host = document.querySelector("main") || document.body;
    host.insertBefore(b, host.firstChild);
  }
  var t = null;
  function scheduleApply() {
    if (restoring || blockSave) return;
    clearTimeout(t);
    t = setTimeout(function () { apply(); addButton(); }, 80);
  }
  function onUser(e) {
    if (restoring || blockSave) return;
    if (e.target && e.target.closest && e.target.closest("#nc-clear-sel")) return;
    markEdited(e.target);
    setTimeout(snapshot, 0);
  }
  document.addEventListener("input", onUser, true);
  document.addEventListener("change", onUser, true);
  document.addEventListener("click", function (e) {
    if (restoring || blockSave) return;
    if (!e.target || !e.target.closest) return;
    if (e.target.closest("#nc-clear-sel")) return;
    if (e.target.closest("button, .chip, .chips label, a[data-tab], label")) {
      markEdited(e.target);
      setTimeout(snapshot, 0);
    }
  }, true);
  window.addEventListener("hashchange", function () {
    edited = {};
    setTimeout(function () { apply(); addButton(); }, 120);
  });
  var mo = new MutationObserver(scheduleApply);
  function start() {
    addButton();
    apply();
    mo.observe(document.body, { childList: true, subtree: true });
    setTimeout(function () { apply(); addButton(); }, 400);
    setTimeout(function () { apply(); addButton(); }, 1200);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})();
