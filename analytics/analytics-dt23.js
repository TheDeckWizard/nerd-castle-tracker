// DT-23: "Best & worst" tab on Card analytics: 20 best / 20 worst plus side-by-side best | worst lists for every
// card type, colour identity, keyword and ability. Data: dt23.json (rebuilt server-side every 15 minutes).
(function(){
  var $=function(s){return document.querySelector(s)};
  var esc=function(s){return String(s==null?'':s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})};
  var num=function(x){return x==null?'–':Number(x).toLocaleString()};
  var sg=function(x){return x==null?'–':((x>0?'+':'')+Number(x).toFixed(1))};
  var usd=function(v){return v==null?'–':'$'+(v/100).toFixed(v<1000?2:0)};
  var pips=function(ci){return (ci===''||ci==null)?'<span class="pip C"></span>':ci.split('').map(function(c){return '<span class="pip '+c+'"></span>'}).join('')};
  var D=null, dim='type', started=false;
  var DIMS=[['type','By card type'],['color','By colour identity'],['keyword','By keyword'],['ability','By ability']];
  function href(n){var c=D.cards[n];if(c&&c[9]!=null)return '../#c/'+c[9];return 'https://scryfall.com/search?q='+encodeURIComponent('!"'+n+'"')}
  function ext(n){var c=D.cards[n];return (c&&c[9]!=null)?'':' target="_blank" rel="noopener"'}
  function li(n){
    var c=D.cards[n]; if(!c) return '';
    return '<li><div class="row"><span class="ci">'+pips(c[0])+'</span><a href="'+href(n)+'"'+ext(n)+'>'+esc(n)+'</a>'+(c[11]?'<span class="tag">GC</span>':'')+'<em>'+sg(c[7])+' pts</em></div>'+
      '<small class="muted">'+esc(c[1])+' · '+num(c[2])+' games · cast '+num(c[3])+' · '+num(c[4])+' decks · win% cast '+(c[5]==null?'–':c[5]+'%')+' / not '+(c[6]==null?'–':c[6]+'%')+' · '+usd(c[8])+'</small></li>';
  }
  function col(title,names,cls){return '<article class="listcard bw '+cls+'"><h3>'+title+'</h3><ol>'+names.map(li).join('')+'</ol></article>'}
  function pair(best,worst,k){return '<div class="bwgrid">'+col('Best '+k,best,'good')+col('Worst '+k,worst,'bad')+'</div>'}
  function groups(){
    var G=(D.groups[dim]||[]);
    return G.map(function(g,i){
      var lab=(dim==='color'?pips(g.key==='C'?'':g.key)+' ':'')+esc(g.label);
      return '<details class="bwgroup"'+((dim==='type'||dim==='color')?' open':'')+'><summary><b>'+lab+'</b> <span class="muted">· '+g.n+' ranked cards, best and worst '+g.k+'</span></summary>'+pair(g.best,g.worst,g.k)+'</details>';
    }).join('')||'<p class="muted">No group has enough ranked cards yet.</p>';
  }
  function paint(){
    var m=D.min;
    $('#bw-out').innerHTML='<p class="muted">'+esc(D.rule)+' '+num(D.n_eligible)+' cards ranked; each needs '+m.cast+'+ games cast, '+m.not_cast+'+ games not cast and '+m.decks+'+ decks. Groups with fewer than '+m.group+' ranked cards are not shown. Updated '+esc(String(D.generated).replace('T',' ').slice(0,16))+' ET.</p>'+
      '<h3>The 20 best and 20 worst cards overall</h3>'+pair(D.best20,D.worst20,20)+
      '<h3>Best and worst by category</h3><div class="dims">'+DIMS.map(function(d){return '<button type="button" class="chip'+(d[0]===dim?' on':'')+'" data-bw="'+d[0]+'">'+d[1]+' ('+(D.groups[d[0]]||[]).length+')</button>'}).join('')+'</div>'+groups();
  }
  function load(){
    if(started) return; started=true;
    $('#bw-out').innerHTML='<p class="muted">Loading best and worst lists…</p>';
    fetch('dt23.json',{cache:'no-cache'}).then(function(r){return r.json()}).then(function(d){D=d;paint()}).catch(function(){started=false;$('#bw-out').innerHTML='<p class="muted">Best and worst lists are not on this publish yet.</p>'});
  }
  document.addEventListener('click',function(e){var b=e.target.closest('[data-bw]');if(b&&D){dim=b.getAttribute('data-bw');paint()}});
  function check(){if(location.hash==='#bestworst') load()}
  window.addEventListener('hashchange',check); check();
})();
