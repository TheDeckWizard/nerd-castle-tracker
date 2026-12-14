// DT-20: tabs, card lists (colour / keyword / ability / price / value) and the Testing stats tab.
(function(){
  const $=s=>document.querySelector(s), esc=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  const usd=v=>v==null?'–':'$'+(v/100).toFixed(v<1000?2:0), num=x=>x==null?'–':Number(x).toLocaleString();
  const sg=x=>x==null?'–':((x>0?'+':'')+Number(x).toFixed(1));
  const pips=ci=>(ci===''||ci==null?'<span class="pip C"></span>':[...ci].map(c=>`<span class="pip ${c}"></span>`).join(''));
  const scry=c=>c&&c.id?'https://scryfall.com/card/'+encodeURIComponent(c.id):'https://scryfall.com/search?q='+encodeURIComponent('!"'+(c?c.n:'')+'"');
  const scryN=n=>'https://scryfall.com/search?q='+encodeURIComponent('!"'+n+'"');
  // tabs
  const tabs=[...document.querySelectorAll('#tabs a[data-tab]')];
  function show(id){
    if(!document.getElementById(id)) id='lists';
    document.querySelectorAll('section.tab').forEach(s=>s.hidden=s.id!==id);
    tabs.forEach(a=>a.classList.toggle('on',a.dataset.tab===id));
    if(id==='cardlists') loadLists(); if(id==='testing') loadTest();
  }
  window.addEventListener('hashchange',()=>show(location.hash.slice(1)));
  // card lists
  let CL=null, DET=null, dim='color', opt=null;
  const DIMS=[['color','By colour'],['keyword','By keyword'],['ability','By ability'],['price','By price'],['value','By value']];
  function loadLists(){
    if(CL) return;
    $('#cl-out').innerHTML='<p class="muted">Loading card lists…</p>';
    fetch('cardlists.json').then(r=>r.json()).then(d=>{CL=d;$('#cl-rule').textContent=d.rule+' Updated '+String(d.generated).replace('T',' ').slice(0,16)+' ET.';renderDims()}).catch(()=>$('#cl-out').innerHTML='<p class="muted">Card lists are not on this publish yet.</p>');
  }
  function renderDims(){
    $('#dims').innerHTML=DIMS.map(([k,l])=>`<button type="button" class="chip${k===dim?' on':''}" data-d="${k}">${l}</button>`).join('');
    const L=CL.lists[dim]||{}; const keys=Object.keys(L); if(!keys.includes(opt)) opt=keys[0];
    $('#opts').innerHTML=keys.map(k=>`<button type="button" class="chip sm${k===opt?' on':''}" data-o="${esc(k)}">${dim==='color'?pips(k)+' ':''}${esc(L[k].label)}</button>`).join('');
    renderList();
  }
  function renderList(){
    const L=(CL.lists[dim]||{})[opt]; if(!L){$('#cl-out').innerHTML='';return}
    $('#cl-out').innerHTML=`<article class="listcard wide"><h3>${dim==='color'?pips(opt)+' ':''}${esc(L.label)}</h3><ol class="cl">${L.cards.map(n=>{const c=CL.cards[n]||{n};
      return `<li data-n="${esc(n)}"><div class="row"><span class="ci">${pips(c.ci)}</span><a href="${scry(c)}" target="_blank" rel="noopener">${esc(n)}</a>${c.gc?'<span class="tag">GC</span>':''}${c.ls?'<span class="tag no">LOW SAMPLE</span>':''}<em>${sg(c.im)} pts</em></div>
      <small class="muted">${esc((c.t||'').split(' — ')[0])} · ${num(c.g)} games · cast ${num(c.c)} · WR cast ${c.wc==null?'–':c.wc+'%'} / not ${c.wn==null?'–':c.wn+'%'} · ${c.p9?'proxy':usd(c.p)}${c.v!=null?' · value '+Number(c.v).toFixed(1):''}</small><div class="det"></div></li>`}).join('')}</ol></article>`;
  }
  document.addEventListener('click',e=>{
    const d=e.target.closest('[data-d]'); if(d){dim=d.dataset.d;opt=null;renderDims();return}
    const o=e.target.closest('[data-o]'); if(o){opt=o.dataset.o;renderDims();return}
    const li=e.target.closest('ol.cl li'); if(li&&!e.target.closest('a')) toggle(li);
  });
  function toggle(li){
    const box=li.querySelector('.det'); if(box.innerHTML){box.innerHTML='';return}
    const go=()=>{const n=li.dataset.n, d=(DET&&DET.d[n])||{sim:[],cb:[]}, c=CL.cards[n]||{};
      const sim=d.sim.length?d.sim.map(([m])=>{const s=CL.cards[m];return `<a href="${s?scry(s):scryN(m)}" target="_blank" rel="noopener">${esc(m)}</a>${s&&s.im!=null?' <small class="muted">'+sg(s.im)+'</small>':''}`}).join(' · '):'<span class="muted">none found</span>';
      const cb=d.cb.length?d.cb.map(x=>`<li><a href="https://commanderspellbook.com/combo/${encodeURIComponent(x.id)}/" target="_blank" rel="noopener">+ ${x.with.map(esc).join(' + ')}</a> <small class="muted">${esc(x.makes.join('; '))}${x.almost?' · seen as a near-miss in our decks':''}</small></li>`).join(''):'<li class="muted">No combos in our Spellbook scans yet.</li>';
      box.innerHTML=`<div class="detbox"><b>Similar cards</b><div>${sim}</div><b>Combos with it</b><ul>${cb}</ul>
        <div class="muted"><a href="https://commanderspellbook.com/search/?q=${encodeURIComponent('card:"'+n+'"')}" target="_blank" rel="noopener">All Commander Spellbook combos</a>${c.ti!=null?' · <a href="../#c/'+c.ti+'">Tracker stats</a>':''}</div></div>`};
    if(DET) return go();
    box.innerHTML='<small class="muted">Loading…</small>';
    fetch('carddetail.json').then(r=>r.json()).then(d=>{DET=d;go()}).catch(()=>box.innerHTML='<small class="muted">Details not on this publish yet.</small>');
  }
  // testing stats
  let TS=null;
  function loadTest(){ if(TS) return; fetch('teststats.json').then(r=>r.json()).then(d=>{TS=d;renderTest()}).catch(()=>$('#testing').innerHTML='<p class="muted">Testing stats are not on this publish yet. They refresh every 6 hours.</p>'); }
  function met(w,label){return `<article class="listcard"><h3>${label}</h3><div class="mets">
    <div><b>${num(w.per_hour)}</b><small>games / hour</small></div><div><b>${num(w.counted_per_hour)}</b><small>counted / hour</small></div>
    <div><b>${w.timeout_pct==null?'–':w.timeout_pct+'%'}</b><small>timeouts (${num(w.timeouts)})</small></div><div><b>${num(w.crashes)}</b><small>crashes</small></div>
    <div><b>${num(w.stalls)}</b><small>stalls · ${num(w.stall_minutes)} min</small></div><div><b>${w.avg_game_min==null?'–':w.avg_game_min}</b><small>avg game min (p90 ${w.p90_game_min??'–'})</small></div>
    <div><b>${num(w.draws_no_timeout)}</b><small>draws (no timeout)</small></div><div><b>${num(w.near_timeout)}</b><small>near-timeout games</small></div>
    </div><small class="muted">${num(w.finished)} finished · ${num(w.counted)} counted · ${esc(w.start)} → ${esc(w.end)} ET</small></article>`}
  function table(rows,cols){return `<div class="tw"><table><tr>${cols.map(c=>`<th>${c[1]}</th>`).join('')}</tr>${rows.map(r=>`<tr>${cols.map(c=>`<td>${esc(typeof c[2]==='function'?c[2](r):r[c[0]]??'–')}</td>`).join('')}</tr>`).join('')}</table></div>`}
  function renderTest(){
    const d=TS, mx=Math.max(1,...d.hourly_48h.map(h=>h.games));
    $('#testing').innerHTML=`<h2>Testing stats</h2><p class="muted">${esc(d.rule)} Updated ${esc(String(d.generated).replace('T',' ').slice(0,16))} ET · MTG_PAR ${esc(d.mtg_par??'–')} · ${esc(d.cpus)} vCPU · load ${esc((d.load||[]).map(x=>x==null?'–':x.toFixed(1)).join(' / '))}.</p>${d.card_stats_note?`<p class="muted">${esc(d.card_stats_note)}</p>`:''}
      <div class="lists">${met(d.w6h,'Last 6 hours')}${met(d.w24h,'Last 24 hours')}${met(d.w7d,'Last 7 days')}</div>
      <h3>Timeout % by time limit</h3><p class="muted">Games are grouped by the cap they ran under. Records with no cap field are treated as 450 s (the previous limit). Win-rate, ranking and other analytics still use one rule for both caps: counted games exclude timeouts, crashes and '@' seats.</p>${table((d.w24h.by_timeout_cap||[]),[['timeout_s','Cap (s)'],['games','Games'],['timeouts','Timeouts'],['timeout_pct','Timeout %'],['crashes','Crashes'],['counted','Counted']])}<p class="muted">Last 7 days:</p>${table((d.w7d.by_timeout_cap||[]),[['timeout_s','Cap (s)'],['games','Games'],['timeouts','Timeouts'],['timeout_pct','Timeout %'],['crashes','Crashes'],['counted','Counted']])}
      <h3>Games per hour, last 48 hours</h3><div class="bars">${d.hourly_48h.map(h=>`<span title="${esc(h.h)} ET: ${h.games} games, ${h.timeouts} timeouts, ${h.crashes} crashes" style="height:${Math.round(100*h.games/mx)}%"><i style="height:${h.games?Math.round(100*h.timeouts/h.games):0}%"></i></span>`).join('')}</div><small class="muted">Gold = games finished; red = share that timed out.</small>
      <h3>Daily, last 14 days</h3>${table(d.daily_14d,[['day','Day'],['finished','Finished'],['counted','Counted'],['per_hour','Games/h'],['timeout_pct','Timeout %'],['crashes','Crashes'],['stalls','Stalls'],['avg_game_min','Avg min']])}
      <h3>By lane, last 24 hours</h3>${table(d.w24h.lanes,[['lane','Lane (run tag)'],['games','Games'],['timeouts','Timeouts'],['to_pct','Timeout %'],['crashes','Crashes'],['draws','Draws']])}
      <h3>Decks most often in timed-out games, last 7 days</h3>${table(d.timeout_decks_7d,[['deck','Deck key'],['games','Seat games'],['timeouts','Timed out'],['to_pct','Timeout %']])}${d.timeout_decks_7d_hidden?`<small class="muted">${d.timeout_decks_7d_hidden} decks under 100 games hidden</small>`:''}
      <h3>6-hour snapshots</h3>${table(d.history.slice().reverse(),[['generated','Run',r=>String(r.generated).replace('T',' ').slice(0,16)],['mtg_par','PAR'],['finished','Finished'],['per_hour','Games/h'],['timeout_pct','Timeout %'],['crashes','Crashes'],['stalls','Stalls'],['avg_game_min','Avg min']])}`;
  }
  show(location.hash.slice(1)||'lists');
})();
