(function(){
  const $ = s => document.querySelector(s);
  const esc = s => String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  const usd = c => c==null?'–':'$'+(c/100).toFixed(c<1000?2:0);
  const pct = x => x==null?'–':((x>0?'+':'')+Number(x).toFixed(1));
  const P9 = new Set(["black lotus","mox pearl","mox sapphire","mox jet","mox ruby","mox emerald","ancestral recall","timetwister","time walk"]);
  const BASICS = ["Plains","Island","Swamp","Mountain","Forest"];
  const CAT_ORDER = ["ramp","draw","removal","counterspell","board wipe","tutor","protection","win condition","creature"];
  let CAT=null, LISTS=null, FLAGS=null, mode='best', commander=null, collection=new Set();
  const flagSet = (arr) => new Set((arr||[]).map(n => String(n).toLowerCase()));

  function loadCat(){
    if(CAT||loadCat._ing) return loadCat._ing;
    loadCat._ing = fetch('../carddb/catalog.json').then(r=>r.json()).then(d=>{CAT=d; return d;});
    return loadCat._ing;
  }
  function loadFlags(){
    if(FLAGS||loadFlags._ing) return loadFlags._ing;
    loadFlags._ing = fetch('bracket-flags.json').then(r=>r.json()).then(d=>{FLAGS=d; return d;})
      .catch(()=>{FLAGS={game_changers:[],mass_land_denial:[],extra_turns:[],rules:{}}; return FLAGS;});
    return loadFlags._ing;
  }

  const cardList=(title,rows,fmt)=>{
    if(!rows||!rows.length) return `<article class="listcard"><h3>${esc(title)}</h3><p class="muted">No rows yet.</p></article>`;
    return `<article class="listcard"><h3>${esc(title)}</h3><ol>${rows.slice(0,10).map(r=>`<li><a href="${r.i!=null?'../#c/'+r.i:(r.key?'../#d/'+encodeURIComponent(r.key):'../analytics/')}">${esc(r.n)}</a><em>${fmt(r)}</em></li>`).join('')}</ol></article>`;
  };
  const wr = r => r.wr!=null ? `${r.wr}% · ${r.games} games` : `${r.games||0} games`;

  function renderLists(L){
    const Lst=L.lists||{};
    const cats=Lst.by_category||{};
    const catBlocks=CAT_ORDER.filter(k=>cats[k]&&cats[k].length).map(k=>
      cardList(k[0].toUpperCase()+k.slice(1), cats[k], r=>pct(r.impact)+' pts')
    ).join('');
    const brBlocks=Object.keys(Lst.commanders_by_bracket||{}).sort((a,b)=>parseFloat(a)-parseFloat(b)).map(b=>
      cardList('Bracket '+b, Lst.commanders_by_bracket[b], wr)
    ).join('');
    const famBlocks=Object.keys(Lst.commanders_by_family||{}).sort().map(f=>
      cardList(f, Lst.commanders_by_family[f], r=>`${r.games} games · `+wr(r))
    ).join('');
    $('#lists').innerHTML = `<h2>Top 10 from our testing</h2>
      <p class="muted">${esc(L.note||'Baseline games only.')}</p>
      <div class="lists">
        ${cardList('Highest impact', Lst.impact, r=>pct(r.impact)+' pts')}
        ${cardList('Best value', Lst.value, r=>Number(r.value).toFixed(1)+' / $')}
        ${cardList('In the most decks', Lst.most_decks, r=>r.decks+' decks')}
        ${cardList('Most often cast', Lst.most_casts, r=>(r.casts||0).toLocaleString())}
        ${cardList('Weekly impact risers', Lst.weekly_up, r=>pct(r.delta)+' pts')}
        ${cardList('Weekly impact fallers', Lst.weekly_down, r=>pct(r.delta)+' pts')}
      </div>
      <details class="split" open>
        <summary>Top cards by category</summary>
        <p class="muted">Highest-impact baseline cards in each role we already tag on the tracker (30+ games). Timeouts and crashes are excluded.</p>
        <div class="lists">${catBlocks||'<p class="muted">Category lists will appear on the next analytics refresh.</p>'}</div>
      </details>
      <details class="split" open>
        <summary>Our active commanders</summary>
        <p class="muted">Current My Active Decks only. Counted baseline games; possible-modification copies, frozen lists, and pod-mate decks are left out.</p>
        <div class="lists">
          ${cardList('Most tested', Lst.commanders_games, wr)}
          ${cardList('Highest win rate (200+ games)', Lst.commanders_wr, wr)}
        </div>
        <h3 class="subhead">By bracket</h3>
        <div class="lists">${brBlocks||'<p class="muted">No commander bracket splits yet.</p>'}</div>
        <h3 class="subhead">By archetype</h3>
        <div class="lists">${famBlocks||'<p class="muted">No archetype splits yet.</p>'}</div>
      </details>`;
  }

  Promise.all([
    fetch('../analytics/lists.json').then(r=>r.json()).catch(()=>null),
    loadFlags()
  ]).then(([L])=>{
    if(!L){ $('#lists').innerHTML='<p class="muted">Top lists will appear once analytics lists.json is on this publish.</p>'; return; }
    LISTS=L; renderLists(L);
  });

  const statsByName=()=>{
    const m={};
    if(!LISTS) return m;
    const walk=rows=>{ for(const r of (rows||[])){ if(r&&r.n) m[r.n.toLowerCase()]=Object.assign(m[r.n.toLowerCase()]||{}, r); } };
    const Lst=LISTS.lists||{};
    for(const key of Object.keys(Lst)){
      const v=Lst[key];
      if(Array.isArray(v)) walk(v);
      else if(v && typeof v==='object'){ for(const sub of Object.values(v)) walk(sub); }
    }
    return m;
  };

  // catalog: [name, type, cmc, colors, legal, usd, ck, owned, p9, decks, games, casts, impact, value, card_idx, shard, pos, id, tags]
  const isCmdr = c => /legendary/i.test(c[1]||'') && /creature|planeswalker/i.test(c[1]||'');
  const ident = c => String(c[3]||'');
  const price = c => c[6]!=null?c[6]:c[5];
  const legal = c => c[4]!==0;
  const within = (cardId, cmdrId) => {
    if(!cmdrId) return true;
    for(const ch of cardId){ if(cmdrId.indexOf(ch)<0) return false; }
    return true;
  };

  function rulesFor(br){
    const key=String(br);
    const r=(FLAGS&&FLAGS.rules&& (FLAGS.rules[key]||FLAGS.rules[String(parseInt(br,10))])) || null;
    if(r) return r;
    if(br<=2) return {gc:0, mld:false, xt:false};
    if(br<=3) return {gc:3, mld:false, xt:false};
    return {gc:99, mld:true, xt:true};
  }
  function classifyName(name){
    const k=(name||'').toLowerCase();
    const gc=flagSet(FLAGS&&FLAGS.game_changers);
    const mld=flagSet(FLAGS&&FLAGS.mass_land_denial);
    const xt=flagSet(FLAGS&&FLAGS.extra_turns);
    return {gc:gc.has(k), mld:mld.has(k), xt:xt.has(k), p9:P9.has(k)};
  }
  function wouldRaise(flags, used, cap){
    if(flags.p9) return 'Power 9 (always excluded)';
    if(flags.mld && !cap.mld) return 'mass land denial is not allowed in this bracket';
    if(flags.xt && !cap.xt) return 'extra-turn cards are not allowed in this bracket';
    if(flags.gc && (used.gc+(flags.gc?1:0))>cap.gc){
      return cap.gc===0 ? 'game changers are not allowed in this bracket' : 'would go over the '+cap.gc+' game-changer limit';
    }
    return null;
  }

  $('#cmdr').addEventListener('input', ()=>{
    const s=$('#cmdr').value.trim().toLowerCase();
    const box=$('#cmdr-sugg');
    if(s.length<2){box.innerHTML='';return}
    loadCat().then(cat=>{
      const hits=[];
      for(const c of cat){
        if(!isCmdr(c)) continue;
        if((c[0]||'').toLowerCase().includes(s)){hits.push(c); if(hits.length>=12) break;}
      }
      box.innerHTML = hits.map(c=>`<a href="#" data-name="${esc(c[0])}" data-id="${esc(ident(c))}"><span><b>${esc(c[0])}</b><small class="muted"> ${esc(c[1]||'')} · ${esc(ident(c)||'C')}</small></span></a>`).join('') || '<p class="muted">No legendary match.</p>';
    });
  });
  $('#cmdr-sugg').addEventListener('click', e=>{
    const a=e.target.closest('a[data-name]'); if(!a) return;
    e.preventDefault();
    commander={name:a.dataset.name, id:a.dataset.id||''};
    $('#cmdr').value=commander.name;
    $('#cmdr-sugg').innerHTML='';
  });

  $('#modes').addEventListener('click', e=>{
    const b=e.target.closest('.mode'); if(!b) return;
    mode=b.dataset.mode;
    $('#modes').querySelectorAll('.mode').forEach(x=>x.classList.toggle('on', x===b));
    $('#coll-box').hidden = mode!=='collection';
  });

  function parseCollection(text){
    const set=new Set();
    const lines=(text||'').split(/\r?\n/);
    let header=null;
    for(const raw of lines){
      const line=raw.trim(); if(!line) continue;
      if(header==null && /name/i.test(line) && (line.includes(',')||line.includes('\t'))){
        header=line.split(/,|\t/).map(s=>s.trim().toLowerCase());
        continue;
      }
      if(header){
        const cols=line.split(/,|\t/);
        const i=header.indexOf('name')>=0?header.indexOf('name'):0;
        const n=(cols[i]||'').replace(/^"+|"+$/g,'');
        if(n) set.add(n.toLowerCase());
        continue;
      }
      const m=line.match(/^(?:(\d+)\s*[x*]?\s+)?(.+)$/i);
      if(m) set.add(m[2].trim().toLowerCase());
    }
    return set;
  }

  function build(){
    if(!commander){alert('Pick a commander first.');return}
    const br=+$('#br').value||2;
    collection = mode==='collection' ? parseCollection($('#coll').value) : new Set();
    if(mode==='collection' && collection.size===0){
      $('#recs').innerHTML='<div class="notice">Paste a collection list, or pick another mode.</div>';
      return;
    }
    Promise.all([loadCat(), loadFlags()]).then(([cat])=>{
      const cap=rulesFor(br);
      const cmdrFlags=classifyName(commander.name);
      if(wouldRaise(cmdrFlags, {gc:0}, cap)){
        const why=wouldRaise(cmdrFlags, {gc:0}, cap);
        const suggest=cmdrFlags.gc ? Math.max(br, 3) : (cmdrFlags.mld||cmdrFlags.xt)?4:br;
        $('#recs').innerHTML=`<div class="notice"><b>${esc(commander.name)}</b> itself is not allowed in Bracket ${br} (${esc(why)}). Choose Bracket ${suggest} or higher if you want to build around this commander. The builder will not raise a list above the bracket you pick.</div>`;
        window.LAST_LIST=null;
        return;
      }
      const st=statsByName();
      const pool=[];
      let skipped={gc:0, mld:0, xt:0, p9:0, other:0};
      for(const c of cat){
        const name=c[0]; if(!name) continue;
        if(name.toLowerCase()===commander.name.toLowerCase()) continue;
        if(c[8] || P9.has(name.toLowerCase())){ skipped.p9++; continue; }
        if(!legal(c)) continue;
        if(!within(ident(c), commander.id)) continue;
        const flags=classifyName(name);
        // Pre-filter hard exclusions (MLD/XT/P9 and GC when cap is 0). Soft GC cap is applied while picking.
        if(flags.mld && !cap.mld){ skipped.mld++; continue; }
        if(flags.xt && !cap.xt){ skipped.xt++; continue; }
        if(flags.gc && cap.gc===0){ skipped.gc++; continue; }
        const s=st[name.toLowerCase()]||{};
        const rec={
          n:name, type:c[1], cmc:c[2], id:ident(c),
          price:price(c), i:c[14],
          impact:s.impact!=null?s.impact:c[12],
          value:s.value!=null?s.value:c[13],
          games:s.games!=null?s.games:c[10],
          decks:s.decks!=null?s.decks:c[9],
          tested:c[14]!=null || (c[10]||0)>0,
          inColl:collection.has(name.toLowerCase()),
          flags
        };
        if(mode==='collection' && !rec.inColl && !/land/i.test(rec.type||'')) continue;
        pool.push(rec);
      }
      pool.sort((a,b)=>{
        if(mode==='price'){
          const va=a.value!=null?a.value:-99, vb=b.value!=null?b.value:-99;
          if(vb!==va) return vb-va;
          return (a.price||9e9)-(b.price||9e9);
        }
        if(mode==='collection'){
          if(a.inColl!==b.inColl) return a.inColl?-1:1;
        }
        const ia=a.impact!=null?a.impact:-99, ib=b.impact!=null?b.impact:-99;
        if(ib!==ia) return ib-ia;
        return (b.decks||0)-(a.decks||0);
      });
      const lands=[], spells=[];
      for(const r of pool){
        if(/land/i.test(r.type||'')) lands.push(r); else spells.push(r);
      }
      const picks=[], used=new Set();
      const acc={gc: cmdrFlags.gc?1:0, mld:0, xt:0};
      function take(list, n){
        for(const r of list){
          if(picks.length>=n) break;
          const k=r.n.toLowerCase(); if(used.has(k)) continue;
          const why=wouldRaise(r.flags||{}, acc, cap);
          if(why){ if((r.flags||{}).gc) skipped.gc++; continue; }
          used.add(k); picks.push(r);
          if(r.flags&&r.flags.gc) acc.gc++;
          if(r.flags&&r.flags.mld) acc.mld++;
          if(r.flags&&r.flags.xt) acc.xt++;
        }
      }
      take(spells, 63);
      take(lands, 99);
      const basicMap={W:'Plains',U:'Island',B:'Swamp',R:'Mountain',G:'Forest'};
      const basics= commander.id ? commander.id.split('').map(ch=>basicMap[ch]).filter(Boolean) : BASICS.slice();
      let bi=0;
      while(picks.length<99 && basics.length){
        const n=basics[bi%basics.length];
        picks.push({n, type:'Basic Land', price:0, tested:false, impact:null, value:null, i:null, basic:true});
        bi++;
      }
      window.LAST_LIST={commander:commander.name, bracket:br, mode, picks, acc, skipped, cap};
      renderRecs(picks, br, acc, skipped, cap);
    });
  }

  function renderRecs(picks, br, acc, skipped, cap){
    const spell=picks.filter(p=>!/land/i.test(p.type||'') && !p.basic);
    const land=picks.filter(p=>/land/i.test(p.type||'')||p.basic);
    const img=n=>'https://api.scryfall.com/cards/named?format=image&version=small&exact='+encodeURIComponent(n);
    const badge=r=>{
      const f=r.flags||{};
      const bits=[];
      if(f.gc) bits.push('game changer');
      if(f.mld) bits.push('mass land denial');
      if(f.xt) bits.push('extra turn');
      return bits.length?` · ${bits.join(', ')}`:'';
    };
    const row=r=>{
      const href=r.i!=null?'../#c/'+r.i:'https://scryfall.com/search?q='+encodeURIComponent('!"'+r.n+'"');
      const ext=r.i!=null?'':' target="_blank" rel="noopener"';
      const st=r.tested && r.impact!=null ? `impact ${pct(r.impact)} pts · ${r.games||'?'} games` : 'not tested yet';
      return `<div class="rec"><img loading="lazy" src="${img(r.n)}" alt="">
        <div class="body"><a href="${href}"${ext}><b>${esc(r.n)}</b></a>
        <div class="muted">${esc(r.type||'')} · ${usd(r.price)} · ${st}${r.inColl?' · in your collection':''}${badge(r)}</div></div></div>`;
    };
    const skipBits=[];
    if(skipped.gc) skipBits.push(skipped.gc+' game changer'+(skipped.gc===1?'':'s'));
    if(skipped.mld) skipBits.push(skipped.mld+' mass-land-denial cards');
    if(skipped.xt) skipBits.push(skipped.xt+' extra-turn cards');
    if(skipped.p9) skipBits.push(skipped.p9+' Power 9');
    const skipLine=skipBits.length?` Left out to stay in Bracket ${br}: ${skipBits.join(', ')}.`:'';
    const usedLine=`This list uses ${acc.gc} game changer${acc.gc===1?'':'s'}${acc.mld?`, ${acc.mld} mass-land-denial cards`:''}${acc.xt?`, ${acc.xt} extra-turn cards`:''} (Bracket ${br} allows ${cap.gc===0?'none':('up to '+cap.gc)}${cap.mld?'':'; no mass land denial'}${cap.xt?'':'; no extra turns'}).`;
    $('#recs').innerHTML = `<h3>The Deck Wizard recommendations</h3>
      <p class="muted">${esc(commander.name)} · Bracket ${br} · ${picks.length} cards including the commander you picked (shown in the export). ${spell.length} non-lands, ${land.length} lands. ${usedLine}${skipLine} The builder will not raise a list above the bracket you chose.</p>
      ${picks.slice(0,40).map(row).join('')}
      ${picks.length>40?`<p class="muted">Showing the first 40 of ${picks.length}. The full list is in the .txt export.</p>`:''}`;
  }

  $('#build').addEventListener('click', build);
  $('#txt').addEventListener('click', ()=>{
    const L=window.LAST_LIST; if(!L){alert('Build a list first.');return}
    const lines=['1 '+L.commander, `// Nerd Castle / The Deck Wizard  ·  Bracket ${L.bracket}  ·  ${L.mode}`];
    if(L.acc){
      lines.push(`// Game changers: ${L.acc.gc}  ·  mass land denial: ${L.acc.mld||0}  ·  extra turns: ${L.acc.xt||0}`);
    }
    const counts={};
    for(const p of L.picks){ counts[p.n]=(counts[p.n]||0)+1; }
    Object.keys(counts).sort().forEach(n=>lines.push(counts[n]+' '+n));
    const blob=new Blob([lines.join('\n')+'\n'],{type:'text/plain'});
    const a=document.createElement('a');
    a.href=URL.createObjectURL(blob);
    a.download=(L.commander.replace(/[^\w]+/g,'_')||'deck')+'.txt';
    a.click();
  });
})();
