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
    loadCat._ing = fetch('catalog.json').then(r=>r.json()).then(d=>{CAT=d; return d;});
    return loadCat._ing;
  }
  let LANDC=null;
  function loadLandColors(){
    if(LANDC||loadLandColors._ing) return loadLandColors._ing;
    loadLandColors._ing = fetch('land-colors.json').then(r=>r.json()).then(d=>{LANDC=(d&&d.lands)||{}; return LANDC;})
      .catch(()=>{LANDC=null; return null;});
    return loadLandColors._ing;
  }
  function loadFlags(){
    if(FLAGS||loadFlags._ing) return loadFlags._ing;
    loadFlags._ing = fetch('bracket-flags.json').then(r=>r.json()).then(d=>{FLAGS=d; return d;})
      .catch(()=>{FLAGS={game_changers:[],mass_land_denial:[],extra_turns:[],rules:{}}; return FLAGS;});
    return loadFlags._ing;
  }

  const cardList0=(title,rows,fmt)=>{
    if(!rows||!rows.length) return `<article class="listcard"><h3>${esc(title)}</h3><p class="muted">No rows yet.</p></article>`;
    const href = r => 'https://scryfall.com/search?q='+encodeURIComponent('!"'+(r.n||'')+'"');
    return `<article class="listcard"><h3>${esc(title)}</h3><ol>${rows.slice(0,10).map(r=>`<li>${r.decks!=null&&r.wins!=null&&!r.typ?`<span>${esc(r.n)}</span>`:`<a href="${href(r)}" target="_blank" rel="noopener">${esc(r.n)}</a>`}<em>${fmt(r)}</em></li>`).join('')}</ol></article>`;
  };
  const deckList0=(title,rows)=>{
    if(!rows||!rows.length) return `<article class="listcard"><h3>${esc(title)}</h3><p class="muted">No rows yet.</p></article>`;
    return `<article class="listcard"><h3>${esc(title)}</h3><ol>${rows.slice(0,10).map(r=>`<li><span>${esc(r.n)}<small class="muted"> ${esc(r.typ||'')} · B${esc(r.bracket)} · ${esc(r.ci||'')}</small></span><em>${r.wr}% · ${(r.games||0).toLocaleString()} games</em></li>`).join('')}</ol></article>`;
  };
  const _hn=n=>n>0?`<small class="muted">${n} decks under 100 games hidden</small>`:'';
  const _wn=(h,n)=>h.replace(/<\/article>\s*$/, _hn(n)+'</article>');
  const cardList=(t,r,f,n)=>_wn(cardList0(t,r,f),n);
  const deckList=(t,r,n)=>_wn(deckList0(t,r),n);
  const wr = r => r.wr!=null ? `${r.wr}% · ${r.games} games` : `${r.games||0} games`;

  function renderLists(L){
    const Lst=L.lists||{}, H=L.hidden||{};
    const cats=Lst.by_category||{};
    const catBlocks=CAT_ORDER.filter(k=>cats[k]&&cats[k].length).map(k=>
      cardList(k[0].toUpperCase()+k.slice(1), cats[k], r=>pct(r.impact)+' pts')
    ).join('');
    const brBlocks=Object.keys(Lst.commanders_by_bracket||{}).sort((a,b)=>parseFloat(a)-parseFloat(b)).map(b=>
      cardList('Bracket '+b, Lst.commanders_by_bracket[b], wr, (H.commanders_by_bracket||{})[b])
    ).join('');
    const famBlocks=Object.keys(Lst.commanders_by_family||{}).sort().map(f=>
      cardList(f, Lst.commanders_by_family[f], r=>`${r.games} games · `+wr(r), (H.commanders_by_family||{})[f])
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
        ${cardList('Priciest tested cards', Lst.priciest, r=>usd(r.price))}
        ${cardList('Price risers', Lst.price_up, r=>pct(r.pct)+'% · '+usd(r.price))}
        ${cardList('Price fallers', Lst.price_down, r=>pct(r.pct)+'% · '+usd(r.price))}
      </div>
      <p class="muted">${L.price_base?('Price risers and fallers compare Card Kingdom prices with '+esc(String(L.price_base).slice(0,10))+'.'):'Price risers and fallers appear once a week-old price snapshot exists.'}</p>
      <details class="split" open>
        <summary>Top decks from all our testing</summary>
        <p class="muted">${esc(L.deck_rule||'')}</p>
        <div class="lists">
          ${deckList('Most tested decks', Lst.decks_games, H.decks_games)}
          ${deckList('Highest win rate', Lst.decks_wr, H.decks_wr)}
        </div>
        <h3 class="subhead">By bracket</h3>
        <div class="lists">${Object.keys(Lst.decks_by_bracket||{}).sort((a,b)=>parseFloat(a)-parseFloat(b)).map(b=>deckList('Bracket '+b, Lst.decks_by_bracket[b], (H.decks_by_bracket||{})[b])).join('')||'<p class="muted">No bracket splits yet.</p>'}</div>
        <h3 class="subhead">By color identity</h3>
        <div class="lists">
          ${cardList('Color identities by win rate', Lst.color_identity, r=>`${r.wr}% · ${r.decks} decks · ${(r.games||0).toLocaleString()} games`)}
          ${cardList('Most tested color identities', Lst.color_identity_games, r=>`${(r.games||0).toLocaleString()} games · ${r.decks} decks`)}
          ${Object.keys(Lst.decks_by_ci||{}).map(ci=>deckList('Best '+ci+' decks', Lst.decks_by_ci[ci], (H.decks_by_ci||{})[ci])).join('')}
        </div>
      </details>
      <details class="split" open>
        <summary>Top cards by category</summary>
        <p class="muted">Highest-impact baseline cards in each role we already tag on the tracker (30+ games). Timeouts and crashes are excluded.</p>
        <div class="lists">${catBlocks||'<p class="muted">Category lists will appear on the next data refresh.</p>'}</div>
      </details>
      <details class="split" open>
        <summary>Our active commanders</summary>
        <p class="muted">Official Nerd Castle commanders only. Counted baseline games; variant copies, frozen lists, and other players' decks are left out.</p>
        <div class="lists">
          ${cardList('Most tested', Lst.commanders_games, wr, H.commanders_games)}
          ${cardList('Highest win rate (200+ games)', Lst.commanders_wr, wr, H.commanders_wr)}
        </div>
        <h3 class="subhead">By bracket</h3>
        <div class="lists">${brBlocks||'<p class="muted">No commander bracket splits yet.</p>'}</div>
        <h3 class="subhead">By archetype</h3>
        <div class="lists">${famBlocks||'<p class="muted">No archetype splits yet.</p>'}</div>
      </details>`;
  }

  Promise.all([
    fetch('lists.json').then(r=>r.json()).catch(()=>null),
    loadFlags()
  ]).then(([L])=>{
    if(!L){ $('#lists').innerHTML='<p class="muted">Top lists will appear once the public data file is on this publish.</p>'; return; }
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
  const isCmdr = c => c[4]!==0 && /legendary/i.test(c[1]||'') && /creature/i.test(String(c[1]||'').split('//')[0]);
  const ident = c => String(c[3]||'');
  const price = c => c[6]!=null?c[6]:c[5];
  const legal = c => c[4]!==0;
  // Color identity: every color of the card must be in the commander's identity.
  // A colorless commander ('') only allows colorless cards.
  const within = (cardId, cmdrId) => {
    cmdrId = cmdrId||'';
    for(const ch of (cardId||'')){ if(cmdrId.indexOf(ch)<0) return false; }
    return true;
  };
  // Item 43 (2026-11-30): a land may not produce or fetch a color outside the
  // commander's identity. Uses land-colors.json [produces, fetches, flag].
  // 'cmdr' (Command Tower style) and 'self' (Reflecting Pool style) only make
  // colors already in the deck; 'any' lands are only allowed in 5-color decks.
  // A land with no color data is left out rather than guessed.
  const landOK = (name, cmdrId) => {
    if(!LANDC) return false;
    const info = LANDC[name]; if(!info) return false;
    cmdrId = cmdrId||'';
    const [prod, fetch, flag] = info;
    if(flag==='cmdr' || flag==='self') return within(fetch||'', cmdrId);
    if(flag==='any') return ['W','U','B','R','G'].every(ch=>cmdrId.indexOf(ch)>=0);
    return within(prod||'', cmdrId) && within(fetch||'', cmdrId);
  };
  // Land counts (Nerd Castle build rule): mono 35, two colors 35 with 14+ basics,
  // three colors 38 with 15+ basics, four or five colors 40 with 20+ basics.
  const landPlan = id => {
    const n=(id||'').length;
    if(n<=1) return {lands:35, basics:20};  // builder rule: mono/colorless keep 20+ basics
    if(n===2) return {lands:35, basics:14};
    if(n===3) return {lands:38, basics:15};
    return {lands:40, basics:20};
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
    Promise.all([loadCat(), loadFlags(), loadLandColors()]).then(([cat])=>{
      if(!LANDC){ $('#recs').innerHTML='<div class="notice">Land color data did not load, so the builder cannot check lands against the commander\'s colors. Try again after the next refresh.</div>'; window.LAST_LIST=null; return; }
      const cap=rulesFor(br);
      const cmdrFlags=classifyName(commander.name);
      if(wouldRaise(cmdrFlags, {gc:0}, cap)){
        const why=wouldRaise(cmdrFlags, {gc:0}, cap);
        const suggest=cmdrFlags.gc ? Math.max(br, 3) : (cmdrFlags.mld||cmdrFlags.xt)?4:br;
        $('#recs').innerHTML=`<div class="notice"><b>${esc(commander.name)}</b> itself is not allowed in Bracket ${br} (${esc(why)}). Choose Bracket ${suggest} or higher if you want to build around this commander. The builder will not raise a list above the bracket you pick.</div>`;
        window.LAST_LIST=null;
        return;
      }
      const cid=commander.id||'';
      const st=statsByName();
      const pool=[];
      let skipped={gc:0, mld:0, xt:0, p9:0, other:0, land:0};
      for(const c of cat){
        const name=c[0]; if(!name) continue;
        if(name.toLowerCase()===commander.name.toLowerCase()) continue;
        if(c[8] || P9.has(name.toLowerCase())){ skipped.p9++; continue; }
        if(!legal(c)) continue;
        if(!within(ident(c), cid)) continue;
        const isLand=/\bland\b/i.test(String(c[1]||'').split('//')[0]);  // front face; spell//land MDFCs count as spells
        if(/basic/i.test(c[1]||'') && isLand) continue;  // basics are added below by color
        if(isLand && !landOK(name, cid)){ skipped.land++; continue; }
        const flags=classifyName(name);
        if(flags.mld && !cap.mld){ skipped.mld++; continue; }
        if(flags.xt && !cap.xt){ skipped.xt++; continue; }
        if(flags.gc && cap.gc===0){ skipped.gc++; continue; }
        const s=st[name.toLowerCase()]||{};
        const games=s.games!=null?s.games:c[10];
        const rec={
          n:name, type:c[1], cmc:c[2], id:ident(c),
          price:price(c), i:c[14],
          impact:s.impact!=null?s.impact:c[12],
          value:s.value!=null?s.value:c[13],
          games, decks:s.decks!=null?s.decks:c[9],
          tested:c[14]!=null || (c[10]||0)>0,
          tagged:(c[18]||[]).length>0,
          inColl:collection.has(name.toLowerCase()),
          land:isLand,
          flags
        };
        if(mode==='collection' && !rec.inColl) continue;
        pool.push(rec);
      }
      // Ranking tiers: 0 = tested with positive impact, 1 = not enough data yet,
      // 2 = tested with negative impact (known underperformer, only as a last resort).
      const tier = r => (r.impact!=null && (r.games||0)>=30) ? (r.impact>0?0:2) : 1;
      const cents = r => Math.max(r.price||0, 25);
      pool.sort((a,b)=>{
        const ta=tier(a), tb=tier(b);
        if(ta!==tb) return ta-tb;
        if(mode==='price'){
          if(ta===0){
            const va=a.value!=null?a.value:a.impact/(cents(a)/100), vb=b.value!=null?b.value:b.impact/(cents(b)/100);
            if(vb!==va) return vb-va;
          }
          if(a.tagged!==b.tagged) return a.tagged?-1:1;
          if((a.price||9e9)!==(b.price||9e9)) return (a.price||9e9)-(b.price||9e9);
          return (b.decks||0)-(a.decks||0);
        }
        if(ta===0 || ta===2){ if(b.impact!==a.impact) return b.impact-a.impact; }
        if((b.decks||0)!==(a.decks||0)) return (b.decks||0)-(a.decks||0);
        if(a.tagged!==b.tagged) return a.tagged?-1:1;
        return (a.price||9e9)-(b.price||9e9);
      });
      const lands=[], spells=[];
      for(const r of pool){ (r.land?lands:spells).push(r); }
      const plan=landPlan(cid);
      const picks=[], used=new Set();
      const acc={gc: cmdrFlags.gc?1:0, mld:0, xt:0};
      function take(list, n){
        let got=0;
        for(const r of list){
          if(got>=n) break;
          const k=r.n.toLowerCase(); if(used.has(k)) continue;
          const why=wouldRaise(r.flags||{}, acc, cap);
          if(why){ if((r.flags||{}).gc) skipped.gc++; continue; }
          used.add(k); picks.push(r); got++;
          if(r.flags&&r.flags.gc) acc.gc++;
          if(r.flags&&r.flags.mld) acc.mld++;
          if(r.flags&&r.flags.xt) acc.xt++;
        }
        return got;
      }
      const nSpells=99-plan.lands;
      take(spells, nSpells);
      // Nonbasic lands: lands have no cast impact, so they are ranked by how many of
      // our tested decks run them (10+ decks), most-played first. Untested lands are
      // left to basics. At most 5 lands that only make colorless mana. In "Best for
      // the price" lands over $20 are skipped.
      const LC2=LANDC||{};
      let cl=0;
      const landPool=lands.filter(r=>(r.decks||0)>=10 && !(mode==='price' && (r.price||0)>2000))
        .sort((a,b)=>(b.decks||0)-(a.decks||0))
        .filter(r=>{ const i=LC2[r.n]||['','','']; const colorless=!i[0]&&!i[1]&&!i[2]; if(colorless){ if(cl>=5) return false; cl++; } return true; });
      take(landPool, plan.lands-plan.basics);
      const basicMap={W:'Plains',U:'Island',B:'Swamp',R:'Mountain',G:'Forest'};
      const basics = cid ? cid.split('').map(ch=>basicMap[ch]).filter(Boolean) : ['Wastes'];
      let bi=0;
      const landTarget = (99-picks.length) - Math.max(0, nSpells - picks.filter(p=>!p.land).length);
      let nb=0;
      while(picks.length<99 && basics.length && nb<landTarget){
        nb++;
        const n=basics[bi%basics.length];
        picks.push({n, type:'Basic Land', price:0, tested:false, impact:null, value:null, i:null, basic:true, land:true});
        bi++;
      }
      skipped.short = 99-picks.length;
      window.LAST_LIST={commander:commander.name, bracket:br, mode, picks, acc, skipped, cap};
      renderRecs(picks, br, acc, skipped, cap);
    });
  }

  function renderRecs(picks, br, acc, skipped, cap){
    const spell=picks.filter(p=>!p.land && !p.basic);
    const land=picks.filter(p=>p.land||p.basic);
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
      const href='https://scryfall.com/search?q='+encodeURIComponent('!"'+r.n+'"');
      const ext=' target="_blank" rel="noopener"';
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
    const shortLine=skipped.short>0?` Only ${99-skipped.short} cards fit from your collection with these rules; the list is ${skipped.short} cards short of 100. Add more cards to your paste or pick another mode.`:'';
    const landLine=skipped.land?` ${skipped.land} lands were left out because they can make or fetch a color outside ${esc(commander.name)}'s color identity.`:'';
    const skipLine=skipBits.length?` Left out to stay in Bracket ${br}: ${skipBits.join(', ')}.`:'';
    const usedLine=`This list uses ${acc.gc} game changer${acc.gc===1?'':'s'}${acc.mld?`, ${acc.mld} mass-land-denial cards`:''}${acc.xt?`, ${acc.xt} extra-turn cards`:''} (Bracket ${br} allows ${cap.gc===0?'none':('up to '+cap.gc)}${cap.mld?'':'; no mass land denial'}${cap.xt?'':'; no extra turns'}).`;
    $('#recs').innerHTML = `<h3>The Deck Wizard recommendations</h3>
      <p class="muted">${esc(commander.name)} · Bracket ${br} · ${picks.length} cards including the commander you picked (shown in the export). ${spell.length} non-lands, ${land.length} lands. ${usedLine}${skipLine} The builder will not raise a list above the bracket you chose.${landLine} Cards with a negative tested impact are only used if nothing better fits.${shortLine}</p>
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
