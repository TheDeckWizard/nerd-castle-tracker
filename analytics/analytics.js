(function(){
  const $ = s => document.querySelector(s);
  const esc = s => String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  const pct = x => x==null?'–':((x>0?'+':'')+Number(x).toFixed(1));
  const usd = c => c==null?'–':'$'+(c/100).toFixed(c<1000?2:0);
  const href = r => r.i!=null ? '../#c/'+r.i : (r.n ? 'https://scryfall.com/search?q='+encodeURIComponent('!"'+r.n+'"') : '#');
  const ext = r => r.i==null ? ' target="_blank" rel="noopener"' : '';

  function listCard(title, rows, fmt){
    if(!rows||!rows.length) return `<article class="listcard"><h3>${esc(title)}</h3><p class="muted">No rows yet.</p></article>`;
    return `<article class="listcard"><h3>${esc(title)}</h3><ol>${rows.map(r=>`<li><a href="${href(r)}"${ext(r)}>${esc(r.n)}</a><em>${fmt(r)}</em></li>`).join('')}</ol></article>`;
  }

  function plainCard(title, rows, fmt){
    if(!rows||!rows.length) return `<article class="listcard"><h3>${esc(title)}</h3><p class="muted">No rows yet.</p></article>`;
    return `<article class="listcard"><h3>${esc(title)}</h3><ol>${rows.slice(0,10).map(r=>`<li><span>${esc(r.n)}</span><em>${fmt(r)}</em></li>`).join('')}</ol></article>`;
  }
  const hidNote = n => n>0 ? `<small class="muted">${n} decks under 100 games hidden</small>` : '';
  const withNote = (h,n) => h.replace(/<\/article>\s*$/, hidNote(n)+'</article>');
  function deckCard(title, rows, hid){
    return withNote(plainCard(title, rows, r=>r.wr+'% · '+(r.games||0).toLocaleString()+' games'), hid);
  }
  function render(L){
    $('#upd').textContent = 'Updated '+(L.generated||'').replace('T',' ').slice(0,22)+' ET';
    const Lst = L.lists||{}, H = L.hidden||{};
    $('#lists').innerHTML = `<h2>Top 20 lists</h2>
      <p class="muted">${esc(L.note||'')}</p>
      <div class="lists">
        ${listCard('Highest impact (baseline)', Lst.impact, r=>pct(r.impact)+' pts')}
        ${listCard('Best value (pts / $)', Lst.value, r=>Number(r.value).toFixed(1)+' · '+usd(r.price))}
        ${listCard('In the most decks', Lst.most_decks, r=>r.decks+' decks')}
        ${listCard('Most often cast', Lst.most_casts, r=>(r.casts||0).toLocaleString()+' casts')}
        ${listCard('Priciest tested cards', Lst.priciest, r=>usd(r.price))}
        ${listCard('Weekly impact risers', Lst.weekly_up, r=>pct(r.delta)+' pts')}
        ${listCard('Weekly impact fallers', Lst.weekly_down, r=>pct(r.delta)+' pts')}
        ${listCard('Price risers', Lst.price_up, r=>pct(r.pct)+'% · '+usd(r.price))}
        ${listCard('Price fallers', Lst.price_down, r=>pct(r.pct)+'% · '+usd(r.price))}
      </div>
      <h2>Top 10 decks (all tested decks)</h2>
      <p class="muted">${esc(L.deck_rule||'')}</p>
      <div class="lists">
        ${deckCard('Most tested decks', Lst.decks_games, H.decks_games)}
        ${deckCard('Highest win rate', Lst.decks_wr, H.decks_wr)}
        ${Object.keys(Lst.decks_by_bracket||{}).sort((a,b)=>parseFloat(a)-parseFloat(b)).map(b=>deckCard('Bracket '+b, Lst.decks_by_bracket[b], (H.decks_by_bracket||{})[b])).join('')}
      </div>
      <h2>Top 10 by color identity</h2>
      <div class="lists">
        ${plainCard('Color identities by win rate', Lst.color_identity, r=>r.wr+'% · '+r.decks+' decks · '+(r.games||0).toLocaleString()+' games')}
        ${plainCard('Most tested color identities', Lst.color_identity_games, r=>(r.games||0).toLocaleString()+' games · '+r.decks+' decks')}
        ${Object.keys(Lst.decks_by_ci||{}).map(ci=>deckCard('Best '+ci+' decks', Lst.decks_by_ci[ci], (H.decks_by_ci||{})[ci])).join('')}
      </div>
      <h2>Same-bracket vs mixed-bracket games</h2>
      <p class="muted">Every game is tagged with all four seats' brackets. The two lanes are separate win rates and are never combined. Games so far: ${esc(Object.entries(L.bracket_mix_games||{}).map(([k,v])=>k+' '+Number(v).toLocaleString()).join(' · ')||'–')}.</p>
      <div class="lists">${withNote(plainCard('Decks with both lanes (50+ counted games each)', Lst.bracket_lanes, r=>'same '+r.same_wr+'% ('+r.same_games+') · mixed '+r.mixed_wr+'% ('+r.mixed_games+')'), H.bracket_lanes)}</div>`;
    const src = L.sources||{};
    $('#src').innerHTML = `Sources: ${esc(src.testing||'our testing')} · prices: ${esc(src.prices||'')} · ${esc(src.scryfall||'')} · EDHREC: ${esc(src.edhrec||'not included')}. ${L.n_tested||0} tested cards, ${L.n_owned||0} owned in the tested set.`;
  }

  fetch('lists.json').then(r=>r.json()).then(render).catch(()=>{
    $('#lists').innerHTML = '<p>Could not load analytics lists yet. They refresh with the tracker publish.</p>';
  });

  // Lazy-load the existing 35k-card catalog only when the user searches.
  let CAT=null, loading=false;
  const q = $('#q'), out=$('#results');
  function row(c){
    // catalog: [name, type, cmc, colors, legal, usd, ck, owned, p9, decks, games, casts, impact, value, card_idx, shard, pos, id, tags]
    const name=c[0], typ=c[1], ck=c[6]??c[5], tested=c[14]!=null, idx=c[14];
    const href = tested? '../#c/'+idx : (c[17]? 'https://scryfall.com/card/'+encodeURIComponent(c[17]) : 'https://scryfall.com/search?q='+encodeURIComponent('!"'+name+'"'));
    const tag = tested?'':'<span class="tag no">not tested yet</span>';
    const meta = [typ, tested && c[10]? c[10]+' games':'', ck!=null?usd(ck):''].filter(Boolean).join(' · ');
    return `<a href="${href}"${tested?'':' target="_blank" rel="noopener"'}><span><b>${esc(name)}</b> ${tag}<small class="muted"> ${esc(meta)}</small></span></a>`;
  }
  function search(){
    const s=(q.value||'').trim().toLowerCase();
    if(!s){out.innerHTML='';return}
    if(!CAT){
      if(loading) return;
      loading=true; out.innerHTML='<p class="muted">Loading the card catalog…</p>';
      fetch('../carddb/catalog.json').then(r=>r.json()).then(d=>{CAT=d;loading=false;search()}).catch(()=>{loading=false;out.innerHTML='<p class="muted">Catalog is not on this publish yet.</p>'});
      return;
    }
    const hits=[];
    for(const c of CAT){
      const blob=(c[0]+' '+(c[1]||'')+' '+((c[18]||[]).join?c[18].join(' '):'')).toLowerCase();
      if(blob.includes(s)){hits.push(c);if(hits.length>=40)break}
    }
    out.innerHTML = hits.length? hits.map(row).join('') : '<p class="muted">No cards match.</p>';
  }
  let t=null;
  q.addEventListener('input',()=>{clearTimeout(t);t=setTimeout(search,160)});
})();
