/* Nerd Castle Card Rankings (DT-51). Loads card_rankings.json.gz, card_detail.json.gz, substitution_index.json.gz. */
(function(){
"use strict";
var D=null, DET=null, SUBS=null, ROWS=[], IX={}, DICTS={}, BYNAME={};
var PAGE=100, state={page:0, sort:"rank_overall", dir:1};
var ORACLE=null, ORACLE_LOADING=false;
function ensureOracle(){
  if(ORACLE||ORACLE_LOADING) return;
  ORACLE_LOADING=true;
  loadGz("oracle_index.json.gz").then(function(d){
    var src=(d&&d.oracle)||{};
    ORACLE={};
    Object.keys(src).forEach(function(n){ ORACLE[n]=String(src[n]||"").toLowerCase(); });
    ORACLE_LOADING=false;
    if($("f-oracle") && ($("f-oracle").value||"").trim()) draw();
  }).catch(function(){ ORACLE_LOADING=false; ORACLE={}; });
}
var F={};
var LS_KEY="nc_card_rankings_deck_v1";
var deck=loadDeck();

function loadDeck(){ try{ var d=JSON.parse(localStorage.getItem(LS_KEY)||"{}"); d.cards=d.cards||{}; d.commander=d.commander||null; return d; }catch(e){ return {cards:{},commander:null}; } }
function saveDeck(){ try{ localStorage.setItem(LS_KEY, JSON.stringify(deck)); }catch(e){} }
function esc(s){return String(s==null?"":s).replace(/[&<>"']/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c];});}
function $(id){return document.getElementById(id);}
function fmt(n,d){ if(n==null||n==="") return "–"; return typeof n==="number" ? n.toLocaleString(undefined,{maximumFractionDigits:d==null?1:d}) : esc(n); }
function pct(n){ return n==null ? "–" : (n*100).toFixed(1)+"%"; }

async function loadGz(url){
  var r = await fetch(url, {cache:"no-cache"});
  if(!r.ok) throw new Error(url+" HTTP "+r.status);
  var buf = new Uint8Array(await r.arrayBuffer());
  if(buf.length>2 && buf[0]===0x1f && buf[1]===0x8b){
    if(typeof DecompressionStream==="undefined") throw new Error("This browser cannot decompress gzip data. Please use an up-to-date browser.");
    var ds = new Blob([buf]).stream().pipeThrough(new DecompressionStream("gzip"));
    return JSON.parse(await new Response(ds).text());
  }
  return JSON.parse(new TextDecoder().decode(buf));
}

function decode(){
  DICTS=D.dicts; D.columns.forEach(function(c,i){ IX[c]=i; });
  var T=DICTS.types;
  ROWS = D.rows.map(function(r, i){
    var o={i:i};
    D.columns.forEach(function(c,j){ o[c]=r[j]; });
    o.ci_s = DICTS.color_identity[o.ci] || "C";
    o.pt = T[o.primary_type];
    o.typeList = T.filter(function(t,k){ return o.types & (1<<k); });
    o.subs = (o.subtypes||[]).map(function(k){ return DICTS.subtypes[k]; });
    o.kws = (o.keywords||[]).map(function(k){ return DICTS.keywords[k]; });
    o.abil = (o.abilities||[]).map(function(k){ return DICTS.abilities[k]; });
    o.supers = String(o.supertypes||"").split("").map(function(ch){ return DICTS.supertypes[+ch]; });
    o.landcat = o.land_category>=0 ? DICTS.land_category[o.land_category] : null;
    o.rbt = (o.ranks_by_type && typeof o.ranks_by_type==="object") ? o.ranks_by_type : null;
    BYNAME[o.name]=o;
    return o;
  });
}

function scryUrl(o){
  var sf = o && o.sf ? String(o.sf) : "";
  if(!sf) return "https://scryfall.com/search?q="+encodeURIComponent('!"'+(o?o.name:"")+'"');
  if(sf[0]==="?") return "https://scryfall.com/search?q="+sf.slice(1);
  if(/^https?:/.test(sf)) return sf;
  return "https://scryfall.com/card/"+sf;
}
function cardHref(name){ return "#card/"+encodeURIComponent(name); }
function link(name){ return '<a class="cardlink" href="'+cardHref(name)+'">'+esc(name)+'</a>'; }

/* ---------------- filters ---------------- */
function chipGroup(id, values, labels){
  return '<div class="chips" id="'+id+'">'+values.map(function(v,i){ return '<label data-v="'+esc(v)+'"><input type="checkbox" value="'+esc(v)+'">'+esc(labels?labels[i]:v)+'</label>'; }).join("")+'</div>';
}
function checked(id){ return Array.prototype.map.call(document.querySelectorAll("#"+id+" input:checked"), function(x){ return x.value; }); }

function renderList(){
  var m=$("main");
  var ff=D.filter_facets||{};
  var subtypes=(DICTS.subtypes||[]).slice().sort();
  var kws=(ff.keywords && ff.keywords[0]!==undefined && ff.keywords.length<2000 ? ff.keywords : DICTS.keywords).slice().sort();
  m.innerHTML =
  '<div class="hero-ana"><div><h2>Every Commander-legal card, ranked</h2><p class="muted">'+fmt(D.total_cards,0)+' cards · '+fmt(D.tested_cards,0)+' Forge-tested · '+fmt(D.untested_cards,0)+' untested · snapshot '+esc(D.snapshot_date)+' · rules '+esc(D.rules_version)+'. Score blends EDHREC, role and mana-efficiency priors with Forge baseline results (Forge weighs at most 45%). Click any card name to open its Nerd Castle card page.</p></div></div>'+
  '<div class="cr-filters">'+
   '<fieldset><legend>Card name</legend><input type="search" id="f-name" placeholder="Search card name"></fieldset>'+
   '<fieldset><legend>Oracle Text</legend><input type="search" id="f-oracle" placeholder="Words or phrase in rules text"></fieldset>'+
   '<fieldset><legend>Card type (any)</legend>'+chipGroup("f-type", ff.types||DICTS.types)+'<label style="font-size:12px"><input type="checkbox" id="f-primary"> primary type only</label></fieldset>'+
   '<fieldset><legend>Supertype</legend>'+chipGroup("f-super", DICTS.supertypes)+'</fieldset>'+
   '<fieldset><legend>Subtype</legend><input type="text" id="f-subq" placeholder="Filter subtype list"><div class="chips scrollchips" id="f-sub"></div></fieldset>'+
   '<fieldset><legend>Card colors</legend>'+chipGroup("f-col", ["W","U","B","R","G","C"], ["White","Blue","Black","Red","Green","Colorless"])+'<select id="f-colmode"><option value="any">includes any selected</option><option value="all">includes all selected</option><option value="exact">exactly these colors</option></select><label style="font-size:12px"><input type="checkbox" id="f-multi"> multicolor only</label></fieldset>'+
   '<fieldset><legend>Commander color identity (card fits within)</legend>'+chipGroup("f-ci", ["W","U","B","R","G"])+'<label style="font-size:12px"><input type="checkbox" id="f-cion"> apply</label></fieldset>'+
   '<fieldset><legend>Ability / role tags ('+(ff.abilities||DICTS.abilities).length+')</legend><div class="scrollchips">'+chipGroup("f-ab", ff.abilities||DICTS.abilities)+'</div><select id="f-abmode"><option value="any">any selected</option><option value="all">all selected</option></select></fieldset>'+
   '<fieldset><legend>Keywords</legend><input type="text" id="f-kwq" placeholder="Filter keyword list"><div class="chips scrollchips" id="f-kw"></div></fieldset>'+
   '<fieldset><legend>Mana value / mana cost</legend><div style="display:flex;gap:4px"><input type="number" id="f-mvmin" placeholder="MV min" min="0"><input type="number" id="f-mvmax" placeholder="MV max" min="0"></div><input type="text" id="f-mc" placeholder="Mana cost contains, e.g. {2}{U}" style="margin-top:4px"></fieldset>'+
   '<fieldset><legend>Tier</legend>'+chipGroup("f-tier", ff.tiers||["S","A","B","C","D","F"])+'<div style="display:flex;gap:4px"><input type="number" id="f-smin" placeholder="Score min" step="0.1"><input type="number" id="f-smax" placeholder="Score max" step="0.1"></div></fieldset>'+
   '<fieldset><legend>Forge testing</legend><select id="f-forge"><option value="">any</option><option value="tested">Forge tested</option><option value="untested">untested</option><option value="low">low sample</option></select><div style="display:flex;gap:4px"><input type="number" id="f-imin" placeholder="Impact min" step="0.1"><input type="number" id="f-imax" placeholder="Impact max" step="0.1"></div></fieldset>'+
   '<fieldset><legend>Bracket / Game Changer</legend><select id="f-minb"><option value="">any minimum bracket</option><option value="2">playable in Bracket 2+</option><option value="3">minimum Bracket 3</option><option value="4">minimum Bracket 4</option><option value="5">Bracket 5 only (MLD)</option></select>'+chipGroup("f-gc", ["game_changer","permanent_fast_mana_gc","mld","extra_turn","none"], ["Game Changer","Permanent fast mana GC","Mass land denial","Extra turn","No bracket flags"])+'</fieldset>'+
   '<fieldset><legend>Price (Card Kingdom USD)</legend><div style="display:flex;gap:4px"><input type="number" id="f-pmin" placeholder="min $" step="0.01"><input type="number" id="f-pmax" placeholder="max $" step="0.01"></div></fieldset>'+
   '<fieldset><legend>Owned</legend><select id="f-owned"><option value="">any</option><option value="1">owned</option><option value="0">not owned</option></select><label style="font-size:12px;display:block"><input type="checkbox" id="f-cmd"> commander-eligible only</label></fieldset>'+
   '<fieldset><legend>Lands</legend><select id="f-landcat"><option value="">any land category</option>'+(DICTS.land_category||[]).map(function(c){return '<option>'+esc(c)+'</option>';}).join("")+'</select><select id="f-landavoid"><option value="">avoid flag: any</option><option value="0">not avoid</option><option value="1">avoid</option></select></fieldset>'+
  '</div>'+
  '<div class="cr-bar"><button id="f-reset">Reset filters</button><span id="f-count" class="muted"></span><span style="flex:1"></span><button id="deck-open" class="primary">Deck list (<span id="deck-n">0</span>)</button></div>'+
  '<div class="pager" id="pager-top"></div><div class="tw"><table class="cr" id="tbl"></table></div><div class="pager" id="pager-bot"></div>';

  fillScroll("f-sub", subtypes, "");
  fillScroll("f-kw", kws, "");
  $("f-subq").addEventListener("input", function(){ fillScroll("f-sub", subtypes, this.value); });
  $("f-kwq").addEventListener("input", function(){ fillScroll("f-kw", kws, this.value); });
  m.addEventListener("input", onFilterChange);
  m.addEventListener("change", onFilterChange);
  m.addEventListener("click", function(e){
    var lab=e.target.closest(".chips label");
    if(lab){ setTimeout(function(){ lab.classList.toggle("on", lab.querySelector("input").checked); },0); }
    var th=e.target.closest("th[data-s]");
    if(th){ var s=th.dataset.s; if(state.sort===s) state.dir=-state.dir; else { state.sort=s; state.dir = (s==="name"||s.indexOf("rank")===0) ? 1 : -1; } state.page=0; draw(); }
    var pg=e.target.closest("button[data-p]");
    if(pg){ state.page=Math.max(0, state.page + (+pg.dataset.p)); draw(); }
    var cb=e.target.closest("input.deckcb");
    if(cb){ toggleDeck(cb.dataset.n, cb.checked); }
    if(e.target.id==="f-reset"){ renderList(); state.page=0; draw(); }
    if(e.target.id==="deck-open"){ openDeck(); }
  });
  draw();
}
function fillScroll(id, values, q){
  var sel=checked(id); q=(q||"").toLowerCase();
  var list=values.filter(function(v){ return !q || String(v).toLowerCase().indexOf(q)>=0 || sel.indexOf(String(v))>=0; }).slice(0, 400);
  sel.forEach(function(s){ if(list.indexOf(s)<0) list.unshift(s); });
  $(id).innerHTML=list.map(function(v){ var on=sel.indexOf(String(v))>=0; return '<label data-v="'+esc(v)+'" class="'+(on?"on":"")+'"><input type="checkbox" value="'+esc(v)+'"'+(on?" checked":"")+'">'+esc(v)+'</label>'; }).join("");
}
function onFilterChange(e){ if(e.target.closest("#deckpanel")) return; if(e.target.classList.contains("deckcb")) return; if(e.target.id==="f-subq"||e.target.id==="f-kwq") return; state.page=0; draw(); }
function num(id){ var v=$(id) && $(id).value; return v===""||v==null ? null : +v; }

function applyFilters(){
  var name=($("f-name").value||"").trim().toLowerCase();
  var oracleQ=($("f-oracle")&&$("f-oracle").value||"").trim().toLowerCase();
  if(oracleQ && !ORACLE){ ensureOracle(); }
  var types=checked("f-type"), primary=$("f-primary").checked, supers=checked("f-super"), subs=checked("f-sub");
  var cols=checked("f-col"), colmode=$("f-colmode").value, multi=$("f-multi").checked;
  var ci=checked("f-ci"), cion=$("f-cion").checked || ci.length>0;
  var ab=checked("f-ab"), abmode=$("f-abmode").value, kw=checked("f-kw");
  var mvmin=num("f-mvmin"), mvmax=num("f-mvmax"), mc=($("f-mc").value||"").trim().toLowerCase().replace(/\s+/g,"");
  var tiers=checked("f-tier"), smin=num("f-smin"), smax=num("f-smax");
  var forge=$("f-forge").value, imin=num("f-imin"), imax=num("f-imax");
  var minb=$("f-minb").value, gcs=checked("f-gc");
  var pmin=num("f-pmin"), pmax=num("f-pmax"), owned=$("f-owned").value, cmd=$("f-cmd").checked;
  var lc=$("f-landcat").value, la=$("f-landavoid").value;
  return ROWS.filter(function(o){
    if(name && o.name.toLowerCase().indexOf(name)<0) return false;
    if(oracleQ){
      if(!ORACLE) return false;
      var ot=ORACLE[o.name]||"";
      if(ot.indexOf(oracleQ)<0) return false;
    }
    if(types.length){
      if(primary){ if(types.indexOf(o.pt)<0) return false; }
      else if(!types.some(function(t){ return o.typeList.indexOf(t)>=0; })) return false;
    }
    if(supers.length && !supers.some(function(s){ return o.supers.indexOf(s)>=0; })) return false;
    if(subs.length && !subs.some(function(s){ return o.subs.indexOf(s)>=0; })) return false;
    var cc=o.colors||"";
    if(cols.length){
      var wantC=cols.indexOf("C")>=0, letters=cols.filter(function(c){ return c!=="C"; });
      if(wantC && cc!=="") return false;
      if(colmode==="any"){ if(letters.length && !letters.some(function(c){ return cc.indexOf(c)>=0; })) return false; if(!wantC && cc==="" && letters.length) return false; }
      if(colmode==="all"){ if(!letters.every(function(c){ return cc.indexOf(c)>=0; })) return false; }
      if(colmode==="exact"){ var s=letters.slice().sort().join(""); var have=cc.split("").sort().join(""); if(have!==s) return false; }
    } else if(cols.indexOf("C")>=0){ return false; }
    if(multi && cc.length<2) return false;
    if(cion){
      var allowed=ci.join("");
      for(var k=0;k<o.ci_s.length;k++){ var ch=o.ci_s[k]; if(ch!=="C" && allowed.indexOf(ch)<0) return false; }
    }
    if(ab.length){ if(abmode==="all" ? !ab.every(function(a){ return o.abil.indexOf(a)>=0; }) : !ab.some(function(a){ return o.abil.indexOf(a)>=0; })) return false; }
    if(kw.length && !kw.some(function(a){ return o.kws.indexOf(a)>=0; })) return false;
    if(mvmin!=null && o.mv<mvmin) return false;
    if(mvmax!=null && o.mv>mvmax) return false;
    if(mc && String(o.mana_cost||"").toLowerCase().replace(/\s+/g,"").indexOf(mc)<0) return false;
    if(tiers.length && tiers.indexOf(o.tier)<0) return false;
    if(smin!=null && o.score<smin) return false;
    if(smax!=null && o.score>smax) return false;
    if(forge==="tested" && !o.forge_tested) return false;
    if(forge==="untested" && o.forge_tested) return false;
    if(forge==="low" && !o.low_sample) return false;
    if(imin!=null && !(o.forge_impact>=imin)) return false;
    if(imax!=null && !(o.forge_impact<=imax)) return false;
    if(minb){ if(minb==="2"){ if(o.min_bracket>2) return false; } else if(String(o.min_bracket)!==minb) return false; }
    if(gcs.length){
      var ok=gcs.some(function(g){ if(g==="none") return !(o.game_changer||o.permanent_fast_mana_gc||o.mld||o.extra_turn); return !!o[g]; });
      if(!ok) return false;
    }
    if(pmin!=null && !(o.price_ck>=pmin)) return false;
    if(pmax!=null && !(o.price_ck<=pmax)) return false;
    if(owned==="1" && !o.owned) return false;
    if(owned==="0" && o.owned) return false;
    if(cmd && !o.is_commander) return false;
    if(lc && o.landcat!==lc) return false;
    if(la!=="" && String(o.land_avoid)!==la) return false;
    return true;
  });
}

var COLS=[["","deck"],["rank_overall","#"],["name","Card"],["mana_cost","Cost"],["mv","MV"],["pt","Type"],["ci_s","Identity"],["score","Score"],["tier","Tier"],["rank_in_type","Rank in type"],["forge_tested","Forge"],["forge_impact","Impact"],["price_ck","Price"],["owned","Owned"],["rank_delta","Δ rank"]];
function draw(){
  var list=applyFilters();
  var s=state.sort, dir=state.dir;
  list.sort(function(a,b){
    var x=a[s], y=b[s];
    if(s==="forge_tested"){ x=x?1:0; y=y?1:0; }
    if(x==null) x = typeof y==="string" ? "" : 1e12;
    if(y==null) y = typeof x==="string" ? "" : 1e12;
    if(typeof x==="string"||typeof y==="string") return dir*String(x).localeCompare(String(y));
    return dir*(x-y) || a.rank_overall-b.rank_overall;
  });
  var pages=Math.max(1, Math.ceil(list.length/PAGE));
  if(state.page>=pages) state.page=pages-1;
  var slice=list.slice(state.page*PAGE, state.page*PAGE+PAGE);
  $("f-count").textContent=list.length.toLocaleString()+" of "+ROWS.length.toLocaleString()+" cards match";
  var h="<tr>"+COLS.map(function(c){ return c[1]==="deck" ? "<th>✓</th>" : '<th data-s="'+c[0]+'">'+c[1]+(state.sort===c[0]?(dir>0?" ▲":" ▼"):"")+"</th>"; }).join("")+"</tr>";
  h+=slice.map(function(o){
    var inDeck = !!deck.cards[o.name] || deck.commander===o.name;
    return '<tr><td><input type="checkbox" class="deckcb" data-n="'+esc(o.name)+'"'+(inDeck?" checked":"")+' aria-label="Add '+esc(o.name)+' to deck list"></td>'+
      "<td>"+o.rank_overall+"</td><td>"+link(o.name)+(o.game_changer?' <span class="gc" title="Game Changer">★</span>':"")+"</td>"+
      '<td class="mana">'+esc(o.mana_cost||"")+"</td><td>"+fmt(o.mv,1)+"</td><td>"+esc(o.typeList.join(" "))+"</td><td>"+esc(o.ci_s)+"</td>"+
      "<td><b>"+fmt(o.score)+"</b></td><td><span class=\"tier t"+esc(o.tier)+'">'+esc(o.tier)+"</span></td><td>"+o.rank_in_type+" / "+esc(o.pt)+"</td>"+
      "<td>"+(o.forge_tested ? (o.low_sample ? "tested (low sample)" : "tested") : "untested")+"</td><td>"+(o.forge_impact==null?"–":fmt(o.forge_impact,2))+"</td>"+
      "<td>"+(o.price_ck==null?"–":"$"+(+o.price_ck).toFixed(2))+"</td><td>"+(o.owned?"yes":"no")+"</td><td>"+(o.rank_delta==null?"–":(o.rank_delta>0?"+":"")+o.rank_delta)+"</td></tr>";
  }).join("");
  $("tbl").innerHTML=h || "";
  var p='<button data-p="-1"'+(state.page===0?" disabled":"")+'>‹ Prev</button> Page '+(state.page+1)+' / '+pages+' <button data-p="1"'+(state.page>=pages-1?" disabled":"")+'>Next ›</button>';
  $("pager-top").innerHTML=p; $("pager-bot").innerHTML=p;
  updateDeckCount();
}

/* ---------------- deck list ---------------- */
function deckTotal(){ var n=0; for(var k in deck.cards) n+=deck.cards[k]; return n + (deck.commander?1:0); }
function updateDeckCount(){ var e=$("deck-n"); if(e) e.textContent=deckTotal(); }
function toggleDeck(n, on){ if(on){ if(deck.commander!==n) deck.cards[n]=(deck.cards[n]||0)+ (deck.cards[n]?0:1); } else { delete deck.cards[n]; if(deck.commander===n) deck.commander=null; } saveDeck(); updateDeckCount(); if($("deckpanel").classList.contains("open")) renderDeck(); }
function manaboxText(){
  var lines=[];
  if(deck.commander) lines.push("1 "+deck.commander+" *CMDR*");
  Object.keys(deck.cards).sort().forEach(function(n){ lines.push(deck.cards[n]+" "+n); });
  return lines.join("\n")+"\n";
}
function plainText(){ var lines=[]; if(deck.commander) lines.push("Commander: 1 "+deck.commander); Object.keys(deck.cards).sort().forEach(function(n){ lines.push(deck.cards[n]+" "+n); }); return lines.join("\n")+"\n"; }
function csvText(){ var rows=[["Count","Name","Commander","Mana value","Type","Score","Tier"]]; if(deck.commander){ var c=BYNAME[deck.commander]||{}; rows.push([1,deck.commander,"yes",c.mv,c.pt,c.score,c.tier]); } Object.keys(deck.cards).sort().forEach(function(n){ var c=BYNAME[n]||{}; rows.push([deck.cards[n],n,"",c.mv,c.pt,c.score,c.tier]); }); return rows.map(function(r){ return r.map(function(v){ v=v==null?"":String(v); return /[",\n]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v; }).join(","); }).join("\n")+"\n"; }
function download(text, fn, type){ var a=document.createElement("a"); a.href=URL.createObjectURL(new Blob([text],{type:type||"text/plain"})); a.download=fn; document.body.appendChild(a); a.click(); setTimeout(function(){ URL.revokeObjectURL(a.href); a.remove(); }, 500); }
function openDeck(){ $("deckpanel").classList.add("open"); renderDeck(); }
function renderDeck(){
  var names=Object.keys(deck.cards).sort();
  var lands=0, gc=0, pfm=0, mld=0, et=0, price=0;
  function tally(n,q){ var o=BYNAME[n]; if(!o) return; if(o.typeList.indexOf("Land")>=0) lands+=q; if(o.game_changer) gc++; if(o.permanent_fast_mana_gc) pfm++; if(o.mld) mld++; if(o.extra_turn) et++; if(o.price_ck) price+=o.price_ck*q; }
  names.forEach(function(n){ tally(n, deck.cards[n]); }); if(deck.commander) tally(deck.commander,1);
  var total=deckTotal();
  var warn=[];
  if(total>100) warn.push("Over 100 cards");
  var br = mld ? 5 : (pfm>3 || gc>6 ? 5 : (pfm>0 || gc>3 ? 4 : (gc>0 ? 3 : 2)));
  if(br>=5) warn.push("Bracket 5 flags (mass land denial or GC limits exceeded)");
  var today=new Date(); var capEnd=new Date("2027-01-20T00:00:00-05:00");
  if(br>=5 && today<capEnd) warn.push("Bracket ≤ 4 cap is active through Jan 19, 2027 unless Bracket 5 was specifically requested");
  var p=$("deckpanel");
  p.innerHTML='<div class="cr-bar"><b>Working deck list</b><span style="flex:1"></span><button id="dk-close">Close</button></div>'+
   '<p><b>'+total+'</b> / 100 cards (99 + commander) · '+lands+' lands · '+gc+' Game Changers · est. Bracket '+br+(pfm?" · "+pfm+" permanent fast mana GC":"")+(et?" · "+et+" extra turn":"")+' · $'+price.toFixed(2)+'</p>'+
   (warn.length?'<p class="warn">'+warn.map(esc).join("<br>")+'</p>':"")+
   '<div class="cr-bar"><button id="dk-mb" class="primary">Export for ManaBox</button><button id="dk-copy">Copy ManaBox text</button><button id="dk-txt">Plain text</button><button id="dk-csv">CSV</button><button id="dk-clear">Clear list</button></div>'+
   '<p class="muted" id="dk-msg">ManaBox format: one line per card as "1 Card Name"; the commander line ends with *CMDR*.</p>'+
   '<h4>Commander</h4>'+(deck.commander?'<ul><li>'+link(deck.commander)+'<span><button data-unset="1">unset</button></span></li></ul>':'<p class="muted">None set. Use "commander" next to a card below.</p>')+
   '<h4>Cards ('+names.reduce(function(a,n){return a+deck.cards[n];},0)+')</h4><ul>'+names.map(function(n){
      return '<li><span><button data-dec="'+esc(n)+'">−</button> '+deck.cards[n]+' '+link(n)+' <button data-inc="'+esc(n)+'">+</button></span><span>'+(BYNAME[n]&&BYNAME[n].is_commander?'<button data-cmd="'+esc(n)+'">commander</button> ':"")+'<button data-rm="'+esc(n)+'">remove</button></span></li>'; }).join("")+'</ul>';
}
document.addEventListener("click", function(e){
  var t=e.target; if(!t.closest || !t.closest("#deckpanel")) return;
  if(t.id==="dk-close") $("deckpanel").classList.remove("open");
  if(t.id==="dk-mb") download(manaboxText(), "nerd_castle_deck_manabox.txt");
  if(t.id==="dk-txt") download(plainText(), "nerd_castle_deck.txt");
  if(t.id==="dk-csv") download(csvText(), "nerd_castle_deck.csv", "text/csv");
  if(t.id==="dk-copy"){ var tx=manaboxText(); (navigator.clipboard?navigator.clipboard.writeText(tx):Promise.reject()).then(function(){ $("dk-msg").textContent="Copied ManaBox text to clipboard."; }, function(){ $("dk-msg").textContent="Copy failed; use Export for ManaBox instead."; }); }
  if(t.id==="dk-clear"){ if(confirm("Clear the working deck list?")){ deck={cards:{},commander:null}; saveDeck(); renderDeck(); refreshChecks(); } }
  if(t.dataset.inc){ deck.cards[t.dataset.inc]++; saveDeck(); renderDeck(); updateDeckCount(); }
  if(t.dataset.dec){ var n=t.dataset.dec; deck.cards[n]--; if(deck.cards[n]<=0) delete deck.cards[n]; saveDeck(); renderDeck(); updateDeckCount(); refreshChecks(); }
  if(t.dataset.rm){ delete deck.cards[t.dataset.rm]; saveDeck(); renderDeck(); updateDeckCount(); refreshChecks(); }
  if(t.dataset.cmd){ var c=t.dataset.cmd; if(deck.commander && deck.commander!==c) deck.cards[deck.commander]=deck.cards[deck.commander]||1; deck.commander=c; delete deck.cards[c]; saveDeck(); renderDeck(); refreshChecks(); }
  if(t.dataset.unset){ if(deck.commander){ deck.cards[deck.commander]=1; deck.commander=null; } saveDeck(); renderDeck(); }
});
function refreshChecks(){ document.querySelectorAll("input.deckcb").forEach(function(cb){ cb.checked = !!deck.cards[cb.dataset.n] || deck.commander===cb.dataset.n; }); document.querySelectorAll("input.detailcb").forEach(function(cb){ cb.checked = !!deck.cards[cb.dataset.n] || deck.commander===cb.dataset.n; }); }

/* ---------------- internal card detail ---------------- */
async function ensureDetail(){
  if(!DET){ try{ DET=await loadGz("card_detail.json.gz"); }catch(e){ DET={cards:{},history:{}}; } }
  if(!SUBS){ try{ SUBS=await loadGz("substitution_index.json.gz"); }catch(e){ SUBS={subs:{}}; } }
}
var MAIN_ROLES=["ramp","removal","card_draw","tutor","board_wipe","counterspell","recursion","reanimator","protection","fixing","fast_mana","mill","discard","tokens"];
function clientSubs(x, ciLetters, bracket, limit){
  var roles=x.abil, main=MAIN_ROLES.filter(function(r){ return roles.indexOf(r)>=0; });
  var isLand=x.pt==="Land", out=[];
  ROWS.forEach(function(c){
    if(c===x || c.pt!==x.pt) return;
    for(var k=0;k<c.ci_s.length;k++){ var ch=c.ci_s[k]; if(ch!=="C" && ciLetters.indexOf(ch)<0) return; }
    if(c.min_bracket>bracket) return;
    if(bracket<=3 && c.permanent_fast_mana_gc) return;
    if(bracket<=4 && c.mld) return;
    if(!isLand && c.mv > x.mv+1) return;
    if(isLand){ if(c.land_avoid===1) return; if(x.landcat && c.landcat!==x.landcat) return; }
    if(main.length){ if(!main.some(function(r){ return c.abil.indexOf(r)>=0; })) return; }
    else if(roles.length && !roles.some(function(r){ return c.abil.indexOf(r)>=0; })) return;
    if(!(c.score>x.score)) return;
    var pos = c.forge_impact>0 && !c.low_sample;
    out.push([pos?0:1, -c.score, Math.abs(c.mv-x.mv), c]);
  });
  out.sort(function(a,b){ return a[0]-b[0] || a[1]-b[1] || a[2]-b[2] || a[3].name.localeCompare(b[3].name); });
  return out.slice(0, limit||10).map(function(t){ return t[3]; });
}
function capActive(){ var n=new Date(); return n >= new Date("2026-12-20T00:00:00-05:00") && n < new Date("2027-01-20T00:00:00-05:00"); }

async function renderDetail(name){
  var o=BYNAME[name];
  var m=$("main");
  if(!o){ m.innerHTML='<p><a href="#">&larr; Back to Card Rankings</a></p><p>Card not found: '+esc(name)+'</p>'; return; }
  m.innerHTML='<p class="muted">Loading card page…</p>';
  await ensureDetail();
  var d=(DET.cards||{})[name]||[];
  var hist=(DET.history||{})[name]||[];
  var inDeck=!!deck.cards[name]||deck.commander===name;
  var flags=[]; if(o.game_changer) flags.push("Game Changer"); if(o.permanent_fast_mana_gc) flags.push("Permanent fast mana GC"); if(o.mld) flags.push("Mass land denial"); if(o.extra_turn) flags.push("Extra turn");
  var rbt = o.rbt ? Object.keys(o.rbt).map(function(k){ return esc(DICTS.types[+k])+": #"+o.rbt[k]; }).join(", ") : esc(o.pt)+": #"+o.rank_in_type;
  var ciSel = o.ci_s==="C" ? "" : o.ci_s;
  m.innerHTML='<div class="detail">'+
   '<p><a href="#">&larr; Back to Card Rankings</a></p>'+
   '<div class="cr-bar"><h2 style="margin:0">'+esc(name)+'</h2> <span class="mana">'+esc(o.mana_cost||"")+'</span> <span class="tier t'+esc(o.tier)+'">'+esc(o.tier)+'</span>'+
     '<label><input type="checkbox" class="detailcb" data-n="'+esc(name)+'"'+(inDeck?" checked":"")+'> add to deck list</label>'+
     '<span style="flex:1"></span><a id="scry" class="primary" style="background:#1f6feb;color:#fff;border-radius:6px;padding:5px 12px;text-decoration:none" target="_blank" rel="noopener" href="'+esc(scryUrl(o))+'">View on Scryfall ↗</a></div>'+
   '<p class="muted">'+esc(d[1]||o.typeList.join(" "))+' · color identity '+esc(o.ci_s)+' · MV '+fmt(o.mv,1)+(o.is_commander?" · can be your commander":"")+'</p>'+
   '<div class="kv">'+
    kv("Ranking score", fmt(o.score)+" (tier "+esc(o.tier)+")")+
    kv("Overall rank", "#"+o.rank_overall+" of "+ROWS.length.toLocaleString())+
    kv("Rank by type", rbt)+
    kv("Rank change", (o.rank_delta==null?"first snapshot":(o.rank_delta>0?"+":"")+o.rank_delta)+(d[8]!=null?" (score "+(d[8]>0?"+":"")+fmt(d[8])+")":""))+
    kv("Prior (pre-Forge) score", fmt(d[2]))+
    kv("Forge weight", d[3]==null?"–":(d[3]*100).toFixed(1)+"%")+
    kv("Sub-score: Forge", fmt(o.sub_forge))+
    kv("Sub-score: EDHREC", fmt(o.sub_edhrec)+(o.edhrec_rank?" (EDHREC rank "+fmt(o.edhrec_rank,0)+")":""))+
    kv("Sub-score: role / utility", fmt(o.sub_role_utility))+
    kv("Sub-score: mana efficiency", fmt(o.sub_mana_efficiency))+
    kv("Forge status", o.forge_tested ? (o.low_sample?"Tested · LOW SAMPLE":"Tested") : "Untested")+
    kv("Forge decks / games", fmt(o.forge_decks,0)+" / "+fmt(o.forge_games,0))+
    kv(o.pt==="Land"?"Forge land plays":"Forge casts", fmt(o.forge_casts,0))+
    kv("Forge win rate when "+(o.pt==="Land"?"played":"cast"), pct(o.forge_win_rate))+
    kv("Forge impact (pts)", o.forge_impact==null?"–":fmt(o.forge_impact,2))+
    kv("Minimum bracket", "Bracket "+o.min_bracket+(flags.length?" · "+flags.join(", "):""))+
    kv("Price (Card Kingdom)", o.price_ck==null?"–":"$"+(+o.price_ck).toFixed(2))+
    kv("Owned", o.owned?"Yes":"No")+
    kv("Commander Spellbook combos", fmt(o.combo_count,0))+
    (o.landcat||o.land_category>=0 ? kv("Land eval", esc(o.landcat||"–")+" · score "+fmt(d[5])+(o.land_avoid===1?" · AVOID"+(d[6]?" ("+esc(d[6])+")":""):"")+(d[7]===0?" · not playable as land":"")) : "")+
    (d[10] ? kv("New card", "first seen "+esc(d[9]||"")) : "")+
   '</div>'+
   (d[0]?'<h3>Oracle text</h3><div class="oracle">'+esc(d[0])+'</div>':"")+
   '<h3>Tags</h3><p>'+(o.abil.map(function(t){return '<span class="tag">'+esc(t)+'</span>';}).join("")||'<span class="muted">no role tags</span>')+' '+o.kws.map(function(t){return '<span class="tag">'+esc(t)+'</span>';}).join("")+' '+o.subs.map(function(t){return '<span class="tag">'+esc(t)+'</span>';}).join("")+'</p>'+
   '<h3>Rank history</h3>'+(hist.length?'<div class="tw"><table class="cr"><tr><th>Snapshot</th><th>Score</th><th>Overall rank</th><th>Rank in type</th><th>Forge casts/plays</th></tr>'+hist.map(function(h){ return "<tr><td>"+esc(h[0])+"</td><td>"+fmt(h[1])+"</td><td>#"+h[2]+"</td><td>#"+h[3]+"</td><td>"+fmt(h[4],0)+"</td></tr>"; }).join("")+'</table></div>':'<p class="muted">No rank history yet.</p>')+
   '<h3>Substitution suggestions</h3>'+
   '<div class="cr-bar"><span>Commander identity: <span class="chips" id="d-ci" style="display:inline-flex">'+["W","U","B","R","G"].map(function(c){ var on=ciSel.indexOf(c)>=0; return '<label data-v="'+c+'" class="'+(on?"on":"")+'"><input type="checkbox" value="'+c+'"'+(on?" checked":"")+'>'+c+'</label>'; }).join("")+'</span></span>'+
   '<label>Target bracket: <select id="d-b"><option value="2">2</option><option value="3">3</option><option value="4" selected>4</option><option value="5">5</option></select></label><span class="muted" id="d-cap"></span></div>'+
   '<div id="d-subs"></div>'+
   '<p class="muted">Rules: Commander-legal, within the commander color identity, allowed in the target bracket (Bracket ≤ 4 cap through Jan 19, 2027 unless Bracket 5 is specifically requested), same primary type, matching role, mana value within +1 or lower, higher ranking score; candidates with positive Forge impact and a solid sample are listed first. Suggestions only.</p>'+
   '</div>';
  function kv(k,v){ return "<div><small>"+k+"</small>"+v+"</div>"; }
  function drawSubs(){
    var ci=checked("d-ci").join("");
    var b=+$("d-b").value;
    $("d-cap").textContent = (b===5 && capActive()) ? "Bracket 5 only if specifically requested (cap through Jan 19, 2027)." : (capActive() ? "Bracket ≤ 4 cap active through Jan 19, 2027." : "");
    var list=clientSubs(o, ci, b, 12);
    $("d-subs").innerHTML = list.length ? '<div class="tw"><table class="cr"><tr><th>Card</th><th>Score</th><th>Tier</th><th>MV</th><th>Forge</th><th>Impact</th><th>Min bracket</th><th>Price</th><th>Owned</th></tr>'+list.map(function(c){
      return "<tr><td>"+link(c.name)+(c.game_changer?' <span class="gc">★</span>':"")+"</td><td>"+fmt(c.score)+"</td><td>"+esc(c.tier)+"</td><td>"+fmt(c.mv,1)+"</td><td>"+(c.forge_tested?(c.low_sample?"tested (low sample)":"tested"):"untested")+"</td><td>"+(c.forge_impact==null?"–":fmt(c.forge_impact,2))+"</td><td>"+c.min_bracket+"</td><td>"+(c.price_ck==null?"–":"$"+(+c.price_ck).toFixed(2))+"</td><td>"+(c.owned?"yes":"no")+"</td></tr>"; }).join("")+"</table></div>" : '<p class="muted">No higher-scoring legal substitute found under these rules.</p>';
  }
  m.querySelector(".detail").addEventListener("change", function(e){
    if(e.target.classList.contains("detailcb")){ toggleDeck(e.target.dataset.n, e.target.checked); return; }
    var lab=e.target.closest("#d-ci label"); if(lab) lab.classList.toggle("on", lab.querySelector("input").checked);
    drawSubs();
  });
  drawSubs();
  window.scrollTo(0,0);
}

/* ---------------- routing ---------------- */
function route(){
  var h=location.hash||"";
  if(h.indexOf("#card/")===0){ renderDetail(decodeURIComponent(h.slice(6))); }
  else { renderList(); }
}
async function boot(){
  try{
    D = await loadGz("card_rankings.json.gz");
    decode();
    $("upd").textContent="Updated "+D.generated_at+" · refreshes daily from Forge testing";
    window.addEventListener("hashchange", route);
    route();
  }catch(e){
    $("main").innerHTML='<p class="warn">Could not load card rankings: '+esc(e.message)+'</p>';
  }
}
window.NC_PAGE_STATE={
  save:function(){ return {sort:state.sort, dir:state.dir, page:state.page}; },
  restore:function(extra){
    if(!extra) return;
    if(extra.sort) state.sort=extra.sort;
    if(extra.dir) state.dir=extra.dir;
    if(typeof extra.page==="number") state.page=extra.page;
  },
  clear:function(){
    deck={cards:{},commander:null};
    try{ localStorage.removeItem(LS_KEY); }catch(e){}
    state.page=0; state.sort="rank_overall"; state.dir=1;
  }
};
window.NC_CR = { get rows(){return ROWS;}, manaboxText: manaboxText, scryUrl: scryUrl, clientSubs: clientSubs, deck: function(){return deck;} };
boot();
})();
