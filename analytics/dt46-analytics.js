/* DT-46 (2026-12-18): Card Analytics section tabs on the analytics page.
   Adds All cards, Abilities, Budget, Lands (tracker views) plus a tracker-style top nav. */
(function(){
  function init(){
    var tabs = document.getElementById("tabs"); if(!tabs || document.getElementById("dt46-top")) return;
    var top = document.createElement("nav"); top.id = "dt46-top";
    top.innerHTML = '<a href="../#testing-status">Testing Status</a><a href="../">Decks</a><a href="../public/">Public page</a><a href="./" class="on">Card analytics</a><a href="../card-rankings/">Card Rankings</a><a href="../on-the-move/">On the Move</a><a href="../news/">News of the Realm</a><a href="../#deckbuilder">Deck builder</a><a href="../#wishlist">Wish list</a>';
    tabs.parentNode.insertBefore(top, tabs);
    var extra = [["../#cards","All cards"],["../#abilities","Abilities"],["../#budget","Budget"],["../#lands","Lands"]];
    extra.forEach(function(x){ var a = document.createElement("a"); a.href = x[0]; a.textContent = x[1]; a.className = "dt46-ext"; tabs.appendChild(a); });
    var st = document.createElement("style");
    st.textContent = "#dt46-top{margin-bottom:4px}#tabs a.dt46-ext{border-style:dashed}";
    document.head.appendChild(st);
  }
  if(document.readyState==="loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
