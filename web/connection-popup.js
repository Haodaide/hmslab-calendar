'use strict';
let connectionReturnFocus=null;

function connectionPopupBody(){
  const connected=isConnected(),profile=googleSession.profile,working=calendarWorking||googleSession.pending;
  return `<div class="connection-popup-header"><span class="connection-google-icon">${googleIcon}</span><h2 id="connection-title" tabindex="-1">Google Calendar</h2><button type="button" class="connection-close" data-close-connection aria-label="Đóng kết nối">×</button></div><div class="connection-popup-body">
    ${connected?`<div class="google-account"><span class="google-avatar">${esc((profile?.name||'G').slice(0,1).toUpperCase())}</span><div><strong>${esc(profile?.name||'Tài khoản Google')}</strong><span>${esc(profile?.email||'Đã kết nối trong phiên này')}</span></div><span class="connection-account-check" aria-label="Đã kết nối">✓</span></div><label class="connection-time" for="start-time"><span>Bắt đầu làm việc</span><input id="start-time" type="time" value="${esc(state.settings.start)}"></label><button type="button" class="button primary google-sync-button" data-action="sync-google" ${working?'disabled':''}>${calendarWorking?'Đang đồng bộ…':'Đồng bộ lịch'}</button><div class="connection-account-actions"><button type="button" class="text-button" data-action="connect" ${working?'disabled':''}>Đổi tài khoản</button><button type="button" class="text-button" data-action="disconnect" ${working?'disabled':''}>Ngắt kết nối</button></div>`:`<p class="connection-intro">Đăng nhập để đưa kế hoạch hôm nay lên lịch Google.</p><button type="button" class="button google-signin" data-action="connect" ${working?'disabled':''}>${googleIcon}<span>${googleSession.pending?'Đang đăng nhập…':'Đăng nhập bằng Google'}</span></button>`}
    <div id="google-feedback" class="google-feedback ${googleSession.error?'error':''}" role="status" aria-live="polite">${esc(googleSession.error||googleSession.message)}</div>${connected&&googleSession.lastSync?`<p class="google-last-sync">Đồng bộ lúc ${new Date(googleSession.lastSync).toLocaleTimeString('vi-VN',{hour:'2-digit',minute:'2-digit'})}</p>`:''}</div>`;
}

function refreshConnectionPopup(){
  const dialog=$('#connection-dialog');if(!dialog?.open)return;
  const active=document.activeElement,focusId=dialog.contains(active)?active.id:'',focusAction=dialog.contains(active)?active.dataset.action:'';
  dialog.innerHTML=connectionPopupBody();
  if(focusId)dialog.querySelector('#'+CSS.escape(focusId))?.focus({preventScroll:true});
  else if(focusAction)dialog.querySelector('[data-action="'+CSS.escape(focusAction)+'"]')?.focus({preventScroll:true});
  mountGoogleConnection();
}

function openConnectionPopup(){
  const dialog=$('#connection-dialog');
  if(location.hash==='#settings')history.replaceState(null,'','#'+(document.body.dataset.page||'today'));
  if(dialog.open){refreshConnectionPopup();return;}
  connectionReturnFocus=document.activeElement;
  dialog.innerHTML=connectionPopupBody();dialog.showModal();document.body.classList.add('connection-open');
  document.querySelectorAll('a[href="#settings"]').forEach(link=>{link.setAttribute('aria-expanded','true');link.classList.add('connection-active');});
  $('#connection-title').focus({preventScroll:true});mountGoogleConnection();
}

function openDataPopup(configure=false){
  closeConnectionPopup();
  modal('Dữ liệu của bạn',`<p class="popup-description">Lưu bản sao hoặc chuyển dữ liệu sang trình duyệt khác.</p><div class="inline-actions"><button type="button" class="button" data-action="backup">Xuất bản sao .json</button><button type="button" class="button" data-action="import">Nhập bản sao lưu</button></div>${storageBlocked?'<div class="notice">Dữ liệu cũ đang được bảo vệ. Hãy tải tệp gốc trước khi khôi phục.</div><button type="button" class="button" data-action="raw-backup">Tải dữ liệu gốc</button>':''}<details class="data-options"><summary>Tùy chọn khác</summary><button type="button" class="button danger" data-action="reset">Xóa dữ liệu tài khoản</button></details><details class="data-options" id="google-app-config"><summary>Thiết lập Google</summary><label class="field">OAuth Client ID<input id="client-id" value="${esc(configuredGoogleClient())}" autocomplete="off"></label><button type="button" class="button" data-action="save-google-config">Lưu thiết lập</button></details>`,'<button type="button" class="button" data-action="close">Đóng</button>');
  if(configure){$('#google-app-config').open=true;$('#client-id').focus();}
}

document.addEventListener('click',e=>{
  const link=e.target.closest('a[href="#settings"]');
  if(link){e.preventDefault();openConnectionPopup();return;}
  if(e.target.closest('[data-close-connection]'))closeConnectionPopup();
},true);

function closeConnectionPopup(){
  $('#connection-dialog').close();
  finishConnectionClose();
}
function finishConnectionClose(){
  if($('#connection-dialog').open)return;
  document.body.classList.remove('connection-open');
  document.querySelectorAll('a[href="#settings"]').forEach(link=>{link.setAttribute('aria-expanded','false');link.classList.remove('connection-active');});
  if(!document.querySelector('dialog[open]')){
    const target=connectionReturnFocus?.isConnected?connectionReturnFocus:$('.nav-settings');target?.focus({preventScroll:true});
  }
}
document.querySelector('#connection-dialog').addEventListener('close',finishConnectionClose);
let connectionOutsideStart=false;
const outsideConnection=e=>{const r=$('#connection-dialog').getBoundingClientRect();return e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom;};
document.querySelector('#connection-dialog').addEventListener('pointerdown',e=>{connectionOutsideStart=e.target===$('#connection-dialog')&&outsideConnection(e);});
document.querySelector('#connection-dialog').addEventListener('click',e=>{if(connectionOutsideStart&&e.target===$('#connection-dialog')&&outsideConnection(e))closeConnectionPopup();connectionOutsideStart=false;});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&$('#connection-dialog').open){e.preventDefault();closeConnectionPopup();}});