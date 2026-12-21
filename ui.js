(function(){
  function waUrl(phone, text){ return 'https://wa.me/' + phone + '?text=' + encodeURIComponent(text); }
  function openWA(phone, text){
    var url = waUrl(phone, text);
    window.__lastWA = url;
    window.location.href = url;
  }
  var EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

  /* ---- menu sheet ---- */
  var btn = document.getElementById('menuBtn');
  var sheet = document.getElementById('menuSheet');
  if (btn && sheet){
    var lastFocus = null;
    function show(){
      lastFocus = document.activeElement;
      sheet.hidden = false;
      btn.setAttribute('aria-expanded', 'true');
      var x = sheet.querySelector('.sheet-x');
      if (x) x.focus();
    }
    function hide(){
      sheet.hidden = true;
      btn.setAttribute('aria-expanded', 'false');
      if (lastFocus && lastFocus.focus) lastFocus.focus();
    }
    btn.addEventListener('click', function(){ if (sheet.hidden) show(); else hide(); });
    [].forEach.call(sheet.querySelectorAll('[data-close]'), function(el){ el.addEventListener('click', hide); });
    document.addEventListener('keydown', function(e){ if (e.key === 'Escape' && !sheet.hidden) hide(); });
  }

  /* ---- top strip: the panel owns its text and its on/off switch ---- */
  var pb = document.querySelector('.promo-bar');
  if (pb){
    fetch('https://sallati-panel.pages.dev/api/rules.json', { cache: 'no-store' })
      .then(function(r){ return r.ok ? r.json() : null; })
      .then(function(j){
        var p = j && j.promo;
        if (!p) return;
        if (p.on === false){ if (pb.parentNode) pb.parentNode.removeChild(pb); return; }
        if (!p.text) return;
        var items = pb.querySelectorAll('.promo-item');
        for (var i = 0; i < items.length; i++) items[i].textContent = p.text;
        var track = pb.querySelector('.promo-track');
        var w = items.length ? items[0].offsetWidth : 0;
        if (track && w > 0) track.style.animationDuration = Math.max(12, Math.round(w / 24)) + 's';
      })
      .catch(function(){});
  }

  /* ---- newsletter ---- */
  var nf = document.getElementById('newsForm');
  if (nf){
    var ne = document.getElementById('newsEmail');
    var nok = document.getElementById('newsOk');
    var nerr = document.getElementById('newsErr');
    var nsending = false;
    nf.addEventListener('submit', function(e){
      e.preventDefault();
      var v = (ne.value || '').trim();
      if (!EMAIL.test(v)){ ne.classList.add('bad'); ne.focus(); if (nok) nok.hidden = true; if (nerr){ nerr.textContent = 'اكتب بريد إلكتروني كامل زي name@example.com.'; nerr.hidden = false; } return; }
      var btn = nf.querySelector('button');
      var done = function(ok){
        nsending = false;
        if (btn) btn.disabled = false;
        if (nok) nok.hidden = !ok;
        if (nerr) nerr.hidden = ok;
        if (ok) ne.value = '';
      };
      nsending = true;
      if (btn) btn.disabled = true;
      if (nok) nok.hidden = true;
      if (nerr) nerr.hidden = true;
      fetch('https://sallati-panel.pages.dev/api/subscribe', {
        method:'POST',
        mode:'cors',
        headers:{ 'Content-Type':'application/json', 'Accept':'application/json' },
        body: JSON.stringify({ email:v })
      }).then(function(r){ return r.json().catch(function(){ return {}; }).then(function(j){ return { ok:r.ok, j:j }; }); })
        .then(function(res){
          var j = res.j || {};
          if (res.ok && (j.ok === true || j.duplicate === true)) { done(true); return; }
          if (nerr && j.msg) nerr.textContent = j.msg;
          done(false);
        })
        .catch(function(){ done(false); });
    });
    ne.addEventListener('input', function(){ ne.classList.remove('bad'); });
  }

  /* ---- contact form ---- */
  var cf = document.getElementById('cform');
  if (cf){
    var f = {
      name: document.getElementById('cf-name'),
      email: document.getElementById('cf-email'),
      phone: document.getElementById('cf-phone'),
      msg: document.getElementById('cf-msg')
    };
    var miss = document.getElementById('cf-miss');
    cf.addEventListener('submit', function(e){
      e.preventDefault();
      var bad = [];
      if (!f.name.value.trim()) bad.push([f.name, 'الاسم']);
      if (!EMAIL.test(f.email.value.trim())) bad.push([f.email, 'البريد الإلكتروني']);
      if (f.phone.value.replace(/\D/g, '').length < 8) bad.push([f.phone, 'رقم الموبايل']);
      if (!f.msg.value.trim()) bad.push([f.msg, 'رسالتك']);
      Object.keys(f).forEach(function(k){
        var hit = false;
        for (var i = 0; i < bad.length; i++) if (bad[i][0] === f[k]) hit = true;
        f[k].classList.toggle('bad', hit);
      });
      if (bad.length){
        miss.textContent = 'كمّل: ' + bad.map(function(b){ return b[1]; }).join('، ');
        miss.hidden = false;
        bad[0][0].focus();
        return;
      }
      miss.hidden = true;
      var text = 'رسالة من صفحة تواصل معنا\n'
        + 'الاسم: ' + f.name.value.trim() + '\n'
        + 'البريد الإلكتروني: ' + f.email.value.trim() + '\n'
        + 'رقم الموبايل: ' + f.phone.value.trim() + '\n'
        + 'الرسالة: ' + f.msg.value.trim();
      openWA(cf.getAttribute('data-wa'), text);
    });
    Object.keys(f).forEach(function(k){ f[k].addEventListener('input', function(){ f[k].classList.remove('bad'); }); });
  }
})();
