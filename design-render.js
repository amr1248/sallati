(() => {
  const selectors={hero:'.hero-banner',features:'.feats',bundle:'#bundles',products:'#products',order:'main > .order'};
  const themes=['green','berry','sand','night','paper','juice','cinema','sticker','numerals','signage','museum','type'],fonts=['classic','simple'],cards=['normal','large','compact'];
  // The night theme carries a ticker strip under the hero. Its words are the shop's own feature
  // headings, so the strip never introduces copy the owner did not write.
  function nightTicker(){
    const hero=document.querySelector('.hero-banner');
    if(!hero||document.querySelector('.night-ticker'))return;
    const items=[].map.call(document.querySelectorAll('.feats .feat-h b'),el=>el.textContent.trim()).filter(Boolean);
    if(!items.length)return;
    const line=items.map(t=>t+' ✦').join(' ');
    const box=document.createElement('div');
    box.className='night-ticker';
    box.setAttribute('aria-hidden','true');
    const track=document.createElement('div');
    track.className='night-ticker-track';
    for(let i=0;i<2;i++){const span=document.createElement('span');span.textContent=line;track.append(span);}
    box.append(track);
    hero.after(box);
  }
  // The price number is the loud part of a night card; wrap the digits, never the words.
  function nightPrices(){
    [].forEach.call(document.querySelectorAll('.card .from'),el=>{
      if(el.querySelector('.night-num'))return;
      el.innerHTML=el.innerHTML.replace(/([0-9٠-٩][0-9٠-٩.,]*)/g,'<b class="night-num">$1</b>');
    });
  }
  function apply(d){
    const root=document.documentElement;
    for(const [key,valid] of Object.entries({theme:themes,font:fonts,cards:cards})) {if(valid.includes(d[key]))root.dataset['design'+key[0].toUpperCase()+key.slice(1)]=d[key];}
    const hero=document.querySelector('.hero-img');if(hero&&d.hero&&/^data:image\/(jpeg|webp|png);base64,/.test(d.hero)){hero.src=d.hero;const hv=document.getElementById('heroVideo');if(hv)hv.poster=d.hero;}const hv2=document.getElementById('heroVideo');if(hv2&&d.heroVideo&&hv2.getAttribute('src')!==d.heroVideo){hv2.src=d.heroVideo;hv2.muted=true;hv2.load();var kick=function(){var pr=hv2.play();if(pr&&pr.catch)pr.catch(function(){});};hv2.addEventListener('canplay',kick,{once:true});hv2.addEventListener('loadeddata',kick,{once:true});kick();}
    if(Array.isArray(d.order)&&d.order.join()!==Object.keys(selectors).join()&&d.order.length===5&&new Set(d.order).size===5&&d.order.every(k=>Object.hasOwn(selectors,k))){
      const main=document.querySelector('main');if(main){for(const k of d.order){const section=main.querySelector(selectors[k]);if(section)main.append(section);}}
    }
    if(d.theme==='night'||d.theme==='sticker'||d.theme==='signage')nightTicker();
    if(d.theme==='night'||d.theme==='numerals')nightPrices();
  }
  fetch('/api/home-design',{cache:'no-store'}).then(r=>r.ok?r.json():null).then(d=>{if(d)apply(d);}).catch(()=>{});
})();
