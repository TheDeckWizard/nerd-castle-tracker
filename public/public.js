(function(){
  const $ = s => document.querySelector(s);
  const esc = s => String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  const usd = c => c==null?'–':'$'+(c/100).toFixed(c<1000?2:0);
  const pct = x => x==null?'–':((x>0?'+':'')+Number(x).toFixed(1));
  const P9 = new Set(["black lotus","mox pearl","mox sapphire","mox jet","mox ruby","mox emerald","ancestral recall","timetwister","time walk"]);
  const BASICS = ["Plains","Island","Swamp","Mountain","Forest"];
  let CAT=null, LISTS=null, mode='best', commander=null, collection=new Set();

  function loadCat(){
    if(CAT||loadCat._ing) return loadCat._ing;
    loadCat._ing = fetch('../carddb/catalog.json').then(r=>r.json()).then(d=>{CAT=d; return d;});
    return loadCat._ing;
  }
  fetch('../analytics/lists.json').then(r=>r.json()).then(L=>{
    LISTS=L;
    const Lst=L.lists||{};
    const card=(title,rows,fmt)=>{
      if(!rows||!rows.length) return `<article class="listcard"><h3>${esc(title)}</h3><p class="muted">No rows yet.</p></article>`;
      return `<article class="listcard"><h3>${esc(title)}</h3><ol>${rows.slice(0,10).map(r=>`<li><a href="${r.i!=null?'../#c/'+r.i:'../analytics/'}">${esc(r.n)}</a><em>${fmt(r)}</em></li>`).join('')}</ol></article>`;
    };
    $('#lists').innerHTML = `<h2>Top 10 from our testing</h2>
      <p class="muted">${esc(L.note||'Baseline games only.')}</p>
      <div class="lists">
        ${card('Highest impact', Lst.impact, r=>pct(r.impact)+' pts')}
        ${card('Best value', Lst.value, r=>Number(r.value).toFixed(1)+' / $')}
        ${card('In the most decks', Lst.most_decks, r=>r.decks+' decks')}
        ${card('Most often cast', Lst.most_casts, r=>(r.casts||0).toLocaleString())}
        ${card('Weekly impact risers', Lst.weekly_up, r=>pct(r.delta)+' pts')}
        ${card('Weekly impact fallers', Lst.weekly_down, r=>pct(r.delta)+' pts')}
      </div>`;
  }).catch(()=>{$('#lists').innerHTML='<p class="muted">Top lists will appear once analytics lists.json is on this publish.</p>'});

  const statsByName=()=>{
    const m={};
    if(!LISTS) return m;
    for(const key of Object.keys(LISTS.lists||{})){
      for(const r of (LISTS.lists[key]||[])){ if(r.n) m[r.n.toLowerCase()]=Object.assign(m[r.n.toLowerCase()]||{}, r); }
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
    loadCat().then(cat=>{
      const st=statsByName();
      const pool=[];
      for(const c of cat){
        const name=c[0]; if(!name) continue;
        if(name.toLowerCase()===commander.name.toLowerCase()) continue;
        if(P9.has(name.toLowerCase()) || c[8]) continue;
        if(!legal(c)) continue;
        if(/basic land/i.test(c[1]||'') && !/^Plains$|^Island$|^Swamp$|^Mountain$|^Forest$|^Wastes$/.test(name)) {
          // keep basics; other lands ok
        }
        if(!within(ident(c), commander.id)) continue;
        const s=st[name.toLowerCase()]||{};
        const rec={
          n:name, type:c[1], cmc:c[2], id:ident(c),
          price:price(c), i:c[14],
          impact:s.impact!=null?s.impact:c[12],
          value:s.value!=null?s.value:c[13],
          games:s.games!=null?s.games:c[10],
          decks:s.decks!=null?s.decks:c[9],
          tested:c[14]!=null || (c[10]||0)>0,
          inColl:collection.has(name.toLowerCase())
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
      function take(list, n){
        for(const r of list){
          if(picks.length>=n) break;
          const k=r.n.toLowerCase(); if(used.has(k)) continue;
          used.add(k); picks.push(r);
        }
      }
      take(spells, 63);
      take(lands, 99);
      // fill remaining with basics suggested by color identity
      const basicMap={W:'Plains',U:'Island',B:'Swamp',R:'Mountain',G:'Forest'};
      const basics= commander.id ? commander.id.split('').map(ch=>basicMap[ch]).filter(Boolean) : BASICS.slice();
      let bi=0;
      while(picks.length<99 && basics.length){
        const n=basics[bi%basics.length];
        picks.push({n, type:'Basic Land', price:0, tested:false, impact:null, value:null, i:null, basic:true});
        bi++;
      }
      window.LAST_LIST={commander:commander.name, bracket:br, mode, picks};
      renderRecs(picks, br);
    });
  }

  function renderRecs(picks, br){
    const spell=picks.filter(p=>!/land/i.test(p.type||'') && !p.basic);
    const land=picks.filter(p=>/land/i.test(p.type||'')||p.basic);
    const img=n=>'https://api.scryfall.com/cards/named?format=image&version=small&exact='+encodeURIComponent(n);
    const row=r=>{
      const href=r.i!=null?'../#c/'+r.i:'https://scryfall.com/search?q='+encodeURIComponent('!"'+r.n+'"');
      const ext=r.i!=null?'':' target="_blank" rel="noopener"';
      const st=r.tested && r.impact!=null ? `impact ${pct(r.impact)} pts · ${r.games||'?'} games` : 'not tested yet';
      return `<div class="rec"><img loading="lazy" src="${img(r.n)}" alt="">
        <div class="body"><a href="${href}"${ext}><b>${esc(r.n)}</b></a>
        <div class="muted">${esc(r.type||'')} · ${usd(r.price)} · ${st}${r.inColl?' · in your collection':''}</div></div></div>`;
    };
    $('#recs').innerHTML = `<h3>The Deck Wizard recommendations</h3>
      <p class="muted">${esc(commander.name)} · Bracket ${br} · ${picks.length} cards including the commander you picked (shown in the export). ${spell.length} non-lands, ${land.length} lands. Game-changer filtering is still limited in this first version; review the list before you play it at a bracket.</p>
      ${picks.slice(0,40).map(row).join('')}
      ${picks.length>40?`<p class="muted">Showing the first 40 of ${picks.length}. The full list is in the .txt export.</p>`:''}`;
  }

  $('#build').addEventListener('click', build);
  $('#txt').addEventListener('click', ()=>{
    const L=window.LAST_LIST; if(!L){alert('Build a list first.');return}
    const lines=['1 '+L.commander, `// Nerd Castle / The Deck Wizard  ·  Bracket ${L.bracket}  ·  ${L.mode}`];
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
