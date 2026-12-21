(function () {
  'use strict';
  var menu = document.querySelector('#menuSheet .menu-list');
  if (!menu) return;
  var install = document.createElement('button');
  install.type = 'button';
  install.className = 'btn pwa-install';
  install.textContent = 'ثبّت تطبيق سَلّتي';
  install.style.display = 'none';
  menu.appendChild(install);
  var offer;
  var standalone = window.matchMedia('(display-mode: standalone)');
  function update() { install.style.display = (!offer || standalone.matches || navigator.standalone === true) ? 'none' : '';  }
  window.addEventListener('beforeinstallprompt', function (event) {
    event.preventDefault();
    offer = event;
    update();
  });
  window.addEventListener('appinstalled', function () { offer = null; update(); });
  install.addEventListener('click', async function () {
    if (!offer) return;
    var event = offer;
    offer = null;
    update();
    try { await event.prompt(); } catch (_) {}
  });
})();
