(function(){
  function esc(s){return String(s==null?"":s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;"}[c]));}
  function init(){
    var nav = document.getElementById("tabs");
    var main = document.getElementById("main");
    if(!nav || !main) return;
    if(!nav.querySelector('[data-tab="ruleslands"]')){
      var a = document.createElement("a");
      a.href = "#ruleslands"; a.dataset.tab = "ruleslands"; a.textContent = "Rules & Lands";
      var pub = nav.querySelector('a[href*="public"]');
      nav.insertBefore(a, pub || null);
    }
    var sec = document.getElementById("ruleslands");
    if(!sec){
      sec = document.createElement("section");
      sec.id = "ruleslands"; sec.className = "tab"; sec.hidden = true;
      sec.innerHTML = "<h2>Commander Rules Lists &amp; Best Non-Basic Lands</h2><p class=muted>Loading…</p>";
      main.insertBefore(sec, document.getElementById("src") || null);
    }
    nav.addEventListener("click", function(e){
      var t = e.target.closest("a[data-tab]"); if(!t) return;
      var isRL = t.dataset.tab === "ruleslands";
      sec.hidden = !isRL;
      if(isRL){
        main.querySelectorAll("section.tab").forEach(function(s){ if(s!==sec) s.hidden=true; });
        nav.querySelectorAll("a[data-tab]").forEach(function(x){ x.classList.toggle("on", x===t); });
      }
    });
    fetch("dt40.json").then(function(r){return r.json();}).then(function(d){
      var pfmNote = d.permanent_fast_mana_count + " Permanent Fast Mana GCs (banned in B3, max 3 in B4)";
      var html = "<h2>Commander Rules Lists &amp; Best Non-Basic Lands</h2>";
      html += "<p class=muted>Refreshed from Scryfall on publish (" + esc(d.updated) + "). Dec 14, 2026 rules active: " + esc(pfmNote) + ".</p>";
      html += "<div class=dims id=dt40-sub>";
      html += "<button class='on' data-v=gc>Game Changers (" + d.game_changers.length + ")</button>";
      html += "<button data-v=former>Former Game Changers (" + d.former_game_changers.length + ")</button>";
      html += "<button data-v=banned>Banned in Commander (" + d.banned_commander.length + ")</button>";
      html += "<button data-v=lands>Best Non-Basic Lands (31 Color Combos)</button>";
      html += "</div><div id=dt40-body></div>";
      sec.innerHTML = html;
      var body = document.getElementById("dt40-body");
      function renderView(v){
        if(v==="gc"){
          var rows = d.game_changers.map(function(c){
            var tag = c.permanent_fast_mana ? " <span style='background:#7c2d12;color:#fed7aa;padding:1px 6px;border-radius:9px;font-size:11px'>Fast Mana</span>" : "";
            return "<tr><td><a target=_blank rel=noopener href='" + esc(c.scryfall_uri) + "'>" + esc(c.name) + "</a>" + tag + "</td><td>" + esc((c.color_identity||[]).join("")||"C") + "</td><td>" + (c.usd?"$"+esc(c.usd):"-") + "</td><td>" + (c.games||0) + "</td><td>" + (c.impact!=null?(c.impact>0?"+":"")+c.impact+"%":"-") + "</td><td>" + (c.owned?"Yes":"-") + "</td></tr>";
          }).join("");
          body.innerHTML = "<h3>Current Game Changers (" + d.game_changers.length + ")</h3><div class=tw><table><tr><th>Card</th><th>CI</th><th>USD</th><th>Games</th><th>Impact</th><th>Owned</th></tr>" + rows + "</table></div>";
        } else if(v==="former"){
          var rows = d.former_game_changers.map(function(c){
            return "<tr><td><a target=_blank rel=noopener href='https://scryfall.com/search?q=!\"' + encodeURIComponent(c.name) + '\"'>" + esc(c.name) + "</a></td><td>" + esc(c.removed_date) + "</td><td>" + esc(c.note) + "</td></tr>";
          }).join("");
          body.innerHTML = "<h3>Former Game Changers</h3><div class=tw><table><tr><th>Card</th><th>Removed</th><th>Notes</th></tr>" + rows + "</table></div>";
        } else if(v==="banned"){
          var rows = d.banned_commander.map(function(c){
            return "<tr><td><a target=_blank rel=noopener href='" + esc(c.scryfall_uri) + "'>" + esc(c.name) + "</a></td><td>" + esc((c.color_identity||[]).join("")||"C") + "</td><td>" + esc(c.type_line) + "</td><td>" + (c.usd?"$"+esc(c.usd):"-") + "</td></tr>";
          }).join("");
          body.innerHTML = "<h3>Banned in Commander (" + d.banned_commander.length + ")</h3><p class=muted>Unbanned Dec 14, 2026: " + esc((d.unbanned_dec14_2026||[]).join(", ")) + " (now Game Changers).</p><div class=tw><table><tr><th>Card</th><th>CI</th><th>Type</th><th>USD</th></tr>" + rows + "</table></div>";
        } else if(v==="lands"){
          var keys = Object.keys(d.best_lands);
          var sel = "<label>Color Combination: <select id=dt40-ci>" + keys.map(function(k){return "<option value='"+k+"'>" + esc(d.best_lands[k].label) + "</option>";}).join("") + "</select></label><div id=dt40-ltbl></div>";
          body.innerHTML = "<h3>Best Non-Basic Lands by Color Combination</h3><p class=muted>Ranked by verified playtest impact/sample + EDHREC inclusion &amp; untapped fixing quality.</p>" + sel;
          var sEl = document.getElementById("dt40-ci");
          function showCI(k){
            var grp = d.best_lands[k];
            var rows = (grp.lands||[]).map(function(l,i){
              return "<tr><td>" + (i+1) + "</td><td><a target=_blank rel=noopener href='" + esc(l.uri) + "'>" + esc(l.name) + "</a></td><td>" + esc(l.ci_str||"C") + "</td><td>" + (l.edhrec_rank||"-") + "</td><td>" + (l.games||0) + "</td><td>" + (l.impact!=null?(l.impact>0?"+":"")+l.impact+"%":"-") + "</td><td>" + (l.usd?"$"+esc(l.usd):"-") + "</td><td>" + (l.owned?"Yes":"-") + "</td></tr>";
            }).join("");
            document.getElementById("dt40-ltbl").innerHTML = "<div class=tw><table><tr><th>#</th><th>Land</th><th>CI</th><th>EDHREC #</th><th>Games</th><th>Impact</th><th>USD</th><th>Owned</th></tr>" + rows + "</table></div>";
          }
          sEl.addEventListener("change", function(){ showCI(sEl.value); });
          showCI(keys[0]);
        }
      }
      document.getElementById("dt40-sub").addEventListener("click", function(e){
        var b = e.target.closest("button[data-v]"); if(!b) return;
        document.querySelectorAll("#dt40-sub button").forEach(function(x){x.classList.toggle("on", x===b);});
        renderView(b.dataset.v);
      });
      renderView("gc");
      if(location.hash === "#ruleslands"){ var a=nav.querySelector('[data-tab="ruleslands"]'); if(a) a.click(); }
    }).catch(function(err){ sec.innerHTML = "<p class=muted>Failed to load dt40.json: " + esc(err) + "</p>"; });
  }
  if(document.readyState==="loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
