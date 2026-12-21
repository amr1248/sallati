// Wishlist: a heart on each product card and on the product page, kept in this browser only.
// It reads and writes one localStorage key and never touches the cart, prices or the page layout
// beyond the small round button it adds.
(function () {
  var KEY = 'sallati_wish_v1';
  var S = window.SALLATI || {};
  var HEART = '<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20.2s-7.2-4.5-7.2-9.6A3.95 3.95 0 0 1 12 7.9a3.95 3.95 0 0 1 7.2 2.7c0 5.1-7.2 9.6-7.2 9.6z"/></svg>';

  function load() {
    try {
      var v = JSON.parse(localStorage.getItem(KEY) || '[]');
      if (!Array.isArray(v)) return [];
      return v.filter(function (x) { return typeof x === 'string' && x; });
    } catch (e) { return []; }
  }
  function save(list) {
    try { localStorage.setItem(KEY, JSON.stringify(list)); } catch (e) {}
  }
  function has(id) { return load().indexOf(id) > -1; }
  function remove(id) {
    save(load().filter(function (x) { return x !== id; }));
    paint();
  }
  function toggle(id) {
    var list = load(), i = list.indexOf(id);
    if (i > -1) list.splice(i, 1); else list.push(id);
    save(list); paint();
    return i === -1;
  }
  window.SallatiWish = { load: load, has: has, toggle: toggle, remove: remove };

  function paint() {
    [].forEach.call(document.querySelectorAll('[data-wish]'), function (b) {
      var id = b.getAttribute('data-wish');
      var on = has(id);
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
      var name = b.getAttribute('data-name') || '';
      b.setAttribute('aria-label', (on ? 'شيل من المفضلة: ' : 'ضيف للمفضلة: ') + name);
    });
  }

  function button(id, name) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'wish-btn';
    b.setAttribute('data-wish', id);
    b.setAttribute('data-name', name || '');
    b.innerHTML = HEART;
    b.addEventListener('click', function (ev) {
      ev.preventDefault();
      ev.stopPropagation();
      toggle(id);
    });
    return b;
  }

  function initCards() {
    [].forEach.call(document.querySelectorAll('.card a[href^="/p/"]'), function (a) {
      var m = a.getAttribute('href').match(/\/p\/([^\/]+)\//);
      if (!m) return;
      var card = a.parentNode;
      while (card && card.className.indexOf('card') < 0) card = card.parentNode;
      if (!card || card.querySelector('.wish-btn')) return;
      var h3 = a.querySelector('h3');
      card.appendChild(button(m[1], h3 ? h3.textContent.trim() : ''));
    });
  }

  function initPdp() {
    var pdp = document.querySelector('.pdp');
    if (!pdp || pdp.querySelector('.wish-btn')) return;
    var id = pdp.getAttribute('data-id') || (location.pathname.match(/\/p\/([^\/]+)/) || [])[1];
    if (!id) return;
    var h1 = pdp.querySelector('h1');
    pdp.appendChild(button(id, h1 ? h1.textContent.trim() : ''));
  }

  function init() { initCards(); initPdp(); paint(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
