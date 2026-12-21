/* Owner order email: four tries with a growing gap, and the payload is kept in this browser
   until one of them succeeds, so a dropped connection, an ad blocker or a web3forms outage
   does not lose the order email. Leftover payloads are retried on the next visit. */
var SALLATI_MAIL = (function(){
  var KEY = 'sallati_mailq_v1';
  var WAIT = [0, 2000, 6000, 15000];
  function load(){
    try{ var q = JSON.parse(localStorage.getItem(KEY) || '[]'); return (q && q.length) ? q : []; }catch(e){ return []; }
  }
  function save(q){
    try{ if(q && q.length) localStorage.setItem(KEY, JSON.stringify(q)); else localStorage.removeItem(KEY); }catch(e){}
  }
  function add(p){
    try{
      var q = load(), out = [], dup = false;
      for(var i=0;i<q.length;i++){ if(q[i] && q[i].subject === p.subject){ dup = true; } else { out.push(q[i]); } }
      if(!dup) out.push(p);
      while(out.length > 20) out.shift();
      save(out);
    }catch(e){}
  }
  function drop(p){
    try{
      var q = load(), out = [];
      for(var i=0;i<q.length;i++){ if(!(q[i] && q[i].subject === p.subject)) out.push(q[i]); }
      save(out);
    }catch(e){}
  }
  function post(p, keepalive){
    return fetch('https://api.web3forms.com/submit', {
      method:'POST',
      keepalive: !!keepalive,
      headers:{ 'Content-Type':'application/json', 'Accept':'application/json' },
      body: JSON.stringify(p)
    }).then(function(r){ return r.ok ? r.json().catch(function(){ return null; }) : null; })
      .then(function(j){ return !!(j && j.success !== false); })
      .catch(function(){ return false; });
  }
  function send(p, attempt){
    attempt = attempt || 0;
    return post(p, attempt === 0).then(function(ok){
      if(ok){ drop(p); return true; }
      if(attempt + 1 >= WAIT.length) return false;
      return new Promise(function(res){ setTimeout(res, WAIT[attempt + 1]); }).then(function(){ return send(p, attempt + 1); });
    });
  }
  function flush(){
    var q = load();
    for(var i=0;i<q.length && i<3;i++){
      (function(p, k){ setTimeout(function(){ send(p, 0); }, k * 1500); })(q[i], i);
    }
  }
  return { add:add, send:send, flush:flush, load:load };
})();

(function(){
  var S = window.SALLATI;
  if(!S) return;
  var KEY = 'sallati_cart_v1', CUR = S.CUR, PHONE = S.PHONE, FEE = S.DELIVERY_FEE;
  var FEES = S.GOV_FEES || {};
  // قواعد البيع بقت جاية من مخزن اللوحة (window.SALLATI_RULES)، والقيم دي احتياطي لو النداء فشل
  var RULES = (window.SALLATI_RULES && typeof window.SALLATI_RULES === 'object') ? window.SALLATI_RULES : {};
  function ruleNum(v, d){ var n = Number(v); return (isFinite(n) && n >= 0) ? n : d; }
  var FREE_OVER = ruleNum(RULES.freeOver, 900);   // goods-only subtotal at which delivery is free
  var DISCOUNT_CODE = (typeof RULES.discountCode === 'string' && RULES.discountCode) ? RULES.discountCode.toUpperCase() : 'WELCOME10';
  var DISCOUNT_PCT = ruleNum(RULES.discountPct, 10), DISCOUNT_MIN = ruleNum(RULES.discountMin, 500);   // first-order code: goods only, minimum goods
  var discountOn = false;
  // sizes hidden from the storefront (currently the 100 g one); cart lines that carry them are dropped
  var HIDDEN = S.HIDDEN_SIZES || [];
  function hiddenSize(s){ return !!s && HIDDEN.indexOf(s.label) >= 0; }
  // a cart line remembers the size label as well as its position, so a catalog edit
  // (a size added, removed or reordered) never makes a saved cart disappear
  function sizeIndex(p, l){
    if(l && typeof l.label === 'string'){
      for(var i=0;i<p.sizes.length;i++){ if(p.sizes[i].label === l.label) return i; }
    }
    var k = (l && typeof l.size === 'number') ? l.size : -1;
    return (k >= 0 && k < p.sizes.length) ? k : -1;
  }
  function hiddenLine(l){
    for(var i=0;i<S.PRODUCTS.length;i++){ if(S.PRODUCTS[i].id===l.id){ var k = sizeIndex(S.PRODUCTS[i], l); return k < 0 ? false : hiddenSize(S.PRODUCTS[i].sizes[k]); } }
    return false;
  }
  function feeFor(g){ if(!g) return null; if(!Object.prototype.hasOwnProperty.call(FEES, g)) return null; var v = FEES[g]; return typeof v === 'number' ? v : null; }
  function daysFor(g){ var f = feeFor(g); if(f === null || f === 0) return ''; var D = S.GOV_DAYS || {}; return D[g] || S.GOV_DAYS_OTHER || ''; }
  var NOTE = '';
  var STOCK = null;
  function stockState(id, size){ if(!STOCK || !STOCK[id]) return 'in'; return STOCK[id][String(size)] || 'in'; }
  function loadStock(cb){
    var API = (window.SALLATI && window.SALLATI.TRACK_API) || '';
    function done(j){ STOCK = (j && j.items) || {}; if(cb) cb(); }
    if(API){
      var cbn = 'sallatiStock' + Math.floor(Math.random() * 1e9);
      var s = document.createElement('script');
      var tm = setTimeout(function(){ clean(); done(null); }, 8000);
      function clean(){ clearTimeout(tm); try{ delete window[cbn]; }catch(e){ window[cbn] = null; } if(s.parentNode) s.parentNode.removeChild(s); }
      window[cbn] = function(d){ clean(); done(d); };
      s.onerror = function(){ clean(); done(null); };
      s.src = API + (API.indexOf('?') >= 0 ? '&' : '?') + 'stock=1&callback=' + cbn;
      document.head.appendChild(s);
      return;
    }
    fetch('/stock.json', { cache:'no-store' }).then(function(r){ return r.json(); }).then(function(j){
      done(j);
    }).catch(function(){ done(null); });
  }

  function load(){
    try{ var v = JSON.parse(localStorage.getItem(KEY) || '[]');
      if(!Array.isArray(v)) return [];
      var kept = v.filter(function(l){ return l && l.id && typeof l.qty === 'number' && l.qty > 0; }).filter(function(l){ return !hiddenLine(l); });
      kept.forEach(function(l){ var f = null; for(var i=0;i<S.PRODUCTS.length;i++){ if(S.PRODUCTS[i].id===l.id){ f = S.PRODUCTS[i]; break; } }
        if(f){ var k = sizeIndex(f, l); if(k >= 0){ l.size = k; l.label = f.sizes[k].label; } } });
      return kept;
    }catch(e){ return []; }
  }
  var cart = load();
  var CKEY = 'sallati_client_v1';
  function clientId(){
    try{ var v = localStorage.getItem(CKEY); if(v && v.length >= 8) return v; }catch(e){}
    var v = '';
    try{ v = (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : ('sallati-' + Date.now() + '-' + Math.random().toString(36).slice(2)); }catch(e){ v = 'sallati-' + Date.now() + '-' + Math.random().toString(36).slice(2); }
    try{ localStorage.setItem(CKEY, v); }catch(e){}
    return v;
  }
  function resetClientId(){ try{ localStorage.removeItem(CKEY); }catch(e){} }
  function save(){ try{ localStorage.setItem(KEY, JSON.stringify(cart)); }catch(e){} if(!cart.length) resetClientId(); }
  function find(id){ for(var i=0;i<S.PRODUCTS.length;i++){ if(S.PRODUCTS[i].id===id) return {p:S.PRODUCTS[i], i:i}; } return null; }
  function count(){ return cart.reduce(function(a,l){ return a + l.qty; }, 0); }
  function badges(){
    var n = count();
    [].forEach.call(document.querySelectorAll('[data-cart-count]'), function(e){ e.textContent = n; e.hidden = n === 0; });
  }
  function add(id, size, qty){
    var f = find(id), label = (f && f.p.sizes[size]) ? f.p.sizes[size].label : undefined;
    var l = cart.filter(function(x){ return x.id === id && x.size === size; })[0];
    if(l){ l.qty = Math.min(99, l.qty + qty); if(label) l.label = label; }
    else cart.push({ id:id, size:size, label:label, qty:Math.min(99, qty) });
    save(); badges();
  }
  function rows(){
    var out = [];
    cart.forEach(function(l){
      var f = find(l.id); if(!f) return;
      var k = sizeIndex(f.p, l); var s = k >= 0 ? f.p.sizes[k] : null; if(!s || hiddenSize(s)) return;
      if(l.size !== k || l.label !== s.label){ l.size = k; l.label = s.label; save(); }
      out.push({ id:l.id, name:f.p.name, label:s.label, price:s.price, qty:l.qty, size:k, ord:f.i });
    });
    out.sort(function(a,b){ return a.ord - b.ord || a.size - b.size; });
    return out;
  }
  badges();

  /* ---------- product page ---------- */
  var pdp = document.querySelector('.pdp');
  if(pdp){
    var id = pdp.dataset.id, f = find(id);
    if(f){
      var sizes = f.p.sizes, quantities = sizes.map(function(){ return 0; });
      var rowsEl = pdp.querySelectorAll('.size-row');
      var ask = pdp.querySelector('[data-product-ask]');
      var added = document.getElementById('added');
      var stockNote = document.getElementById('stockNote');
      function askSize(){ var i=quantities.findIndex(function(q){ return q > 0; }); return i < 0 ? 0 : i; }
      function paintAsk(){ if(!ask) return; var label=(sizes[askSize()]&&sizes[askSize()].label)||'250 جم'; ask.href='https://wa.me/'+(S.PUB_PHONE||ask.dataset.publicPhone||PHONE)+'?text='+encodeURIComponent('استفسار عن '+f.p.name+' - '+label); }
      function paintStock(){
        var anyIn = false, anyLow = false;
        [].forEach.call(rowsEl, function(row){
          var i = +row.getAttribute('data-size-row');
          var st = stockState(id, i), q = quantities[i];
          var qtyEl = row.querySelector('.size-qty'), plus = row.querySelector('.size-plus'), minus = row.querySelector('.size-minus'), status = row.querySelector('.size-stock');
          row.classList.toggle('out', st === 'out'); row.classList.toggle('low', st === 'low');
          if(qtyEl) qtyEl.textContent = q;
          if(plus) plus.disabled = st === 'out' || q >= 99;
          if(minus) minus.disabled = q <= 0;
          if(status) status.textContent = st === 'out' ? 'خلص' : (st === 'low' ? 'آخر كمية' : '');
          if(st !== 'out') anyIn = true;
          if(st === 'low') anyLow = true;
        });
        if(stockNote){ stockNote.hidden = !anyLow; stockNote.textContent = anyLow ? 'آخر كمية من حجم متاح.' : ''; }
        var btn = document.getElementById('add'), hint = document.getElementById('addHint');
        if(btn){
          var hasQty = quantities.some(function(q,i){ return q > 0 && stockState(id,i) !== 'out'; });
          var idle = !hasQty || !anyIn;
          btn.disabled = false;
          btn.setAttribute('aria-disabled', idle ? 'true' : 'false');
          if(hint){ hint.hidden = !idle; hint.textContent = idle ? 'لسه ماختارتش كمية — زوّد الكمية بالـ + جنب الحجم اللي عايزه، وبعد كده اضغط ضيف للسلة.' : ''; }
        }
      }
      function paint(){ paintStock(); paintAsk(); }
      [].forEach.call(rowsEl, function(row){
        var i = +row.getAttribute('data-size-row');
        row.querySelector('.size-plus').addEventListener('click', function(){ if(stockState(id,i) !== 'out' && quantities[i] < 99){ quantities[i]++; paint(); } });
        row.querySelector('.size-minus').addEventListener('click', function(){ if(quantities[i] > 0){ quantities[i]--; paint(); } });
      });
      function nudge(){
        var list = pdp.querySelector('.size-list');
        if(!list) return;
        list.classList.remove('nudge'); void list.offsetWidth; list.classList.add('nudge');
        setTimeout(function(){ list.classList.remove('nudge'); }, 1700);
        list.scrollIntoView({ behavior:'smooth', block:'start' });
      }
      document.getElementById('add').addEventListener('click', function(){
        var addedAny = false, outOfStock = [];
        if(!quantities.some(function(q){ return q > 0; })){ nudge(); return; }
        quantities.forEach(function(q,i){
          if(!q) return;
          if(stockState(id,i) === 'out'){ outOfStock.push(sizes[i].label); return; }
          add(id,i,q); addedAny = true;
        });
        if(outOfStock.length){
          if(stockNote){ stockNote.hidden = false; stockNote.className = 'stock-note bad'; stockNote.textContent = 'الحجم ده خلص: ' + outOfStock.join('، ') + '.'; }
          return;
        }
        if(addedAny){ quantities = sizes.map(function(){ return 0; }); paint(); added.hidden = false; added.scrollIntoView({ block:'nearest' }); }
      });
      paint(); paintAsk();
      loadStock(paintStock);
      loadStock(paintStock);
    }
  }

  /* ---------- home: search + category filter ---------- */
  var grid = document.getElementById('grid');
  var inputs = [].filter.call([document.getElementById('q'), document.getElementById('hq')], Boolean);
  var hform = document.querySelector('.hsearch');
  if(grid){
    var nofound = document.getElementById('nofound');
    var note = document.getElementById('searchNote');
    var cats = document.querySelectorAll('.cats .chip');
    var cards = grid.querySelectorAll('.card');
    var curCat = 'الكل';
    function norm(t){ return (t||'').replace(/[\u064B-\u0652]/g,'').replace(/[أإآ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه').toLowerCase(); }
    function ar(n){ return String(n).replace(/[0-9]/g, function(d){ return '٠١٢٣٤٥٦٧٨٩'[+d]; }); }
    function hits(n){ return n === 1 ? 'منتج واحد' : (n === 2 ? 'منتجين' : (n <= 10 ? ar(n) + ' منتجات' : ar(n) + ' منتج')); }
    function apply(){
      var raw = inputs.length ? inputs[0].value.trim() : '';
      var term = norm(raw), shown = 0;
      [].forEach.call(cards, function(c){
        var okCat = curCat === 'الكل' || c.dataset.cat === curCat;
        var okQ = !term || norm(c.dataset.name).indexOf(term) > -1;
        var ok = okCat && okQ;
        c.hidden = !ok;
        if(ok) shown++;
      });
      nofound.hidden = shown > 0;
      if(note){
        if(term && shown > 0){ note.textContent = 'نتايج البحث عن «' + raw + '» — ' + hits(shown); note.hidden = false; }
        else { note.hidden = true; }
      }
    }
    function setTerm(v){
      inputs.forEach(function(i){ if(i.value !== v) i.value = v; });
      apply();
    }
    /* take the visitor to the results instead of leaving the page where it was */
    function reveal(){
      var t = inputs.length ? inputs[0].value.trim() : '';
      if(!t) return;
      var anyShown = [].some.call(cards, function(c){ return !c.hidden; });
      var target = (note && !note.hidden) ? note : (anyShown ? grid : (nofound || grid));
      var head = document.querySelector('.site-head');
      var headH = head ? head.getBoundingClientRect().height : 0;
      var r = target.getBoundingClientRect();
      if(r.top > headH + 14 || r.top < headH - 40){
        var y = (window.pageYOffset || document.documentElement.scrollTop || 0) + r.top - headH - 10;
        try{ window.scrollTo({ top: y < 0 ? 0 : y, behavior:'smooth' }); }catch(e){ window.scrollTo(0, y < 0 ? 0 : y); }
      }
    }
    var revealTimer;
    inputs.forEach(function(i){ i.addEventListener('input', function(){
      setTerm(i.value);
      if(i.id === 'hq'){ clearTimeout(revealTimer); revealTimer = setTimeout(reveal, 800); }
    }); });
    if(hform) hform.addEventListener('submit', function(e){ e.preventDefault(); clearTimeout(revealTimer); apply(); reveal(); });
    [].forEach.call(cats, function(b){
      b.addEventListener('click', function(){
        curCat = b.dataset.cat;
        [].forEach.call(cats, function(x){ x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); });
        apply();
      });
    });
    var initial = '';
    try{ initial = new URLSearchParams(location.search).get('q') || ''; }catch(e){}
    if(initial){ setTerm(initial); setTimeout(reveal, 350); }
  }

  /* ---------- cart + checkout page ---------- */
  var linesEl = document.getElementById('lines');
  if(linesEl){
    var emptyEl = document.getElementById('empty'), totalEl = document.getElementById('total');
    var phEl = document.getElementById('ph'), form = document.getElementById('order');
    var send = document.getElementById('review'), miss = document.getElementById('miss');
    var confirmEl = document.getElementById('confirm'), confirmBody = document.getElementById('confirmBody');
    var editBtn = document.getElementById('editBtn'), placeBtn = document.getElementById('place');
    var doneEl = document.getElementById('done'), doneBody = document.getElementById('doneBody');
    var doneCode = document.getElementById('doneCode');
    var failEl = document.getElementById('fail'), retryBtn = document.getElementById('retry'), failWa = document.getElementById('failWa'), failEdit = document.getElementById('failEdit');
    var orderCode = '', busy = false, orderClientId = '', receiptInput = document.getElementById('depositReceipt'), depositTiers = [[500,100],[1000,200],[null,300]], orderTotal = 0;
    var payWrap = document.getElementById('payTransfer'), payDest = document.getElementById('payDest');
    var payCalc = document.getElementById('payCalc'), payNow = document.getElementById('payNow'), payRest = document.getElementById('payRest');
    var file = null;
    var nm = document.getElementById('cname'), ad = document.getElementById('caddr');
    var em = document.getElementById('cemail');
    var tel = document.getElementById('cphone');
    var gv = document.getElementById('cgov'), ar = document.getElementById('carea');
    var ar2 = document.getElementById('carea2'), ar2w = document.getElementById('carea2w');
    var AREAS = window.AREAS || {}, OTHER = '__other';
    var GOVS = ['القاهرة','الجيزة','الإسكندرية','الدقهلية','البحر الأحمر','البحيرة','الفيوم','الغربية','الإسماعيلية','المنوفية','المنيا','القليوبية','الوادي الجديد','السويس','أسوان','أسيوط','بني سويف','بورسعيد','دمياط','الشرقية','جنوب سيناء','كفر الشيخ','مطروح','الأقصر','قنا','شمال سيناء','سوهاج','الساحل الشمالي'];
    GOVS.filter(function(g){ return feeFor(g) !== 0; }).forEach(function(g){ var o = document.createElement('option'); o.value = g; o.textContent = g; gv.appendChild(o); });
    try{ var kept = JSON.parse(localStorage.getItem('sallati_form_v1') || '{}');
      if(kept.name) nm.value = kept.name; if(kept.tel) tel.value = kept.tel; if(kept.mail && em) em.value = kept.mail; if(kept.gov && [].some.call(gv.options, function(o){ return o.value === kept.gov; })){ gv.value = kept.gov; }
      if(kept.addr) ad.value = kept.addr; }catch(e){}
    function areaVal(){ return ar.value === OTHER ? ar2.value.trim() : ar.value; }
    var FIELDS = [[nm,'الاسم'],[tel,'رقم الموبايل'],[gv,'المحافظة'],[ar,'المنطقة'],[ad,'العنوان بالتفاصيل']];
    function fval(f){ return f[0] === ar ? areaVal() : f[0].value.trim(); }
    function missing(){ return FIELDS.filter(function(f){ return !fval(f); }); }
    function fillAreas(){
      var list = AREAS[gv.value] || [];
      ar.innerHTML = '';
      var o0 = document.createElement('option'); o0.value = ''; o0.textContent = gv.value ? 'اختار المنطقة' : 'اختار المحافظة الأول'; ar.appendChild(o0);
      list.forEach(function(n){ var o = document.createElement('option'); o.value = n; o.textContent = n; ar.appendChild(o); });
      if(gv.value){ var ot = document.createElement('option'); ot.value = OTHER; ot.textContent = 'منطقة تانية (اكتبها)'; ar.appendChild(ot); }
      ar.disabled = !gv.value; ar2.value = ''; ar2w.hidden = true;
      if(gv.value && !list.length){ ar.value = OTHER; ar2w.hidden = false; }
    }
    gv.addEventListener('change', fillAreas);
    ar.addEventListener('change', function(){ ar2w.hidden = ar.value !== OTHER; if(ar.value === OTHER) ar2.focus(); });
    function goodsOf(rs){ var s = 0; rs.forEach(function(r){ s += r.price * r.qty; }); return s; }
    // the 10% discount always rounds DOWN to a whole pound, so the shop never over-discounts and no piasters ever show
    var DISCOUNT_ACTIVE = (RULES && RULES.discountActive !== false);
  function discountFor(goods){ return (discountOn && DISCOUNT_ACTIVE && goods >= DISCOUNT_MIN) ? Math.floor(goods * DISCOUNT_PCT / 100) : 0; }
    /* ---- الباقة: ٣ أكياس ١٠٠ جم من ٣ أنواع مختلفة بسعر ثابت ----
       كل مجموعة لازم تكون من ٣ منتجات مختلفة؛ التكرار أو الكيس الرابع مبيزوّدش العرض،
       فبيسيبوا بسعرهم العادي. mode 'fixed': سعر ثابت للمجموعة (١٠٠ جم = ٨٥٠).
       mode 'off60': خصم ٦٠ جنيه على المجموعة، أي كان اللي اختاره العميل */
    var BUNDLE_MODE = 'fixed';
    // الباقة بقت جاية من اللوحة بتاريخ بداية ونهاية؛ لو العرض منتهي أو متوقف بتتقفل هنا لوحدها
    var BUNDLE_CFG = (RULES && RULES.bundle && typeof RULES.bundle === 'object') ? RULES.bundle : {};
    var BUNDLE_ON = (BUNDLE_CFG.active !== false) && !!BUNDLE_CFG.size && ruleNum(BUNDLE_CFG.price, 0) > 0;
    var BUNDLE_SIZES = BUNDLE_ON ? [String(BUNDLE_CFG.size)] : [];   // 250 g and 500 g are out of the offer entirely
    var BUNDLE_FIXED = {}; if(BUNDLE_ON) BUNDLE_FIXED[String(BUNDLE_CFG.size)] = ruleNum(BUNDLE_CFG.price, 850);
    var BUNDLE_OFF = 60;
    var BUNDLE_CODES = {}; if(BUNDLE_ON && BUNDLE_CFG.code) BUNDLE_CODES[String(BUNDLE_CFG.size)] = String(BUNDLE_CFG.code);   // the panel catalogue line for each fixed bundle size
    function bundlePlan(rs){
      var plan = { sets:0, save:0, units:[], byLabel:{} };
      BUNDLE_SIZES.forEach(function(label){
        var pool = [];
        rs.forEach(function(r){ if(r.label === label){ for(var i=0;i<r.qty;i++) pool.push({ price:r.price, name:r.name, id:r.id, label:label }); } });
        if(pool.length < 3) return;
        var sets = 0, save = 0, used = [];
        for(;;){
          // dearest pack from each of the three dearest products still available: a set is always 3 different products
          var best = {}, ids = [];
          pool.forEach(function(u){ if(!best[u.id]){ ids.push(u.id); best[u.id] = u; } else if(u.price > best[u.id].price){ best[u.id] = u; } });
          if(ids.length < 3) break;
          ids.sort(function(a,b){ return best[b].price - best[a].price; });
          var pick = [best[ids[0]], best[ids[1]], best[ids[2]]];
          var setSum = pick[0].price + pick[1].price + pick[2].price;
          var setCost = (BUNDLE_MODE === 'fixed') ? (BUNDLE_FIXED[label] || 0) : (setSum - BUNDLE_OFF);
          if(setCost >= setSum) break;   // never charge more than the normal price
          sets += 1; save += (setSum - setCost);
          pick.forEach(function(u){ pool.splice(pool.indexOf(u), 1); used.push(u); });
        }
        if(!sets) return;
        plan.sets += sets;
        plan.save += save;
        plan.byLabel[label] = { sets:sets, save:save, units:used };
        plan.units = plan.units.concat(used);
      });
      return plan;
    }
    function totals(){
      var rs = rows(), sum = goodsOf(rs);
      var bp = bundlePlan(rs);
      var goods = Math.max(0, sum - bp.save);
      var fee = feeFor(gv.value);
      var freeShip = goods >= FREE_OVER && fee !== 0;
      var appliedFee = (fee > 0 && !freeShip) ? fee : 0;
      var disc = discountFor(goods);
      var grand = Math.max(0, goods - disc + appliedFee);
      orderTotal = grand;
      return { rs:rs, sum:sum, goods:goods, bundle:bp, disc:disc, grand:grand, fee:appliedFee, freeShip:freeShip, rawFee:fee };
    }
    /* a flat deposit on every transfer order; it is deducted from the total and stays the same when delivery is free */
    var DEPOSIT_FLAT = (function(){ var r = window.SALLATI_RULES || {}; var n = Number(r.deposit); return (isFinite(n) && n >= 0) ? n : 100; })();
    /* One switch for the whole deposit: set the deposit amount to 0 in the panel and the shop
       stops asking for any advance — both payment methods become pay-the-courier-on-delivery.
       Set it back to 100 and the deposit flow returns exactly as it was. */
    var DEPOSIT_ON = DEPOSIT_FLAT > 0;
    /* InstaPay switch: with the deposit off there is nothing to transfer, so InstaPay is hidden and
       cash on delivery is the only method. Set this to true (and the deposit back to 100 in the panel)
       to bring the InstaPay option back exactly as it was. */
    var INSTAPAY_ON = false;
    function depositFor(total){ return DEPOSIT_FLAT; }
    [].forEach.call(document.querySelectorAll('[data-deposit]'), function(el){ el.textContent = DEPOSIT_FLAT; });
    function payMethod(){
      var r = document.querySelector('input[name=paymethod]:checked');
      var v = r && r.value;
      return (INSTAPAY_ON && (v === 'vodafone' || v === 'instapay')) ? v : 'cod';
    }
    function method(){ return payMethod(); }
    function isTransfer(){ return DEPOSIT_ON && payMethod() !== 'cod'; }
    function payLabel(){ return isTransfer() ? 'إنستاباي' : ''; }
    function payName(){ return isTransfer() ? (payLabel() + ' (عربون ' + DEPOSIT_FLAT + ' جنيه) + الباقي كاش عند الاستلام') : 'الدفع كله كاش عند الاستلام'; }
    function paidRaw(){ return isTransfer() ? depositFor(totals().grand) : 0; }
    function paidAmount(){ return isTransfer() ? depositFor(totals().grand) : 0; }
    function remaining(){ return Math.max(0, totals().grand - paidAmount()); }
    function remainingLabel(){ var r = remaining(); return r > 0 ? (r + ' ' + CUR) : 'المبلغ مدفوع'; }
    [].forEach.call(document.querySelectorAll('input[name=paymethod]'), function(r){ r.addEventListener('change', function(){ paintPay(); render(); }); });
    (function(){
      var btn = document.getElementById('promoApply'), inp = document.getElementById('promoCode'), note = document.getElementById('promoNote');
      if(!btn || !inp) return;
      function apply(){
        var v = String(inp.value || '').trim().toUpperCase();
        if(!v) return;
        if(v !== DISCOUNT_CODE){
          discountOn = false; render();
          if(note){ note.textContent = 'الكود مش صح.'; note.className = 'f-note bad'; note.hidden = false; }
          return;
        }
        discountOn = true; render();
        var g = goodsOf(rows());
        if(note){
          if(g < DISCOUNT_MIN){ note.textContent = 'الكود بيتفعّل على الطلبات فوق ' + DISCOUNT_MIN + ' جنيه بضاعة (قبل التوصيل). زوّد ' + (DISCOUNT_MIN - g) + ' جنيه.'; note.className = 'f-note bad'; }
          else { note.textContent = 'اتفعّل: خصم ' + DISCOUNT_PCT + '% على البضاعة.'; note.className = 'f-note'; }
          note.hidden = false;
        }
      }
      btn.addEventListener('click', apply);
      inp.addEventListener('keydown', function(e){ if(e.key === 'Enter'){ e.preventDefault(); apply(); } });
    })();
    function paintPay(){
      var S = window.SALLATI || {};
      var optI = document.getElementById('payOptInsta');
      if(optI) optI.hidden = !INSTAPAY_ON;
      if(!INSTAPAY_ON){
        var rc = document.querySelector('input[name=paymethod][value=cod]');
        if(rc) rc.checked = true;
        var ri = document.querySelector('input[name=paymethod][value=instapay]');
        if(ri) ri.disabled = true;
      }
      var m = payMethod(), transfer = isTransfer();
      var dest = S.INSTAPAY || 'placeholder@instapay';
      var destName = 'إنستاباي';   // a 'vodafone' value only survives in a page cached before the switch; it is shown as InstaPay
      var rw = document.getElementById('receiptWrap'), rn = document.getElementById('receiptNote');
      if(rw) rw.hidden = !transfer;
      if(rn) rn.hidden = !transfer;
      var on = document.getElementById('orderNote'), cn = document.getElementById('confirmNote');
      if(on) on.textContent = transfer ? ('عربون ' + DEPOSIT_FLAT + ' جنيه بيتحوّل على ' + destName + '، والباقي كاش عند الاستلام. الطلب يفضل «مستنى العربون» لحد ما التحويل يوصل.') : 'الدفع كله كاش عند الاستلام — مفيش عربون ومفيش تحويل.';
      if(cn) cn.textContent = transfer ? ('عربون ' + DEPOSIT_FLAT + ' جنيه على ' + destName + '، والباقي كاش عند الاستلام. الطلب يفضل «مستنى العربون» لحد ما التحويل يوصل.') : 'الدفع كله كاش عند الاستلام — مفيش عربون ومفيش تحويل.';
      if(payWrap) payWrap.hidden = !transfer;
      if(payDest){
        payDest.innerHTML = '<span>حوّل عربون ' + paidAmount() + ' جنيه على ' + destName + ':</span> <b dir="ltr">' + esc(dest) + '</b>' +
          ((m === 'instapay') ? ' <a class="pay-link" href="https://ipn.eg/S/placeholder/instapay/placeholder" target="_blank" rel="noopener">افتح لينك الدفع</a>' : '');
      }
      var ipT = document.getElementById('instaTitle'), ipD = document.getElementById('instaDesc');
      if(ipT) ipT.textContent = DEPOSIT_ON ? ('إنستاباي — عربون ' + DEPOSIT_FLAT + ' جنيه') : 'إنستاباي';
      if(ipD) ipD.textContent = DEPOSIT_ON ? ('بتحوّل ' + DEPOSIT_FLAT + ' جنيه عربون من تطبيق إنستاباي، بيتخصموا من إجمالي الطلب، والباقي كاش عند الاستلام') : 'الدفع كله عند الاستلام — بتدفع للمندوب كامل المبلغ لما الطلب يوصلك';
      var ps = document.getElementById('paySteps');
      if(ps) ps.textContent = transfer ? ('حوّل عربون ' + DEPOSIT_FLAT + ' جنيه على ' + destName + (m === 'instapay' ? ' على العنوان اللي فوق.' : ' على الرقم اللي فوق.') + ' الطلب يفضل «مستنى العربون» لحد ما التحويل يوصل.') : '';
      if(payCalc){ payCalc.hidden = false; if(payNow) payNow.textContent = paidAmount() + ' ' + CUR; if(payRest) payRest.textContent = Math.max(0, totals().grand - paidAmount()) + ' ' + CUR; }
    }
    function message(code){
      var t = totals(), rs = t.rs, l = ['طلب جديد من موقع سَلّتي', ''];
      if(code){ l.push('رقم الطلب: ' + code); l.push(''); }
      l.push('المنتجات:');
      rs.forEach(function(r){
        l.push('• ' + r.name + ' - ' + r.label + ' × ' + r.qty + ' = ' + (r.price * r.qty) + ' ' + CUR);
      });
      l.push('');
      var feeM = feeFor(gv.value);
      if(feeM > 0) l.push('التوصيل (' + gv.value + '): ' + feeM + ' ' + CUR);
      var feeD = daysFor(gv.value);
      if(feeD) l.push('مدة التوصيل: ' + feeD);
      l.push('الإجمالي: ' + t.grand + ' ' + CUR);
      l.push('');
      l.push('طريقة الدفع: ' + payName());
      if(isTransfer()){
        l.push('حالة الطلب: مستنى العربون');
        l.push('العربون: ' + paidAmount() + ' جنيه');
        l.push('الباقي عند الاستلام: ' + Math.max(0, t.grand - paidAmount()) + ' ' + CUR);
      } else {
        l.push('حالة الطلب: جديد — الدفع كله عند الاستلام');
        l.push('المطلوب عند الاستلام: ' + t.grand + ' ' + CUR);
      }
      l.push('');
      l.push('بيانات العميل:');
      l.push('الاسم: ' + nm.value.trim());
      l.push('الموبايل: ' + tel.value.trim());
      l.push('المحافظة: ' + gv.value);
      l.push('المنطقة: ' + areaVal());
      l.push('العنوان: ' + ad.value.trim());
      if(em && em.value.trim()) l.push('البريد: ' + em.value.trim());
      if(NOTE){ l.push(''); l.push(NOTE); }
      return l.join('\n');
    }
    function receiptState(){ var f = receiptInput && receiptInput.files && receiptInput.files[0]; return f ? ('مرفقة' + (f.name ? ' (' + f.name + ')' : '')) : 'مش مرفقة'; }
    if(receiptInput){ receiptInput.addEventListener('change', function(){
      var f = receiptInput.files && receiptInput.files[0];
      var nameEl = document.getElementById('receiptName'), th = document.getElementById('receiptThumb');
      if(nameEl){ if(f){ nameEl.textContent = f.name + ' · ' + Math.max(1, Math.round(f.size / 1024)) + ' ك.ب'; nameEl.hidden = false; } else { nameEl.textContent = ''; nameEl.hidden = true; } }
      if(th){ if(f){ try{ th.src = URL.createObjectURL(f); th.hidden = false; }catch(e){ th.hidden = true; } } else { th.hidden = true; th.removeAttribute('src'); } }
    }); }
    function reviewHtml(){
      var t = totals(), h = '<ul class="c-lines">';
      t.rs.forEach(function(r){
        h += '<li><span class="c-n">' + r.name + ' <em>' + r.label + '</em></span>' +
             '<span class="c-q">× ' + r.qty + '</span>' +
             '<span class="c-p">' + (r.price * r.qty) + ' ' + CUR + '</span></li>';
      });
      if(t.bundle && t.bundle.save > 0){ Object.keys(t.bundle.byLabel).forEach(function(lb){ var b = t.bundle.byLabel[lb]; if(b.save > 0){ h += '<li class="c-fee"><span class="c-n">خصم الباقة: ' + b.sets * 3 + ' × ' + esc(lb) + '</span><span class="c-q"></span><span class="c-p">' + b.save + ' ' + CUR + '</span></li>'; } }); }
      if(t.disc > 0) h += '<li class="c-fee"><span class="c-n">خصم أول طلب ' + DISCOUNT_PCT + '%</span><span class="c-q"></span><span class="c-p">' + t.disc + ' ' + CUR + '</span></li>';
      if(t.fee > 0) h += '<li class="c-fee"><span class="c-n">التوصيل (' + esc(gv.value) + ')</span><span class="c-q"></span><span class="c-p">' + t.fee + ' ' + CUR + '</span></li>';
      h += '</ul>';
      h += '<p class="c-total">الإجمالي: ' + t.grand + ' ' + CUR + '</p>';
      h += '<dl class="c-info">' +
        '<div><dt>الاسم</dt><dd>' + esc(nm.value.trim()) + '</dd></div>' +
        '<div><dt>الموبايل</dt><dd dir="ltr">' + esc(tel.value.trim()) + '</dd></div>' +
        '<div><dt>المحافظة</dt><dd>' + esc(gv.value) + '</dd></div>' +
        '<div><dt>المنطقة</dt><dd>' + esc(areaVal()) + '</dd></div>' +
        '<div><dt>العنوان</dt><dd>' + esc(ad.value.trim()) + '</dd></div>' +
        ((em && em.value.trim()) ? '<div><dt>البريد</dt><dd dir="ltr">' + esc(em.value.trim()) + '</dd></div>' : '') +
        '<div><dt>طريقة الدفع</dt><dd>' + esc(payName()) + '</dd></div>' +
        (isTransfer()
          ? '<div><dt>صورة التحويل</dt><dd>' + esc(receiptState()) + '</dd></div>' +
            '<div><dt>عربون مدفوع</dt><dd>' + paidAmount() + ' ' + CUR + '</dd></div>' +
            '<div><dt>الباقي عند الاستلام</dt><dd>' + Math.max(0, t.grand - paidAmount()) + ' ' + CUR + '</dd></div>'
          : '<div><dt>المطلوب عند الاستلام</dt><dd>' + t.grand + ' ' + CUR + '</dd></div>') +
        '</dl>';
      return h;
    }
    function nowText(){
      var d = new Date(), p = function(n){ return (n < 10 ? '0' : '') + n; };
      return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes());
    }
    function statementHtml(code){
      var t = totals(), dm = daysFor(gv.value);
      var h = '<div class="stmt">';
      h += '<div class="stmt-top"><span>بيان الطلب</span><b dir="ltr">' + esc(code) + '</b></div>';
      h += '<p class="stmt-date">التاريخ: <bdi dir="ltr">' + esc(nowText()) + '</bdi></p>';
      h += '<ul class="stmt-lines">';
      t.rs.forEach(function(r){
        h += '<li><span class="s-n">' + esc(r.name) + ' <em>' + esc(r.label) + '</em></span>' +
             '<span class="s-q">× ' + r.qty + '</span>' +
             '<span class="s-p">' + (r.price * r.qty) + ' ' + CUR + '</span></li>';
      });
      h += '</ul><dl class="stmt-sum">';
      h += '<div><dt>إجمالي المنتجات</dt><dd>' + t.sum + ' ' + CUR + '</dd></div>';
      if(t.bundle && t.bundle.save > 0){ Object.keys(t.bundle.byLabel).forEach(function(lb){ var b = t.bundle.byLabel[lb]; if(b.save > 0){ h += '<div><dt>خصم الباقة: ' + b.sets * 3 + ' × ' + esc(lb) + '</dt><dd>' + b.save + ' ' + CUR + '</dd></div>'; } }); }
      if(t.disc > 0) h += '<div><dt>خصم أول طلب ' + DISCOUNT_PCT + '%</dt><dd>' + t.disc + ' ' + CUR + '</dd></div>';
      if(t.fee > 0) h += '<div><dt>التوصيل إلى ' + esc(gv.value) + (dm ? ' · ' + esc(dm) : '') + '</dt><dd>' + t.fee + ' ' + CUR + '</dd></div>';
      h += '<div class="s-grand"><dt>الإجمالي</dt><dd>' + t.grand + ' ' + CUR + '</dd></div>';
      h += '<div><dt>طريقة الدفع</dt><dd>' + esc(payName()) + '</dd></div>';
      if(isTransfer()){
        h += '<div><dt>حالة الطلب</dt><dd>مستنى العربون</dd></div>';
        h += '<div><dt>صورة التحويل</dt><dd>' + esc(receiptState()) + '</dd></div>';
        h += '<div><dt>عربون مدفوع</dt><dd>' + paidAmount() + ' ' + CUR + '</dd></div>';
        h += '<div><dt>الباقي عند الاستلام</dt><dd>' + Math.max(0, t.grand - paidAmount()) + ' ' + CUR + '</dd></div>';
      } else {
        h += '<div><dt>حالة الطلب</dt><dd>جديد — الدفع عند الاستلام</dd></div>';
        h += '<div><dt>المطلوب عند الاستلام</dt><dd>' + t.grand + ' ' + CUR + '</dd></div>';
      }
      h += '</dl><dl class="stmt-info">';
      h += '<div><dt>الاسم</dt><dd>' + esc(nm.value.trim()) + '</dd></div>';
      h += '<div><dt>الموبايل</dt><dd dir="ltr">' + esc(tel.value.trim()) + '</dd></div>';
      h += '<div><dt>المحافظة</dt><dd>' + esc(gv.value) + '</dd></div>';
      h += '<div><dt>المنطقة</dt><dd>' + esc(areaVal()) + '</dd></div>';
      h += '<div><dt>العنوان</dt><dd>' + esc(ad.value.trim()) + '</dd></div>';
      if(em && em.value.trim()) h += '<div><dt>البريد</dt><dd dir="ltr">' + esc(em.value.trim()) + '</dd></div>';
      h += '</dl>';
      h += '<p class="stmt-foot">احتفظ بالبيان ده. تقدر تتابع حالة الطلب في أي وقت من صفحة «تتبع طلبك» بكود الطلب ورقم الموبايل.</p>';
      h += '</div>';
      return h;
    }
    function makeCode(){
      var A = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', out = '';
      for(var i = 0; i < 5; i++) out += A.charAt(Math.floor(Math.random() * A.length));
      return 'SAL-' + out;
    }
    function waLink(code){ return 'https://wa.me/' + PHONE + '?text=' + encodeURIComponent(message(code)); }
    function hideAll(){
      if(confirmEl) confirmEl.hidden = true;
      if(doneEl) doneEl.hidden = true;
      if(failEl) failEl.hidden = true;
      if(failEl) failEl.hidden = true;
    }
    // Meta pixel: one Purchase per order code. The code is the event id, and a local flag stops a
    // refresh or a re-render of the confirmation from counting the same order twice.
    function pixelPurchase(code, value){
      try{
        if(!window.fbq || !code) return;
        var KEY = 'fbq_purchase_' + code;
        try{ if(localStorage.getItem(KEY)) return; }catch(e){}
        window.fbq('track', 'Purchase', { value: Number(value) || 0, currency: 'EGP' }, { eventID: code });
        try{ localStorage.setItem(KEY, '1'); }catch(e){}
      }catch(e){}
    }
    function showDone(){
      var doneCodeVal = orderCode;
      var grand = 0;
      try { grand = totals().grand; } catch(e) { grand = 0; }
      var transfer = isTransfer();
      var dt = document.getElementById('doneTag'), ds = document.getElementById('doneSub'), dsp = document.getElementById('doneSteps'), dh = document.getElementById('done-h');
      if(dt) dt.textContent = transfer ? 'مستنى العربون' : 'تم استلام طلبك';
      if(dh) dh.textContent = transfer ? 'طلبك مستني العربون' : 'تم استلام طلبك';
      if(dsp) dsp.hidden = !transfer;
      var dpd = document.getElementById('donePayDest');
      if(dpd) dpd.textContent = transfer ? 'على عنوان إنستاباي اللي في بيان الطلب.' : '';
      if(ds && !transfer) ds.innerHTML = 'طلبك اتسجل برقم <strong id="doneCode" dir="ltr"></strong>. هنتواصل معاك لتأكيد التوصيل، والدفع كله عند الاستلام.';
      doneBody.innerHTML = reviewHtml();
      var dc = document.getElementById('doneCode'); if(dc) dc.textContent = orderCode;
      if(doneCode) doneCode.textContent = orderCode;
      var trk = document.getElementById('trackBtn');
      if(trk) trk.href = '/track.html?code=' + encodeURIComponent(orderCode);
      
      hideAll();
      form.hidden = true; linesEl.hidden = true; totalEl.hidden = true; phEl.hidden = true; emptyEl.hidden = true;
      var h1 = document.querySelector('.cartpage h1'); if(h1) h1.hidden = true;
      doneEl.hidden = false;
      doneEl.scrollIntoView({ behavior:'smooth', block:'start' });
      pixelPurchase(doneCodeVal, grand);
      cart = []; save(); badges();
      orderCode = ''; orderClientId = '';
    }
    var lastRateMsg = '';
    function showFail(){
      if(lastRateMsg){
        var fh = document.getElementById('fail-h'), fs = document.querySelector('#fail .fail-sub');
        if(fh) fh.textContent = 'الطلبات واقفة شوية';
        if(fs) fs.textContent = lastRateMsg;
      }
      if(failWa) failWa.href = waLink(orderCode);
      hideAll();
      failEl.hidden = false;
      failEl.scrollIntoView({ behavior:'smooth', block:'start' });
    }
    function stash(code){
      try{ sessionStorage.setItem('sallati_order', JSON.stringify({ html: reviewHtml(), stmt: statementHtml(code), wa: waLink(code), at: Date.now() })); }catch(e){}
    }
    function postAdminOrder(code, clientId){
      return new Promise(function(resolve){
        var settled = false, timer = null, controller = null;
        function done(value){ if(settled) return; settled = true; if(timer) clearTimeout(timer); resolve(value || null); }
        try{
          var ttForItems = totals();
          var bpForItems = ttForItems.bundle || { sets:0, byLabel:{} };
          var items = [];
          var used = {};
          if(BUNDLE_MODE === 'fixed'){
            Object.keys(bpForItems.byLabel || {}).forEach(function(lb){
              var b = bpForItems.byLabel[lb];
              if(b.sets > 0 && BUNDLE_CODES[lb]) items.push({ code:BUNDLE_CODES[lb], size:lb, qty:b.sets });
            });
            Object.keys(bpForItems.byLabel || {}).forEach(function(lb){
              var b = bpForItems.byLabel[lb];
              b.units.forEach(function(u){ used[u.id + '|' + u.label] = (used[u.id + '|' + u.label] || 0) + 1; });
            });
          }
          rows().forEach(function(r){ var left = r.qty - (used[r.id + '|' + r.label] || 0); if(left > 0) items.push({ code:r.id, size:r.label, qty:left }); });
          var body = new FormData();
          body.append('client_id',clientId); body.append('code',code); body.append('name',nm.value.trim()); body.append('phone',tel.value.trim()); body.append('email',(em && em.value.trim()) ? em.value.trim() : ''); body.append('gov',gv.value); body.append('address',areaVal() + (ad.value.trim() ? '، ' + ad.value.trim() : '')); body.append('items',JSON.stringify(items)); var noteParts = [];
          var tt = totals(); if(tt.disc > 0) noteParts.push('كود خصم أول طلب ' + DISCOUNT_PCT + '% (' + DISCOUNT_CODE + '): خصم ' + tt.disc + ' جنيه');
          if(tt.bundle && tt.bundle.sets > 0){
            Object.keys(tt.bundle.byLabel).forEach(function(lb){
              var b = tt.bundle.byLabel[lb];
              var seen = {};
              b.units.forEach(function(u){ seen[u.name] = (seen[u.name] || 0) + 1; });
              var mixParts = Object.keys(seen).map(function(n){ return n + ' ×' + seen[n]; });
              var how = (BUNDLE_MODE === 'fixed') ? ('بـ' + (BUNDLE_FIXED[lb] || 0) + ' لكل ' + 3 + ' أكياس') : ('خصم ' + BUNDLE_OFF + ' جنيه');
              noteParts.push('الباقة ' + lb + ' (' + b.sets + ' مجموعة × 3، ' + how + '): ' + mixParts.join('، ') + ' — توفير ' + b.save + ' جنيه');
            });
          }
          // the panel recomputes the total from the catalog and only accepts goods or goods + the
          // governorate fee, so send the amount it can represent: goods plus the delivery we actually
          // charged (0 when delivery is free). The discount is documented in the notes line.
          body.append('total', String(tt.grand + tt.disc));
          if(discountOn && tt.disc > 0){ body.append('promo_code', DISCOUNT_CODE); body.append('discount', String(tt.disc)); }
          body.append('notes', noteParts.join(' · ')); body.append('pay', isTransfer() ? payMethod() : 'cod'); body.append('deposit',paidAmount()); body.append('remainder',Math.max(0, totals().grand - paidAmount())); body.append('status', isTransfer() ? 'deposit_pending' : 'received');
          if(receiptInput && receiptInput.files && receiptInput.files[0]) body.append('receipt',receiptInput.files[0]);
          controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
          timer = setTimeout(function(){ try{ if(controller) controller.abort(); }catch(e){} done(null); }, 20000);
          // The order is written by the site's own /api/order endpoint, server-side, so a blocked
          // or flaky browser request to the admin origin cannot lose it. The direct admin post is
          // kept as the fallback, so the checkout behaves exactly as before if that endpoint is down.
          function sendTo(url){
            return fetch(url, { method:'POST', mode:'cors', keepalive:true, headers:{ 'Accept':'application/json' }, body:body, signal:controller ? controller.signal : undefined })
              .then(function(r){
                return r.json().catch(function(){ return null; }).then(function(j){
                  if(j && !j.code && j.msg) lastRateMsg = String(j.msg);
                  return j;
                });
              })
              .then(function(j){
                if(j && j.error === 'code_used'){ lastRateMsg = String(j.msg || ''); return 'CODE_USED'; }
                if(j && j.error === 'email'){ lastRateMsg = String(j.msg || ''); return 'EMAIL_BAD'; }
                var c = j && typeof j.code === 'string' ? j.code.toUpperCase() : '';
                return /^SAL-[A-Z0-9]{5,10}$/.test(c) ? c : null;
              })
              .catch(function(){ return null; });
          }
          sendTo('/api/order')
            .then(function(c){ return c ? c : sendTo('https://sallati-panel.pages.dev/api/order'); })
            .then(function(c){ done(c); });
        }catch(e){ done(null); }
      });
    }
    // Owner notification: one place, so it can be swapped for an admin-side send later.
    function notifyOwnerOrder(code){
      try{
        var S = window.SALLATI || {};
        if(!S.WEB3FORMS) return;
        var t = totals(), dep = paidAmount();
        var hasReceipt = !!(receiptInput && receiptInput.files && receiptInput.files[0]);
        var lines = rows().map(function(r){ return r.name + ' - ' + r.label + ' × ' + r.qty; }).join(' | ');
        var payload = {
          access_key: S.WEB3FORMS,
          subject: 'طلب جديد ' + code + ' — ' + t.grand + ' جنيه',
          from_name: 'سَلّتي',
          botcheck: false,
          'كود الطلب': code,
          'الاسم': nm.value.trim(),
          'الموبايل': tel.value.trim(),
          'المحافظة': gv.value,
          'المنطقة': areaVal(),
          'العنوان': ad.value.trim(),
          'المنتجات': lines,
          'حالة الطلب': isTransfer() ? 'مستنى العربون' : 'جديد — الدفع عند الاستلام',
          'التوصيل': (t.fee > 0 ? (gv.value + ' — ' + t.fee + ' جنيه') : 'مش متحدد'),
          'الإجمالي': String(t.grand),
          'العربون': String(dep),
          'المدفوع الآن': '0',
          'الباقي عند الاستلام': String(Math.max(0, t.grand - dep)),
          'صورة التحويل': hasReceipt ? 'مرفقة مع الطلب' : 'مش مرفقة'
        };
        if(em && em.value.trim()) payload['البريد'] = em.value.trim();
        var deliveryNote = document.getElementById('govNote');
        if(deliveryNote && !deliveryNote.hidden && daysFor(gv.value)){
          payload['تفاصيل التوصيل'] = deliveryNote.textContent;
        }
        SALLATI_MAIL.add(payload);
        SALLATI_MAIL.send(payload, 0);
      }catch(e){}
    }
    function submitOrder(){
      lastRateMsg = '';
      // checkout is closed while ORDERS_OPEN is false: no admin POST, no owner email, no deposit.
      var SO = window.SALLATI || {};
      if(SO.ORDERS_OPEN === false){
        var pb = document.getElementById('ordersPaused');
        if(pb){ pb.hidden = false; pb.scrollIntoView({ behavior:'smooth', block:'center' }); }
        if(placeBtn){ placeBtn.disabled = true; placeBtn.textContent = 'الطلبات تفتح قريب'; }
        return;
      }
      if(busy) return;
      if(!orderCode) orderCode=makeCode();
      if(!orderClientId) orderClientId = clientId();
      busy=true; if(placeBtn){placeBtn.disabled=true;placeBtn.textContent='بنجهّز طلبك…';}
      var localCode=orderCode;
      stash(localCode);
      postAdminOrder(localCode,orderClientId).then(function(adminCode){
        busy=false; if(placeBtn){placeBtn.disabled=false;placeBtn.textContent='تأكيد الطلب';}
        if(adminCode === 'EMAIL_BAD'){
          // The server refused the address: send him back to the field with the reason, not to the
          // generic "orders are paused" panel.
          hideAll();
          miss.textContent = lastRateMsg || 'اكتب بريد إلكتروني صح، عشان يوصلك تأكيد الطلب.';
          miss.hidden = false;
          if(em){ em.classList.add('bad'); em.focus(); }
          try{ miss.scrollIntoView({ behavior:'smooth', block:'center' }); }catch(e){}
          return;
        }
        if(adminCode === 'CODE_USED'){
          // one use per phone: drop the code, show the real total, and let him confirm again
          discountOn=false; orderCode='';
          render();
          var warn = document.createElement('div');
          warn.className = 'err';
          warn.style.margin = '0 0 10px';
          warn.textContent = 'كود WELCOME10 اتستخدم قبل كده على رقم الموبايل ده، فشيلنا الخصم من الطلب. الإجمالي اللي تحت هو السعر العادي — اضغط «تأكيد الطلب» تاني وهيكمل عادي.';
          confirmBody.innerHTML = reviewHtml();
          confirmBody.insertBefore(warn, confirmBody.firstChild);
          hideAll();
          confirmEl.hidden = false;
          confirmEl.scrollIntoView({ behavior:'smooth', block:'start' });
          return;
        }
        if(!adminCode){orderCode=localCode;showFail();return;}
        notifyOwnerOrder(adminCode);
        orderCode=adminCode;showDone();
      });
    }
    function esc(v){ return String(v).replace(/[&<>"]/g, function(c){ return ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'})[c]; }); }
    function render(){
      var rs = rows(), n = 0, sum = 0, html = '';
      rs.forEach(function(r, k){
        var t = r.price * r.qty; n += r.qty; sum += t;
        html += '<li class="line" data-k="' + k + '">' +
          '<div class="li-main"><a class="li-name" href="/p/' + r.id + '/">' + r.name + '</a>' +
          '<span class="li-size">' + r.label + '</span>' +
          '<span class="li-price">' + t + ' ' + CUR + '</span></div>' +
          '<div class="li-side">' +
            '<div class="stepper sm"><button type="button" class="plus" aria-label="زوّد">+</button>' +
            '<output class="qty" aria-live="polite">' + r.qty + '</output>' +
            '<button type="button" class="minus" aria-label="قلّل">−</button></div>' +
            '<button type="button" class="rm" aria-label="شيل ' + r.name + ' من السلة">شيل</button>' +
          '</div></li>';
      });
      var bp = bundlePlan(rs);
      var goodsSum = Math.max(0, sum - bp.save);
      var feeR = feeFor(gv.value);
      var freeShip = goodsSum >= FREE_OVER && feeR !== 0;
      var disc = discountFor(goodsSum);
      if(n > 0 && bp.save > 0){
        Object.keys(bp.byLabel).forEach(function(lb){
          var b = bp.byLabel[lb];
          if(b.save > 0){ html += '<li class="line dc"><span>خصم الباقة: ٣ أكياس ' + esc(lb) + ' (٣ أنواع)</span><span class="li-price">' + b.save + ' ' + CUR + '</span></li>'; }
        });
      }
      if(n > 0 && disc > 0){
        html += '<li class="line dc"><span>خصم أول طلب ' + DISCOUNT_PCT + '%</span><span class="li-price">' + disc + ' ' + CUR + '</span></li>';
      }
      if(n > 0){
        html += '<li class="line dl"><span>التوصيل</span><span class="li-price">' +
          (freeShip ? 'مجاني' : (feeR === null ? 'اختار المحافظة' : (feeR === 0 ? 'مش متاح' : feeR + ' ' + CUR))) + '</span></li>';
        if(feeR > 0 && !freeShip) sum += feeR;
      }
      sum -= disc;
      emptyEl.hidden = n > 0;
      linesEl.hidden = n === 0;
      linesEl.innerHTML = html;
      totalEl.hidden = n === 0;
      var appliedFee = (feeR > 0 && !freeShip) ? feeR : 0;
      var goods = goodsSum;
      var itemsSum = goods;
      var money = goods + appliedFee - disc;
      var parts = ' · البضاعة ' + goods + (disc > 0 ? ' · خصم ' + disc + ' جنيه' : '');
      var head = (appliedFee > 0)
        ? ('الإجمالي شامل التوصيل: ' + money + ' ' + CUR + parts + ' + التوصيل ' + appliedFee)
        : (freeShip
          ? ('الإجمالي شامل التوصيل: ' + money + ' ' + CUR + parts + ' + التوصيل مجاني')
          : (feeR === 0
            ? ('الإجمالي: ' + money + ' ' + CUR + ' · التوصيل مش متاح للمحافظة دي')
            : ('الإجمالي: ' + money + ' ' + CUR + parts + ' · هيتحسب شامل التوصيل لما تختار المحافظة')));
      totalEl.textContent = head + (n > 0 ? (isTransfer() ? ' · عربون مدفوع: ' + paidAmount() + ' جنيه · الباقي عند الاستلام: ' + Math.max(0, money - paidAmount()) + ' جنيه' : ' · الدفع كله عند الاستلام') : '');
      var fsEl = document.getElementById('freeShip');
      if(fsEl) fsEl.hidden = n === 0;
      var promoEl = document.getElementById('promo');
      if(promoEl) promoEl.hidden = (n === 0) || !DISCOUNT_ACTIVE;
      var pn = document.getElementById('promoNote');
      if(pn && discountOn){
        if(goods < DISCOUNT_MIN){ pn.textContent = 'الخصم بيتوقف لحد ما البضاعة توصل ' + DISCOUNT_MIN + ' جنيه.'; pn.className = 'f-note bad'; pn.hidden = false; }
        else { pn.textContent = 'اتفعّل: خصم ' + DISCOUNT_PCT + '% على البضاعة (' + disc + ' جنيه).'; pn.className = 'f-note'; pn.hidden = false; }
      }
      paintPay();
      var gn = document.getElementById('govNote');
      if(gn){
        if(!gv.value){ gn.hidden = true; }
        else if(feeR === 0){ gn.textContent = 'مش بنوصل لمحافظة ' + gv.value + ' لسه. اختار محافظة تانية، أو كلّمنا على واتساب.'; gn.className = 'f-note bad'; gn.hidden = false; }
        else if(feeR > 0){ var dnote = daysFor(gv.value); gn.textContent = 'التوصيل لمحافظة ' + gv.value + ': ' + feeR + ' ' + CUR + (dnote ? ' · المدة: ' + dnote : '') + '.'; gn.className = 'f-note'; gn.hidden = false; }
        else { gn.hidden = true; }
      }
      phEl.textContent = NOTE; phEl.hidden = !(NOTE && n > 0);
      form.hidden = n === 0;
      send.disabled = n === 0;
      if(confirmEl) confirmEl.hidden = true;
      if(doneEl) doneEl.hidden = true;
      [].forEach.call(linesEl.querySelectorAll('.line[data-k]'), function(li){
        var r = rs[+li.dataset.k];
        li.querySelector('.plus').addEventListener('click', function(){
          cart.forEach(function(l){ if(l.id === r.id && l.size === r.size) l.qty = Math.min(99, l.qty + 1); });
          save(); badges(); render();
        });
        li.querySelector('.minus').addEventListener('click', function(){
          cart.forEach(function(l){ if(l.id === r.id && l.size === r.size) l.qty -= 1; });
          cart = cart.filter(function(l){ return l.qty > 0; });
          save(); badges(); render();
        });
        li.querySelector('.rm').addEventListener('click', function(){
          cart = cart.filter(function(l){ return !(l.id === r.id && l.size === r.size); });
          save(); badges(); render();
        });
      });
    }
    FIELDS.concat([[ar2]]).forEach(function(f){ f[0].addEventListener('input', render); f[0].addEventListener('change', render); });
    send.addEventListener('click', function(e){
      e.preventDefault();
      if(count() === 0){ miss.textContent = 'اختار منتج الأول من المنتجات.'; miss.hidden = false; return; }
      var soldOut = rows().filter(function(r){ return stockState(r.id, r.size) === 'out'; });
      if(soldOut.length){
        miss.textContent = 'الحجم ده خلص: ' + soldOut.map(function(r){ return r.name + ' ' + r.label; }).join('، ') + '. شيله من السلة الأول أو اختار حجم تاني.';
        miss.hidden = false; return;
      }
      if(ad.value.trim().length < 5){
        miss.textContent = 'اكتب العنوان بالتفصيل: الشارع وعلامة مميزة'; miss.hidden = false; ad.classList.add('bad'); ad.focus(); return;
      }
      if(em && !em.value.trim()){
        miss.textContent = 'اكتب بريدك الإلكتروني، عليه بيوصلك تأكيد الطلب.'; miss.hidden = false; em.classList.add('bad'); em.focus(); return;
      }
      if(em && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(em.value.trim())){
        miss.textContent = 'اكتب بريد إلكتروني صح، زي name@example.com'; miss.hidden = false; em.classList.add('bad'); em.focus(); return;
      }
      if(feeFor(gv.value) === 0){
        miss.textContent = 'مش بنوصل لمحافظة ' + gv.value + ' لسه. اختار محافظة تانية، أو كلّمنا على واتساب ونشوف إمكانية التوصيل.';
        miss.hidden = false; gv.focus(); return;
      }
      var m = missing().slice();
      if(fval([tel]) && tel.value.replace(/\D/g, '').length < 8) m.push([tel, 'رقم موبايل صح']);
      FIELDS.forEach(function(f){ f[0].classList.toggle('bad', !fval(f)); });
      if(fval([tel]) && tel.value.replace(/\D/g, '').length < 8) tel.classList.add('bad');
      if(ar.value === OTHER) ar2.classList.toggle('bad', !ar2.value.trim());
      if(m.length){
        miss.textContent = 'كمّل: ' + m.map(function(f){ return f[1]; }).join('، ');
        miss.hidden = false;
        (m[0][0] === ar && ar.value === OTHER ? ar2 : m[0][0]).focus();
        return;
      }
      miss.hidden = true;
      confirmBody.innerHTML = reviewHtml();
      orderCode = '';
      hideAll();
      confirmEl.hidden = false;
      confirmEl.scrollIntoView({ behavior:'smooth', block:'start' });
    });
    if(placeBtn) placeBtn.addEventListener('click', submitOrder);
    if(retryBtn) retryBtn.addEventListener('click', submitOrder);
    if(failEdit) failEdit.addEventListener('click', function(){
      failEl.hidden = true;
      confirmEl.hidden = false;
      confirmEl.scrollIntoView({ behavior:'smooth', block:'start' });
    });
    if(editBtn) editBtn.addEventListener('click', function(){
      confirmEl.hidden = true;
      form.scrollIntoView({ behavior:'smooth', block:'start' });
      nm.focus();
    });
    window.addEventListener('beforeunload', function(){
      try{ localStorage.setItem('sallati_form_v1', JSON.stringify({ name:nm.value, tel:tel.value, gov:gv.value, addr:ad.value, mail:(em ? em.value : '') })); }catch(e){}
    });
    [].forEach.call(document.querySelectorAll('input[name="paymethod"]'), function(r){ r.addEventListener('change', paintPay); });
    paintPay();
    fillAreas();
    loadStock(render);
    try{ var k2 = JSON.parse(localStorage.getItem('sallati_form_v1') || '{}'); if(k2.area){ if([].some.call(ar.options, function(o){ return o.value === k2.area; })) ar.value = k2.area; else if(k2.area){ ar.value = OTHER; ar2.value = k2.area; ar2w.hidden = false; } } }catch(e){}
    render();
  }
})();

/* Product reviews: read what is published, and let a customer add one.
   A submitted review is written to the store's own /api/reviews and shows on the page straight
   away, the same moment the customer sees the thank-you line. The owner can remove any review
   from the panel («التقييمات» tab). */
(function(){
  var box = document.querySelector('.reviews');
  if(!box) return;
  var S = window.SALLATI || {};
  var pid = box.getAttribute('data-pid') || '';
  var pname = box.getAttribute('data-name') || '';
  var top = document.getElementById('pdpRate');
  var chip = document.getElementById('buyerRate');
  var sum = document.getElementById('revSum');
  var list = document.getElementById('revList');
  var empty = document.getElementById('revEmpty');
  var form = document.getElementById('revForm');
  var noteEl = document.getElementById('revNote');
  var rating = 0;

  function esc(v){ return String(v == null ? '' : v).replace(/[&<>"]/g, function(c){ return ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'})[c]; }); }
  function stars(a){ var pct = Math.max(0, Math.min(100, (a / 5) * 100));
    return '<span class="stars" aria-hidden="true"><span class="fill" style="width:' + pct + '%">★★★★★</span>★★★★★</span>'; }
  function count(n){ return n + (n === 1 ? ' تقييم' : ' تقييمات'); }

  var MIN_REVIEWS = 1;   // the reviews block appears as soon as one review is approved
  function returnsLine(){
    var el = document.getElementById('revReturns');
    if(!el){
      el = document.createElement('p');
      el.id = 'revReturns';
      el.className = 'rev-returns';
      el.textContent = 'لو فيه أي مشكلة بنستبدل أو نرجّع';
      box.insertBefore(el, box.firstChild);
    }
    return el;
  }

  function paint(data){
    var d = data && data.items ? data.items[pid] : null;
    var n = (d && d.n) ? d.n : 0;
    var ret = returnsLine();
    if(n < MIN_REVIEWS){
      // fewer than MIN_REVIEWS approved reviews: hide the block (heading, summary, list) and put
      // the returns promise in its place. The «قيّم المنتج» form stays, so customers can still add one.
      box.classList.add('no-reviews');
      if(empty) empty.hidden = true;
      if(sum) sum.hidden = true;
      if(top) top.hidden = true;
      if(chip) chip.hidden = true;
      if(list) list.innerHTML = '';
      ret.hidden = false;
      return;
    }
    box.classList.remove('no-reviews');
    ret.hidden = true;
    var line = stars(d.avg) + ' <b>' + d.avg + '</b> من 5 · ' + count(d.n);
    if(top){ top.innerHTML = line; top.hidden = false; }
    if(chip){ chip.innerHTML = stars(d.avg) + ' <b>' + d.avg + '</b> <span class="cnt">(' + d.n + ')</span>'; chip.hidden = false; }
    if(sum){ sum.innerHTML = line; sum.hidden = false; }
    if(list){
      list.innerHTML = d.items.map(function(it){
        return '<li><div class="rev-meta"><b>' + esc(it.n || 'عميل') + '</b>' +
          stars(it.a) +
          (it.d ? '<span class="rev-d">' + esc(it.d) + '</span>' : '') + '</div>' +
          '<p>' + esc(it.t) + '</p></li>';
      }).join('');
    }
    if(empty) empty.hidden = true;
  }

  function load(){
    try{
      fetch('/api/reviews', { cache:'no-store' })
        .then(function(r){ return r.ok ? r.json() : null; })
        .then(paint)
        .catch(function(){ paint(null); });
    }catch(e){ paint(null); }
  }
  load();

  if(!form) return;
  var btns = [].slice.call(form.querySelectorAll('.rs'));
  function paintStars(){
    btns.forEach(function(b){
      var v = +b.getAttribute('data-v');
      b.classList.toggle('on', v <= rating);
      b.setAttribute('aria-checked', String(v === rating));
    });
  }
  btns.forEach(function(b){ b.addEventListener('click', function(){ rating = +b.getAttribute('data-v'); paintStars(); }); });
  function say(t, bad){ if(!noteEl) return; noteEl.textContent = t; noteEl.className = 'rev-note' + (bad ? ' bad' : ''); noteEl.hidden = false; }


  // The owner is told about every held review by email, through the same Web3Forms form the
  // order notification uses. Web3Forms only accepts browser submissions, so this has to happen
  // here rather than in the function. A failure must never affect the reviewer.
  function notifyOwner(res, nmv, txv, rt){
    try{
      var W = window.SALLATI || {};
      if(!W.WEB3FORMS || !window.SALLATI_MAIL) return;
      var h1 = document.querySelector('h1');
      var pname = h1 ? h1.textContent.trim() : pid;
      var payload = {
        access_key: W.WEB3FORMS,
        subject: 'تقييم جديد مستني قرارك — ' + pname + ' (' + rt + '/5)',
        from_name: 'سَلّتي — التقييمات',
        botcheck: false,
        'كود التقييم': String((res && res.id) || ''),
        'المنتج': pname + ' (' + pid + ')',
        'الاسم': nmv,
        'النجوم': rt + '/5',
        'النص': txv,
        'الحالة': 'مستني قرارك — رد «انشر» عشان ينزل على الموقع، أو «امسح» عشان يتمسح.'
      };
      window.SALLATI_MAIL.add(payload);
      window.SALLATI_MAIL.send(payload, 0);
    }catch(e){}
  }

  form.addEventListener('submit', function(e){
    e.preventDefault();
    var nm = document.getElementById('revName'), tx = document.getElementById('revText');
    var send = document.getElementById('revSend');
    if(!rating){ say('اختار كام نجمة الأول.', true); return; }
    if(!nm.value.trim()){ say('اكتب اسمك.', true); nm.focus(); return; }
    if(!tx.value.trim()){ say('اكتب رأيك في المنتج.', true); tx.focus(); return; }
    send.disabled = true; say('بنبعت…');
    fetch('/api/reviews', {
      method:'POST',
      headers:{ 'Content-Type':'application/json', 'Accept':'application/json' },
      body: JSON.stringify({ pid: pid, name: nm.value.trim(), rating: rating, text: tx.value.trim() })
    }).then(function(r){ return r.json().catch(function(){ return null; }); }).then(function(j){
      send.disabled = false;
      if(j && j.ok === true){
        notifyOwner(j, nm.value.trim(), tx.value.trim(), rating);
        form.reset(); rating = 0; paintStars();
        say('وصلنا تقييمك، شكرًا! هنراجعه وينزل على الصفحة.');
        load();
      } else {
        say((j && j.msg) ? String(j.msg) : 'مقدرناش نبعت التقييم دلوقتي. جرّب تاني، أو ابعتلنا على واتساب.', true);
      }
    }).catch(function(){
      send.disabled = false;
      say('مقدرناش نبعت التقييم دلوقتي. جرّب تاني، أو ابعتلنا على واتساب.', true);
    });
  });
})();

// Product page: live delivery window for the governorate the customer picks.
(function(){
  var sel = document.getElementById('pdpGov');
  if(!sel) return;
  var line = document.getElementById('pdpShipLine');
  var S2 = window.SALLATI || {};
  var D = S2.GOV_DAYS || {}, OTHER = S2.GOV_DAYS_OTHER || '';
  var FORM_KEY = 'sallati_form_v1';
  function fmt(g){
    if(!g) return '';
    var d = D[g] || OTHER;
    return d ? g + ': ' + d + '، السبت للخميس.' : '';
  }
  function paint(){
    var t = fmt(sel.value);
    if(t){ line.textContent = t; line.className = 'ship-line'; }
    else { line.textContent = 'اختار محافظتك ونقولك الطلب هيوصل امتى.'; line.className = 'ship-line empty'; }
  }
  function remember(g){
    try{
      var o = {};
      try{ o = JSON.parse(localStorage.getItem(FORM_KEY) || '{}') || {}; }catch(e){ o = {}; }
      if(typeof o !== 'object') o = {};
      o.gov = g;
      localStorage.setItem(FORM_KEY, JSON.stringify(o));
    }catch(e){}
  }
  try{
    var saved = JSON.parse(localStorage.getItem(FORM_KEY) || '{}');
    if(saved && saved.gov && [].some.call(sel.options, function(o){ return o.value === saved.gov; })) sel.value = saved.gov;
  }catch(e){}
  sel.addEventListener('change', function(){ paint(); if(sel.value) remember(sel.value); });
  paint();
})();

try{ SALLATI_MAIL.flush(); }catch(e){}

// Delivery price up front: cheapest real fee on product pages, live fees on /shipping.
(function(){
  var S = window.SALLATI || {}, F = S.GOV_FEES || {}, CUR = S.CUR || 'جنيه';
  var vals = [];
  for (var k in F) { if (Object.prototype.hasOwnProperty.call(F, k) && typeof F[k] === 'number' && F[k] > 0) vals.push(F[k]); }
  var min = vals.length ? Math.min.apply(null, vals) : 0;
  [].forEach.call(document.querySelectorAll('[data-ship-min]'), function(el){
    if (min) el.textContent = 'التوصيل من ' + min + ' ' + CUR + '، حسب المحافظة';
  });
  [].forEach.call(document.querySelectorAll('.ship-tbl tbody tr[data-gov]'), function(tr){
    var g = tr.getAttribute('data-gov'), cell = tr.querySelector('.ship-fee');
    if (!cell || !Object.prototype.hasOwnProperty.call(F, g)) return;
    var f = F[g];
    if (typeof f !== 'number') return;
    cell.textContent = f > 0 ? (f + ' ' + CUR) : 'مش متاح';
  });
})();

// First-order code strip: shown on the product page and the cart, dismissible for good.
(function(){
  var KEY = 'sallati_promo_strip_v1';
  var bars = [].slice.call(document.querySelectorAll('[data-promo-strip]'));
  if (!bars.length) return;
  var off = false;
  try { off = localStorage.getItem(KEY) === 'off'; } catch(e) {}
  bars.forEach(function(b){ if (off) b.hidden = true; });
  bars.forEach(function(b){
    var x = b.querySelector('[data-promo-strip-x]');
    if (x) x.addEventListener('click', function(){ b.hidden = true; try { localStorage.setItem(KEY, 'off'); } catch(e) {} });
  });
})();
