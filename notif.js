// زر تفعيل إشعارات الموبايل بعد ما الطلب يتسجل.
// الكلام اللي على الزرار في سطر واحد تحت عشان يتغير بسهولة.
(function () {
  var LABEL = 'فعّل الإشعارات تعرف أول ما ينزل جديد';
  var API = 'https://sallati-panel.pages.dev';
  var box = document.getElementById('notifOpt');
  if (!box) return;
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || typeof Notification === 'undefined') return;
  box.innerHTML = '<button type="button" class="btn btn-ghost notif-btn">' + LABEL + '</button><div class="notif-msg mut"></div>';
  var btn = box.querySelector('.notif-btn');
  function say(t) { var m = box.querySelector('.notif-msg'); if (m) m.textContent = t || ''; }
  function keyBytes(s) {
    var k = String(s || '').replace(/-/g, '+').replace(/_/g, '/');
    while (k.length % 4) k += '=';
    var bin = atob(k), arr = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
    return arr;
  }
  try {
    navigator.serviceWorker.register('/sw.js').then(function (reg) {
      return reg.pushManager.getSubscription().then(function (sub) { if (!sub) box.hidden = false; });
    }).catch(function () { });
  } catch (e) { }
  btn.addEventListener('click', function () {
    btn.disabled = true;
    say('بنجهز الإشعارات…');
    var reg;
    navigator.serviceWorker.register('/sw.js').then(function (r) {
      reg = r;
      return fetch(API + '/api/push', { cache: 'no-store' });
    }).then(function (r) { return r.json(); }).then(function (j) {
      if (!j || !j.key) throw new Error('key');
      return Notification.requestPermission().then(function (p) {
        if (p !== 'granted') throw new Error('denied');
        return reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(j.key) });
      });
    }).then(function (sub) {
      return fetch(API + '/api/push?aud=customer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(sub)
      });
    }).then(function (r) { return r.json(); }).then(function (j) {
      if (j && j.ok) { box.innerHTML = '<div class="mut">تمام — هنعلمك أول ما ينزل جديد ✓</div>'; return; }
      throw new Error('save');
    }).catch(function (e) {
      say(e && e.message === 'denied' ? 'المتصفح رفض الإشعارات. تقدر تسمح بيها من إعدادات المتصفح.' : 'مقدرناش نفعّل الإشعارات دلوقتي.');
      btn.disabled = false;
    });
  });
})();
