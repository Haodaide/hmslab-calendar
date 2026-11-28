'use strict';
const CALENDAR_SCOPE='https://www.googleapis.com/auth/calendar.events';
const googleSession={profile:null,pending:false,sdk:'idle',error:'',message:'',lastSync:null,range:null};
let googleSDKPromise=null;
const googleIcon=`<svg aria-hidden="true" width="20" height="20" viewBox="0 0 48 48"><path fill="#4285F4" d="M43.6 24.5c0-1.4-.1-2.8-.4-4.1H24v7.8h11a9.4 9.4 0 0 1-4.1 6.2v5.2h6.6c3.9-3.6 6.1-8.8 6.1-15.1Z"/><path fill="#34A853" d="M24 44c5.5 0 10.1-1.8 13.5-4.9l-6.6-5.2c-1.8 1.2-4.1 1.9-6.9 1.9-5.3 0-9.9-3.6-11.5-8.4H5.7v5.3A20.4 20.4 0 0 0 24 44Z"/><path fill="#FBBC05" d="M12.5 27.4a12.3 12.3 0 0 1 0-7.8v-5.3H5.7a20.3 20.3 0 0 0 0 18.4l6.8-5.3Z"/><path fill="#EA4335" d="M24 11.2c3 0 5.6 1 7.7 3l5.7-5.7A19.2 19.2 0 0 0 24 3a20.4 20.4 0 0 0-18.3 11.3l6.8 5.3C14.1 14.8 18.7 11.2 24 11.2Z"/></svg>`;

function configuredGoogleClient(){return (state.settings.clientId||window.HMSLAB_CONFIG?.googleClientId||'').trim();}
function validGoogleClient(id){return /^[\w.-]+\.apps\.googleusercontent\.com$/.test(id);}
function openGoogleConfiguration(){openDataPopup(true);}


function loadGIS(){
  if(window.google?.accounts?.oauth2)return Promise.resolve();
  if(googleSDKPromise)return googleSDKPromise;
  googleSession.sdk='loading';
  googleSDKPromise=new Promise((resolve,reject)=>{
    const script=document.createElement('script');script.id='gis';script.src='https://accounts.google.com/gsi/client';script.async=true;
    const timer=setTimeout(()=>finish(new Error('Google chưa tải xong. Kiểm tra mạng rồi bấm Thử lại.')),15000);
    function finish(error){clearTimeout(timer);script.onload=null;script.onerror=null;if(error){script.remove();googleSDKPromise=null;googleSession.sdk='error';reject(error);}else{googleSession.sdk='ready';resolve();}}
    script.onload=()=>window.google?.accounts?.oauth2?finish():finish(new Error('Không khởi tạo được đăng nhập Google.'));
    script.onerror=()=>finish(new Error('Không tải được Google. Kiểm tra kết nối mạng rồi thử lại.'));
    document.querySelector('#gis')?.remove();document.head.append(script);
  });
  return googleSDKPromise;
}

function mountGoogleConnection(){
  if(!validGoogleClient(configuredGoogleClient())||window.google?.accounts?.oauth2||googleSession.sdk==='error')return;
  const button=$('[data-action="connect"]');if(button){button.disabled=true;button.innerHTML=googleIcon+'<span>Đang chuẩn bị Google…</span>';}
  loadGIS().then(()=>{
    const current=$('[data-action="connect"]');if(current){current.disabled=calendarWorking||googleSession.pending;current.innerHTML=googleIcon+'<span>'+ (isConnected()?'Đổi tài khoản Google':'Đăng nhập bằng Google')+'</span>';}
  }).catch(error=>{googleSession.error=error.message;const current=$('[data-action="connect"]');if(current){current.disabled=false;current.innerHTML=googleIcon+'<span>Thử lại đăng nhập Google</span>';}const feedback=$('#google-feedback');if(feedback){feedback.textContent=error.message;feedback.className='google-feedback error';}});
}

function saveGoogleConfiguration(){
  const id=$('#client-id').value.trim();if(id&&!validGoogleClient(id))throw new Error('Client ID cần có dạng …apps.googleusercontent.com.');
  const previous=state.settings.clientId;state.settings.clientId=id;
  if(!save()){state.settings.clientId=previous;return;}
  if(id!==previous){token='';expires=0;busy=[];busyDay='';googleSession.profile=null;googleSession.range=null;}
  googleSession.error='';googleSession.message='';googleSession.sdk='idle';render();$('#editor').close();openConnectionPopup();toast('Đã lưu thiết lập. Bạn có thể đăng nhập Google.');
}

function connect(){
  const clientId=configuredGoogleClient();
  if(!validGoogleClient(clientId)){openGoogleConfiguration();toast('HMSlab cần Client ID một lần để bật đăng nhập Google.');return;}
  if(googleSession.pending||calendarWorking)return;
  if(!window.google?.accounts?.oauth2){googleSession.sdk='idle';googleSession.error='';mountGoogleConnection();return;}
  googleSession.pending=true;googleSession.error='';googleSession.message='';render();
  // requestAccessToken stays in the original click event, preserving popup permission.
  try{const client=google.accounts.oauth2.initTokenClient({
    client_id:clientId,scope:'openid email profile '+CALENDAR_SCOPE,
    callback:async response=>{
      if(response.error){googleSession.pending=false;googleSession.error=response.error==='access_denied'?'Bạn chưa cấp quyền truy cập lịch. Đăng nhập lại khi muốn kết nối.':'Google chưa hoàn tất đăng nhập: '+response.error;render();return;}
      calendarWorking=true;
      try{
        if(!response.access_token)throw new Error('Google chưa trả về phiên đăng nhập. Hãy thử lại.');
        if(google.accounts.oauth2.hasGrantedAllScopes&&!google.accounts.oauth2.hasGrantedAllScopes(response,CALENDAR_SCOPE))throw new Error('Hãy cấp quyền Google Calendar để đồng bộ lịch.');
        token=response.access_token;expires=Date.now()+Number(response.expires_in||3600)*1000-30000;
        const profileResponse=await fetch('https://openidconnect.googleapis.com/v1/userinfo',{headers:{Authorization:'Bearer '+token}});
        if(!profileResponse.ok)throw new Error('Không đọc được tài khoản Google. Hãy đăng nhập lại.');
        const profile=await profileResponse.json();if(!profile.sub||!profile.email)throw new Error('Google chưa cung cấp thông tin tài khoản. Hãy đăng nhập lại.');
        googleSession.profile={sub:String(profile.sub),email:String(profile.email),name:String(profile.name||profile.email)};
        busy=[];busyDay='';googleSession.range=null;googleSession.lastSync=null;
        try{await refreshGoogleCalendar();googleSession.message='Đã kết nối Google Calendar.';}
        catch(error){googleSession.error='Đã đăng nhập nhưng chưa tải được lịch: '+error.message;}
      }catch(error){token='';expires=0;googleSession.profile=null;googleSession.error=error.message;}
      finally{calendarWorking=false;googleSession.pending=false;render();}
    },
    error_callback:error=>{googleSession.pending=false;googleSession.error=error.type==='popup_failed_to_open'?'Trình duyệt đang chặn cửa sổ Google. Cho phép popup rồi đăng nhập lại.':'Bạn đã đóng cửa sổ đăng nhập. Có thể thử lại bất cứ lúc nào.';render();}
  });
  client.requestAccessToken({prompt:'select_account'});}
  catch(error){googleSession.pending=false;googleSession.error=error.message||'Không mở được cửa sổ Google.';render();}
}

function disconnectGoogle(){
  const oldToken=token;token='';expires=0;busy=[];busyDay='';googleSession.profile=null;googleSession.range=null;googleSession.lastSync=null;googleSession.error='';googleSession.message='Đã ngắt kết nối Google trên HMSlab.';
  if(oldToken&&window.google?.accounts?.oauth2)google.accounts.oauth2.revoke(oldToken,()=>{});
  render();
}

function clearGoogleMemory(){googleSession.profile=null;googleSession.range=null;googleSession.lastSync=null;googleSession.error='';googleSession.message='';}

async function fetchCalendarRange(from,to){
  const all=[];let pageToken='';
  do{
    const query=new URLSearchParams({timeMin:new Date(from+'T00:00:00').toISOString(),timeMax:new Date(to+'T00:00:00').toISOString(),singleEvents:'true',orderBy:'startTime',maxResults:'2500'});
    if(pageToken)query.set('pageToken',pageToken);
    const result=await api('?'+query);all.push(...(result.items||[]));pageToken=result.nextPageToken||'';
  }while(pageToken);
  return all;
}

async function refreshGoogleCalendar(){
  const from=monday(),to=addDays(from,7),currentToken=token,events=await fetchCalendarRange(from,to);
  if(currentToken!==token||from!==monday())return events;
  busy=events;busyDay=from<=localDate()&&to>localDate()?localDate():'';googleSession.range={from,to,count:events.length};return events;
}

async function writeCalendarSlot(slot){
  const task=taskBy(slot.task.id);if(!task)return;
  if(!task.eventId){task.eventId='nhip'+uid().replace(/-/g,'');if(!save()){delete task.eventId;throw new Error('Chưa lưu được liên kết lịch vào trình duyệt. Hãy xuất bản sao lưu và kiểm tra dung lượng.');}}
  const event={summary:task.title,description:`HMSlab · ${task.group}\n${task.notes||''}`,start:{dateTime:slot.start},end:{dateTime:slot.end}};
  let existing;
  try{existing=await api('/'+task.eventId);}catch(error){if(error.status!==404&&!/Not Found|notFound|404/.test(error.message))throw error;}
  if(existing?.status==='cancelled')throw new Error('Phiên “'+task.title+'” đã bị xóa trên Google. Tạo một công việc mới nếu muốn đặt lại.');
  if(existing)await api('/'+task.eventId,{method:'PATCH',body:JSON.stringify(event)});
  else await api('',{method:'POST',body:JSON.stringify({...event,id:task.eventId})});
}

async function syncGoogleCalendar(){
  if(!isConnected()){googleSession.error='Phiên đăng nhập đã hết hoặc chưa được kết nối. Bấm Đăng nhập bằng Google để tiếp tục.';render();return;}
  if(calendarWorking||googleSession.pending)return;
  calendarWorking=true;googleSession.error='';googleSession.message='';render();let count=0;
  try{
    if(activePlan().length){await readBusy();const slots=makeSlots(busy);for(const slot of slots){await writeCalendarSlot(slot);count++;}}
    await refreshGoogleCalendar();googleSession.lastSync=new Date().toISOString();googleSession.message=count?`Đã đồng bộ ${count} việc hôm nay và tải ${busy.length} sự kiện Google trong tuần.`:`Đã tải ${busy.length} sự kiện Google trong tuần. Chọn công việc cho hôm nay khi bạn muốn đưa lên lịch.`;
  }catch(error){googleSession.error=(count?`Đã gửi ${count} việc. `:'')+error.message;}
  finally{calendarWorking=false;render();}
}

