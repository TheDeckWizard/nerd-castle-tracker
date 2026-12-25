/* Card Interactions (DT-56). Client-side only. */
(function () {
  "use strict";
  var DATA = null, BY = {}, marked = [];
  var stream = null;
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function $(id) { return document.getElementById(id); }
  async function loadGz(url) {
    var r = await fetch(url, { cache: "no-cache" });
    if (!r.ok) throw new Error(url + " HTTP " + r.status);
    var buf = new Uint8Array(await r.arrayBuffer());
    if (buf.length > 2 && buf[0] === 0x1f && buf[1] === 0x8b) {
      var ds = new Blob([buf]).stream().pipeThrough(new DecompressionStream("gzip"));
      return JSON.parse(await new Response(ds).text());
    }
    return JSON.parse(new TextDecoder().decode(buf));
  }
  function norm(s) { return String(s || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim(); }
  function saveMarked() {
    try { localStorage.setItem("nc-ci-marked", JSON.stringify(marked)); } catch (e) {}
  }
  function loadMarked() {
    try { marked = JSON.parse(localStorage.getItem("nc-ci-marked") || "[]") || []; } catch (e) { marked = []; }
    if (!Array.isArray(marked)) marked = [];
  }
  window.NC_PAGE_STATE = {
    save: function () { return { marked: marked.slice(), q: $("ci-q") ? $("ci-q").value : "", follow: $("ci-follow") ? $("ci-follow").value : "" }; },
    restore: function (extra) {
      if (!extra) return;
      if (Array.isArray(extra.marked)) { marked = extra.marked.filter(function (n) { return BY[n]; }); renderMarked(); renderInteractions(); }
    },
    clear: function () {
      marked = [];
      try { localStorage.removeItem("nc-ci-marked"); } catch (e) {}
    }
  };
  function addMarked(name) {
    if (!BY[name] || marked.indexOf(name) >= 0) return;
    marked.push(name);
    saveMarked();
    renderMarked();
    renderInteractions();
  }
  function renderResults() {
    var q = ($("ci-q").value || "").trim().toLowerCase();
    var box = $("ci-results");
    if (!q) { box.innerHTML = ""; return; }
    var hits = [];
    for (var i = 0; i < DATA.cards.length && hits.length < 12; i++) {
      var n = DATA.cards[i][0];
      if (n.toLowerCase().indexOf(q) >= 0) hits.push(n);
    }
    box.innerHTML = hits.map(function (n) {
      return '<div class="ci-hit"><span>' + esc(n) + '</span><button type="button" data-add="' + esc(n) + '">Mark</button></div>';
    }).join("") || '<p class="muted">No matching cards.</p>';
  }
  function renderMarked() {
    var box = $("ci-marked");
    if (!marked.length) { box.innerHTML = '<p class="muted">No cards marked yet.</p>'; return; }
    box.innerHTML = marked.map(function (n) {
      var c = BY[n] || ["", "", [], ""];
      return '<div class="ci-hit"><div><b>' + esc(n) + '</b><div class="muted">' + esc(c[1] || "") + '</div><div class="oracle">' + esc(c[3] || "") + '</div></div><button type="button" data-rm="' + esc(n) + '">Remove</button></div>';
    }).join("");
  }
  function classify(text) {
    var t = (text || "").toLowerCase();
    var tags = [];
    if (/\bwhen(ever)?\b|\bat the beginning\b/.test(t)) tags.push("triggered ability");
    if (/\binstead\b/.test(t)) tags.push("replacement effect");
    if (/\bas long as\b|\bgets? \+|\bhave\b|\bcan't\b|\bcannot\b/.test(t)) tags.push("static ability");
    return tags;
  }
  function themes(text) {
    var t = (text || "").toLowerCase();
    var list = [
      ["+1/+1 counter", /\+1\/\+1 counter/],
      ["-1/-1 counter", /-1\/-1 counter/],
      ["token", /\btoken/],
      ["sacrifice", /sacrifice/],
      ["draw", /draw (a|two|three|x) card/],
      ["life gain", /gain(s)? \w* ?life/],
      ["damage", /damage/],
      ["destroy", /destroy/],
      ["exile", /exile/],
      ["graveyard", /graveyard/],
      ["counter a spell", /counter target/],
      ["tap", /\btap/],
      ["flying", /flying/]
    ];
    return list.filter(function (x) { return x[1].test(t); }).map(function (x) { return x[0]; });
  }
  function renderInteractions() {
    var box = $("ci-inter");
    if (marked.length < 2) {
      box.innerHTML = '<p class="muted">Mark two or more cards to compare them.</p>';
      return;
    }
    var html = "";
    var set = {};
    marked.forEach(function (n) { set[n.toLowerCase()] = n; set[n.split(" // ")[0].toLowerCase()] = n; });
    html += "<h4>Rules text</h4>";
    marked.forEach(function (n) {
      var c = BY[n];
      var tags = classify(c[3]).concat((c[2] || []).map(function (k) { return "keyword: " + k; }));
      var th = themes(c[3]);
      html += "<p><b>" + esc(n) + "</b> · " + esc(c[1] || "") + "</p>";
      html += '<div class="oracle">' + esc(c[3] || "(no oracle text)") + "</div>";
      html += '<p class="muted">' + esc(tags.join(" · ") || "no trigger/replacement/static tag detected") + (th.length ? " · themes: " + esc(th.join(", ")) : "") + "</p>";
    });
    html += "<h4>Named references between marked cards</h4><ul>";
    var refs = 0;
    marked.forEach(function (a) {
      var text = ((BY[a] && BY[a][3]) || "").toLowerCase();
      marked.forEach(function (b) {
        if (a === b) return;
        var bn = b.toLowerCase();
        var front = b.split(" // ")[0].toLowerCase();
        if (text.indexOf(bn) >= 0 || (front.length > 3 && text.indexOf(front) >= 0)) {
          refs++;
          html += "<li>" + esc(a) + " mentions " + esc(b) + ".</li>";
        }
      });
    });
    if (!refs) html += '<li class="muted">None of the marked cards names another marked card.</li>';
    html += "</ul>";
    html += "<h4>Shared themes</h4><ul>";
    var shared = 0;
    for (var i = 0; i < marked.length; i++) {
      for (var j = i + 1; j < marked.length; j++) {
        var ta = themes(BY[marked[i]][3]);
        var tb = themes(BY[marked[j]][3]);
        var both = ta.filter(function (x) { return tb.indexOf(x) >= 0; });
        if (both.length) {
          shared++;
          html += "<li>" + esc(marked[i]) + " and " + esc(marked[j]) + ": " + esc(both.join(", ")) + "</li>";
        }
      }
    }
    if (!shared) html += '<li class="muted">No shared rules-text themes detected.</li>';
    html += "</ul>";
    html += "<h4>Known Commander Spellbook combos</h4><ul>";
    var hits = 0;
    (DATA.combos || []).forEach(function (c) {
      var cards = c.cards || [];
      var inMarked = cards.filter(function (n) { return set[String(n).toLowerCase()] || set[String(n).split(" // ")[0].toLowerCase()]; });
      if (inMarked.length >= 2 || (cards.length === 1 && inMarked.length === 1 && marked.length >= 1 && inMarked.length === cards.length && cards.length > 1)) {
        if (inMarked.length < 2) return;
        hits++;
        if (hits > 40) return;
        var missing = cards.filter(function (n) { return !(set[String(n).toLowerCase()] || set[String(n).split(" // ")[0].toLowerCase()]); });
        html += "<li><b>" + esc(cards.join(" + ")) + "</b> → " + esc((c.produces || []).join("; ") || "combo") + (missing.length ? ' <span class="muted">(also needs ' + esc(missing.join(", ")) + ")</span>" : " <span class=\"muted\">(all pieces marked)</span>") + (c.almost ? " · almost" : "") + "</li>";
      }
    });
    if (!hits) html += '<li class="muted">No cached Commander Spellbook combo uses two or more of the marked cards.</li>';
    html += "</ul><p class=\"muted\">This view is generated in the browser from local rules text and cached combo data. It does not use bot usage.</p>";
    box.innerHTML = html;
  }
  function googleUrl() {
    var q = marked.join(" + ");
    var follow = ($("ci-follow").value || "").trim();
    var text = (q ? q + " " : "") + (follow || "card interactions Magic the Gathering");
    return "https://www.google.com/search?udm=50&q=" + encodeURIComponent(text);
  }
  async function startCam() {
    $("nc-scan").hidden = false;
    $("ci-stop").hidden = false;
    $("ci-scan-status").textContent = "Starting camera…";
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false });
      $("ci-video").srcObject = stream;
      await $("ci-video").play();
      $("ci-scan-status").textContent = "Point the camera at the card name, then tap Read card name.";
    } catch (e) {
      $("ci-scan-status").textContent = "Camera unavailable: " + e.message;
    }
  }
  function stopCam() {
    if (stream) stream.getTracks().forEach(function (t) { t.stop(); });
    stream = null;
    $("ci-stop").hidden = true;
  }
  function loadScript(src) {
    return new Promise(function (resolve, reject) {
      var s = document.createElement("script");
      s.src = src;
      s.onload = resolve;
      s.onerror = reject;
      document.head.appendChild(s);
    });
  }
  async function ensureOcr() {
    if (window.Tesseract) return;
    var local = "vendor/tesseract.min.js";
    try { await loadScript(local); } catch (e) {
      await loadScript("https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js");
    }
  }
  function bestMatch(text) {
    var lines = String(text || "").split(/\n+/).map(function (s) { return s.trim(); }).filter(Boolean);
    var best = null, score = 0;
    var names = DATA.cards;
    lines.forEach(function (line) {
      var nl = norm(line);
      if (nl.length < 3) return;
      for (var i = 0; i < names.length; i++) {
        var n = names[i][0];
        var nn = norm(n);
        var front = norm(n.split(" // ")[0]);
        var sc = 0;
        if (nn === nl || front === nl) sc = 100;
        else if (nn.indexOf(nl) === 0 || nl.indexOf(front) === 0) sc = 80;
        else if (nl.indexOf(front) >= 0 && front.length > 4) sc = 70;
        else {
          var a = nl.split(" "), b = front.split(" ");
          var hit = a.filter(function (w) { return w.length > 2 && b.indexOf(w) >= 0; }).length;
          if (hit && hit >= Math.min(2, b.length)) sc = 40 + hit * 5;
        }
        if (sc > score) { score = sc; best = n; }
      }
    });
    return { name: best, score: score, text: text };
  }
  async function readCard() {
    var v = $("ci-video");
    if (!v.videoWidth) { $("ci-scan-status").textContent = "Camera is not ready yet."; return; }
    var c = $("ci-canvas");
    var w = v.videoWidth, h = Math.max(40, Math.round(v.videoHeight * 0.22));
    c.width = w; c.height = h;
    c.getContext("2d").drawImage(v, 0, 0, w, h, 0, 0, w, h);
    $("ci-scan-status").textContent = "Reading the card name on this device…";
    try {
      await ensureOcr();
      var result = await window.Tesseract.recognize(c, "eng");
      var text = (result && result.data && result.data.text) || "";
      var m = bestMatch(text);
      if (!m.name || m.score < 40) {
        $("ci-confirm").innerHTML = '<p class="muted">Could not match a card name. OCR read: ' + esc(text.trim() || "(nothing)") + "</p>";
        $("ci-scan-status").textContent = "No confident match.";
        return;
      }
      $("ci-scan-status").textContent = "Confirm the match before adding it.";
      $("ci-confirm").innerHTML = "<p>Matched <b>" + esc(m.name) + "</b></p><p class=\"muted\">OCR read: " + esc(text.trim()) + '</p><button type="button" id="ci-yes">Add this card</button> <button type="button" id="ci-no">Not this card</button>';
      $("ci-yes").onclick = function () { addMarked(m.name); $("ci-confirm").innerHTML = "<p>Added " + esc(m.name) + ".</p>"; };
      $("ci-no").onclick = function () { $("ci-confirm").innerHTML = ""; };
    } catch (e) {
      $("ci-scan-status").textContent = "OCR failed: " + e.message;
    }
  }
  async function boot() {
    try {
      DATA = await loadGz("interactions_data.json.gz");
      DATA.cards.forEach(function (c) { BY[c[0]] = c; });
      $("upd").textContent = "Updated " + (DATA.generated || "") + " · " + DATA.cards.length.toLocaleString() + " cards · " + (DATA.combos || []).length.toLocaleString() + " cached combos";
      loadMarked();
      marked = marked.filter(function (n) { return BY[n]; });
      renderMarked();
      renderInteractions();
    } catch (e) {
      $("main").insertAdjacentHTML("afterbegin", '<p class="warn">Could not load interaction data: ' + esc(e.message) + "</p>");
      return;
    }
    $("ci-q").addEventListener("input", renderResults);
    $("main").addEventListener("click", function (e) {
      var a = e.target.closest("button[data-add]");
      if (a) addMarked(a.getAttribute("data-add"));
      var r = e.target.closest("button[data-rm]");
      if (r) {
        marked = marked.filter(function (n) { return n !== r.getAttribute("data-rm"); });
        saveMarked(); renderMarked(); renderInteractions();
      }
    });
    $("ci-cam").onclick = startCam;
    $("ci-stop").onclick = stopCam;
    $("ci-shot").onclick = readCard;
    $("ci-google").onclick = function () { window.open(googleUrl(), "_blank", "noopener"); };
  }
  boot();
})();
