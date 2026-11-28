'use strict';
function closeNavigation(){const button=$('#menu-toggle');button.setAttribute('aria-expanded','false');button.setAttribute('aria-label','Mở điều hướng');$('.site-header').classList.remove('menu-open');}
$('#menu-toggle').addEventListener('click',()=>{const open=$('#menu-toggle').getAttribute('aria-expanded')!=='true';$('#menu-toggle').setAttribute('aria-expanded',String(open));$('#menu-toggle').setAttribute('aria-label',open?'Đóng điều hướng':'Mở điều hướng');$('.site-header').classList.toggle('menu-open',open);if(open)$('.site-nav a').focus();});
$('.skip-link').addEventListener('click',e=>{e.preventDefault();$('#content').focus();$('#content').scrollIntoView({block:'start'});});
document.addEventListener('click',e=>{if(e.target.closest('.site-nav a')||!e.target.closest('.site-header'))closeNavigation();});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&$('#menu-toggle').getAttribute('aria-expanded')==='true'){closeNavigation();$('#menu-toggle').focus();}});
window.addEventListener('hashchange',closeNavigation);

if((!window.HMSAccount||window.HMSAccount.ready())&&location.hash==='#settings')openConnectionPopup();
