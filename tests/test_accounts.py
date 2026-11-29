"""Run the browser check page using real browser time (no virtual clock)."""
import base64
import hashlib
import json
import os
from pathlib import Path
import socket
import struct
import subprocess
import time
from urllib.request import urlopen, Request
from urllib.parse import urlsplit

ROOT=Path(__file__).resolve().parent.parent
PORT=9235
browser=subprocess.Popen([
    r'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe',
    '--headless','--disable-gpu','--no-first-run','--disable-extensions',
    '--remote-debugging-port='+str(PORT),
    '--user-data-dir='+str(ROOT/'.tmp/edge-account-check'),
    'about:blank'], creationflags=subprocess.CREATE_NO_WINDOW,
    stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)

class CDP:
    def __init__(self,url):
        u=urlsplit(url);self.sock=socket.create_connection((u.hostname,u.port),10);self.seq=0
        key=base64.b64encode(os.urandom(16)).decode()
        self.sock.sendall(('GET '+u.path+' HTTP/1.1\r\nHost: '+u.netloc+'\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Key: '+key+'\r\nSec-WebSocket-Version: 13\r\n\r\n').encode())
        response=b''
        while not response.endswith(b'\r\n\r\n'):response+=self.sock.recv(1)
        if b'101' not in response.split(b'\r\n')[0]:raise RuntimeError('Websocket handshake failed')
    def read(self,n):
        data=b''
        while len(data)<n:
            part=self.sock.recv(n-len(data))
            if not part:raise RuntimeError('Browser disconnected')
            data+=part
        return data
    def send(self,data):
        raw=json.dumps(data).encode();size=len(raw);mask=os.urandom(4)
        header=bytes([0x81,0x80|size]) if size<126 else bytes([0x81,0x80|126])+struct.pack('!H',size) if size<65536 else bytes([0x81,0x80|127])+struct.pack('!Q',size)
        self.sock.sendall(header+mask+bytes(x^mask[i%4] for i,x in enumerate(raw)))
    def receive(self):
        header=self.read(2);length=header[1]&127
        if length==126:length=struct.unpack('!H',self.read(2))[0]
        elif length==127:length=struct.unpack('!Q',self.read(8))[0]
        mask=self.read(4) if header[1]&128 else None
        data=self.read(length)
        if mask:data=bytes(x^mask[i%4] for i,x in enumerate(data))
        if header[0]&15==8:raise RuntimeError('Browser closed websocket')
        return json.loads(data)
    def call(self,method,params=None):
        self.seq+=1;ident=self.seq;self.send({'id':ident,'method':method,'params':params or {}})
        while True:
            result=self.receive()
            if result.get('id')==ident:
                if 'error' in result:raise RuntimeError(result['error'])
                return result.get('result',{})
    def evaluate(self,expression):
        result=self.call('Runtime.evaluate',{'expression':expression,'returnByValue':True})
        if 'exceptionDetails' in result:raise RuntimeError(result['exceptionDetails'])
        return result.get('result',{}).get('value')


FIXTURE="\nwindow.__docs=new Map();window.__failRead=false;window.__failWrite=false;window.__auth={currentUser:null};\nwindow.__user=(uid,verified=true)=>({uid,email:uid+'@example.com',emailVerified:verified,getIdToken:async()=>''});\nwindow.__change=async user=>{window.__auth.currentUser=user;await window.__observer(user)};\nwindow.__sdk={\n getAuth:()=>window.__auth,setPersistence:async(auth,value)=>{window.__persistence=value},browserLocalPersistence:'local',\n initializeFirestore:()=>({}),memoryLocalCache:()=>({}),doc:(db,...parts)=>parts.join('/'),serverTimestamp:()=>123,\n onSnapshot:(ref,callback)=>{window.__snapshot=()=>callback({metadata:{hasPendingWrites:false},exists:()=>window.__docs.has(ref),data:()=>window.__docs.get(ref)});return ()=>{window.__snapshot=null}},\n onIdTokenChanged:(auth,callback)=>{window.__observer=callback;callback(null)},\n signInWithEmailAndPassword:async(auth,email,password)=>{if(password==='invalid')throw {code:'auth/invalid-credential'};await window.__change(window.__user(email.split('@')[0]))},\n createUserWithEmailAndPassword:async(auth,email,password)=>{const user=window.__user(email.split('@')[0],false);await window.__change(user);return {user}},\n sendEmailVerification:async()=>{},sendPasswordResetEmail:async()=>{},reload:async()=>{},\n signOut:async()=>window.__change(null),GoogleAuthProvider:class{setCustomParameters(){}},\n signInWithPopup:async()=>window.__change(window.__user('google-user')),\n runTransaction:async(db,callback)=>{const writes=[];const tx={get:async ref=>{if(window.__failRead)throw Error('offline');return {exists:()=>window.__docs.has(ref),data:()=>window.__docs.get(ref)}},set:(ref,data)=>writes.push(['set',ref,data]),delete:ref=>writes.push(['delete',ref])};const result=await callback(tx);if(window.__failWrite&&writes.length)throw Error('offline');for(const [op,ref,data] of writes){if(op==='set')window.__docs.set(ref,data);else window.__docs.delete(ref)}return result}\n};\nwindow.HMSLAB_CONFIG={firebase:{apiKey:'test',authDomain:'test.firebaseapp.com',projectId:'test',appId:'test'}};\n"

import threading
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
class Handler(SimpleHTTPRequestHandler):
 def __init__(self,*args,**kwargs):super().__init__(*args,directory=str(ROOT/'web'),**kwargs)
 def log_message(self,*args):pass
 def do_GET(self):
  path=self.path.split('?')[0]
  if path in ['/config.js','/account.js']:
   if path=='/config.js':data=FIXTURE
   else:
    data=(ROOT/'web/account.js').read_text(encoding='utf-8')
    data=data.replace("import(base + 'firebase-app.js')", "Promise.resolve({initializeApp:()=>({})})")
    data=data.replace("import(base + 'firebase-auth.js')", "Promise.resolve(window.__sdk)")
    data=data.replace("import(base + 'firebase-firestore.js')", "Promise.resolve(window.__sdk)")
   raw=data.encode();self.send_response(200);self.send_header('Content-Type','application/javascript');self.end_headers();self.wfile.write(raw)
  else:super().do_GET()
class UnconfiguredHandler(SimpleHTTPRequestHandler):
 def __init__(self,*args,**kwargs):super().__init__(*args,directory=str(ROOT/'web'),**kwargs)
 def log_message(self,*args):pass
 def do_GET(self):
  if self.path.split('?')[0]=='/config.js':
   self.send_response(200);self.send_header('Content-Type','application/javascript');self.end_headers()
   self.wfile.write(b'window.HMSLAB_CONFIG={firebase:null};')
  else:super().do_GET()
server=ThreadingHTTPServer(('127.0.0.1',8091),Handler)
plain=ThreadingHTTPServer(('127.0.0.1',8092),UnconfiguredHandler)
threading.Thread(target=plain.serve_forever,daemon=True).start()
threading.Thread(target=server.serve_forever,daemon=True).start()
client=None
try:
 for attempt in range(50):
  try:
   pages=json.load(urlopen('http://localhost:'+str(PORT)+'/json',timeout=1));target=next(p for p in pages if p['type']=='page');break
  except Exception:time.sleep(.2)
 client=CDP(target['webSocketDebuggerUrl']);client.call('Page.enable')
 client.call('Network.enable');client.call('Network.setCacheDisabled',{'cacheDisabled':True})
 client.call('Page.addScriptToEvaluateOnNewDocument',{'source':"window.__runtimeErrors=[];window.addEventListener('error',e=>window.__runtimeErrors.push(e.message));"})
 def js(code):return client.evaluate(code)
 def check(expression,name):
  assert js(expression),name
  print('PASS:',name)
 def wait(expression):
  for _ in range(100):
   if js(expression):return
   time.sleep(.1)
  raise AssertionError('Timeout: '+expression)
 client.call('Page.navigate',{'url':'http://127.0.0.1:8092/'});wait("window.HMSAccount?.phase==='unavailable'")
 check("!document.querySelector('.task-row') && document.body.classList.contains('account-locked')",'Unconfigured service stays locked, with no planner data')
 js("document.dispatchEvent(new KeyboardEvent('keydown',{key:'k',ctrlKey:true,bubbles:true}))")
 check("!document.querySelector('#editor').open",'Planner keyboard shortcut blocked while locked')
 client.call('Page.navigate',{'url':'http://127.0.0.1:8091/'});wait("window.HMSAccount?.phase==='signed-out'")
 check('window.__runtimeErrors.length===0','Application starts without JavaScript errors')
 check("!!document.querySelector('#account-form')",'Login form loads with configured provider')
 js("document.querySelector('[data-account=register]').click()")
 check("document.querySelector('input[name=confirm]')!==null",'Registration requires password confirmation')
 js("document.querySelector('[name=email]').value='new@example.com';document.querySelector('[name=password]').value='a-long-passphrase';document.querySelector('[name=confirm]').value='a-long-passphrase';document.querySelector('#account-form').requestSubmit()")
 wait("window.HMSAccount.phase==='verify'")
 check("!window.HMSAccount.ready() && !document.querySelector('.task-row')",'Unverified email cannot open workspace')
 js("window.__change(window.__user('alice'))");wait("window.HMSAccount.ready()")
 check("state.tasks.length===0 && !state.demo",'New verified account starts empty')
 js("state=seed();state.tasks[0].title='Private Alice';save()")
 wait("window.__docs.has('hmslabCalendar/alice/workspaces/main')")
 check("document.querySelector('#account-sync').dataset.error==='false' && window.__docs.get('hmslabCalendar/alice/workspaces/main').revision===1",'Save confirms after server transaction')
 js("window.__change(window.__user('bob'))");wait("window.HMSAccount.ready() && window.HMSAccount.user.uid==='bob'")
 check("state.tasks.length===0 && !document.body.textContent.includes('Private Alice')",'Switching users clears the previous private workspace')
 js("window.__change(window.__user('alice'))");wait("window.HMSAccount.ready() && state.tasks.length>0")
 check("state.tasks[0].title==='Private Alice'",'Account reload restores its own data')
 check("window.__persistence==='local'",'Login persists across browser sessions')
 js("{const ref='hmslabCalendar/alice/workspaces/main';const remote=JSON.parse(window.__docs.get(ref+'/chunks/0').text);remote.tasks[0].title='From another device';window.__docs.set(ref+'/chunks/0',{text:JSON.stringify(remote)});window.__docs.get(ref).revision+=1;window.__snapshot()}")
 wait("state.tasks[0].title==='From another device'")
 check("document.querySelector('#account-sync').textContent.includes('thiết bị khác')",'Remote device updates appear without signing in again')
 js("editTask(state.tasks[0].id)")
 js("{const ref='hmslabCalendar/alice/workspaces/main';const remote=JSON.parse(window.__docs.get(ref+'/chunks/0').text);remote.tasks[0].title='Updated while editing';window.__docs.set(ref+'/chunks/0',{text:JSON.stringify(remote)});window.__docs.get(ref).revision+=1;window.__snapshot()}")
 check("state.tasks[0].title==='From another device'",'Remote update preserves an open editor')
 js("document.querySelector('#editor').close()")
 wait("state.tasks[0].title==='Updated while editing'")
 js("state.tasks[0].title='Saved after remote update';save()")
 wait("window.__docs.get('hmslabCalendar/alice/workspaces/main/chunks/0').text.includes('Saved after remote update')")
 check("document.querySelector('#account-sync').dataset.error==='false'",'Saving after a remote refresh uses the current revision')
 js("state.tasks[0].notes='Tiếng Việt 🧪 '.repeat(20000);save()")
 wait("window.HMSAccount.canLeave()")
 check("window.__docs.get('hmslabCalendar/alice/workspaces/main').count>1 && [...window.__docs].filter(([key])=>key.startsWith('hmslabCalendar/alice/workspaces/main/chunks/')).every(([,value])=>new TextEncoder().encode(value.text).length<=180000)",'Unicode chunks stay within the storage size limit')
 js("window.__change(window.__user('bob'))");wait("window.HMSAccount.ready() && window.HMSAccount.user.uid==='bob'")
 js("window.__change(window.__user('alice'))");wait("window.HMSAccount.ready() && window.HMSAccount.user.uid==='alice'")
 check("state.tasks[0].notes==='Tiếng Việt 🧪 '.repeat(20000)",'Vietnamese and emoji survive a multi-chunk account reload')
 js("window.__docs.get('hmslabCalendar/alice/workspaces/main').revision+=1;state.tasks[0].title='Stale change';save()")
 wait("document.querySelector('#account-sync').dataset.error==='true'")
 check("!window.__docs.get('hmslabCalendar/alice/workspaces/main/chunks/0').text.includes('Stale change')",'Stale revision does not overwrite a newer remote workspace')
 check("window.HMSAccount.rawBackup().includes('Stale change')",'Unsaved edits remain exportable after write failure')
 js("editTask(state.tasks[0].id);document.querySelector('#editor-form [name=title]').value='Rejected edit';document.querySelector('#editor-form').requestSubmit()")
 check("document.querySelector('#editor').open && state.tasks[0].title==='Stale change'",'Rejected save keeps the editor open and preserves the previous task')
 js("window.__change(window.__user('dave'))");wait("window.HMSAccount.ready() && window.HMSAccount.user.uid==='dave'")
 js("window.__failWrite=true;state=seed();state.tasks[0].title='Offline edit';save()")
 wait("document.querySelector('#account-sync').dataset.error==='true'")
 check("!window.__docs.has('hmslabCalendar/dave/workspaces/main') && window.HMSAccount.rawBackup().includes('Offline edit')",'Failed server writes are reported and remain exportable')
 js("window.__failWrite=false")
 js("window.__failRead=true;window.__change(window.__user('charlie'))")
 wait("window.HMSAccount.phase==='error'")
 check("state.tasks.length===0 && !document.querySelector('.task-row')",'Failed account read locks the UI and clears prior data')
 js("window.__failRead=false;window.__change(null)");wait("window.HMSAccount.phase==='signed-out'")
 for width,height in [(1440,1000),(390,844)]:
  client.call('Emulation.setDeviceMetricsOverride',{'width':width,'height':height,'deviceScaleFactor':1,'mobile':width<600})
  check('document.documentElement.scrollWidth<=innerWidth','Login layout fits '+str(width)+'px')
  (ROOT/('.tmp/account-'+str(width)+'.png')).write_bytes(base64.b64decode(client.call('Page.captureScreenshot',{'format':'png'})['data']))
 js("window.__change(window.__user('calendar-user'))");wait("window.HMSAccount.ready() && window.HMSAccount.user.uid==='calendar-user'")
 client.call('Emulation.setTimezoneOverride',{'timezoneId':'Asia/Ho_Chi_Minh'})
 js("""
 window.__googleCalls=[];window.__calendarMode='normal';window.__failGoogle=false;
 window.fetch=async(url,init={})=>{
   window.__googleCalls.push({url,method:init.method||'GET'});
   const parsed=new URL(url),q=parsed.searchParams;
   const response=items=>({ok:true,status:200,json:async()=>items});
   if(parsed.pathname.endsWith('/calendarList'))return response(q.has('pageToken')?{items:[{id:'work@example.com',summary:'Lịch dạy',accessRole:'owner'}]}:{items:[{id:'main@example.com',summary:'Cá nhân',primary:true,accessRole:'owner'}],nextPageToken:'calendar-page-2'});
   if(url.includes('work%40example.com')){
     if(window.__failGoogle)return {ok:false,status:403,json:async()=>({error:{message:'Forbidden'}})};
     const date=localDate(new Date(q.get('timeMin')));
     const event=(id,day,start,end)=>({id,summary:window.__calendarMode==='changed'?'Lịch dạy đã đổi':'Dạy học',recurringEventId:'weekly-class',start:{dateTime:day+'T'+start+':00+07:00'},end:{dateTime:day+'T'+end+':00+07:00'}});
     if(q.has('pageToken'))return response({items:[{id:'all-day',summary:'Hội thảo',start:{date:addDays(date,2)},end:{date:addDays(date,4)}}]});
     const items=window.__calendarMode==='deleted'?[]:[event('class-'+date,date,window.__calendarMode==='changed'?'08:00':'07:00',window.__calendarMode==='changed'?'11:00':'10:00'),event('class-'+addDays(date,1),addDays(date,1),'07:00','10:00')];
     items.push({...event('cancelled',date,'13:00','16:00'),status:'cancelled'},{...event('declined',date,'13:00','16:00'),attendees:[{self:true,responseStatus:'declined'}]});
     return response({items,nextPageToken:'event-page-2'});
   }
   return response({items:[]});
 };
 token='calendar-test-token';expires=Date.now()+3600000;
 googleSession.profile={name:'Calendar test',email:'calendar@example.com'};
 location.hash='week';render();
 """)
 wait("googleSession.range?.from===monday() && !googleSession.refreshing")
 check("googleSession.calendars.length===2 && busy.some(e=>e.calendarId==='work@example.com')",'Imports secondary calendars and paginates the calendar list')
 check("busy.filter(e=>e.recurringEventId==='weekly-class').length===2 && !busy.some(e=>['cancelled','declined'].includes(e.id))",'Weekly occurrences are imported and cancelled or declined events are excluded')
 check("window.__googleCalls.filter(c=>c.url.includes('/events?')).every(c=>new URL(c.url).searchParams.get('singleEvents')==='true')",'Requests expanded recurring instances from Google')
 check("googleEventsOnDay(addDays(monday(),3)).some(e=>e.id==='all-day') && !googleEventsOnDay(addDays(monday(),4)).some(e=>e.id==='all-day')",'Multi-day events display on each day with an exclusive end date')
 check("document.querySelector('.busy-event').textContent.includes('Lịch dạy') && window.__googleCalls.every(c=>c.method==='GET')",'Incoming teaching events are labelled and import performs no calendar writes')
 js("window.__busyDone=false;readBusy().then(events=>{window.__todayEvents=events;window.__busyDone=true})")
 wait("window.__busyDone")
 check("new Date(Nhip.schedule([seed().tasks[0]],localDate(),'07:00',window.__todayEvents)[0].start).getHours()===10",'Scheduling avoids teaching hours from secondary calendars')
 js("window.__previousWeek=monday();document.querySelector('[data-week=\"1\"]').click()")
 wait("googleSession.range?.from===monday() && monday()!==window.__previousWeek && !googleSession.refreshing")
 check("busy.some(e=>e.id==='class-'+monday())",'Changing weeks automatically imports that week of teaching')
 js("window.__calendarMode='changed';window.__pullDone=false;pullGoogleCalendar().then(()=>window.__pullDone=true)")
 wait("window.__pullDone")
 check("busy.some(e=>e.summary==='Lịch dạy đã đổi') && !busy.some(e=>e.summary==='Dạy học')",'Remote edits replace old imported events without duplicates')
 js("window.__calendarMode='deleted';window.__pullDone=false;pullGoogleCalendar().then(()=>window.__pullDone=true)")
 wait("window.__pullDone")
 check("!busy.some(e=>e.recurringEventId==='weekly-class')",'Remote deletions remove imported occurrences on refresh')
 js("openConnectionPopup()")
 check("!!document.querySelector('[data-action=read-calendar]') && document.querySelectorAll('[data-google-calendar]').length===2 && document.documentElement.scrollWidth<=innerWidth",'Calendar import and source selection fit the mobile popup')
 (ROOT/'.tmp/calendar-import-mobile.png').write_bytes(base64.b64decode(client.call('Page.captureScreenshot',{'format':'png'})['data']))
 js("window.__selectionDone=false;selectGoogleCalendar('work@example.com',false).then(()=>window.__selectionDone=true)")
 wait("window.__selectionDone")
 check("!busy.some(e=>e.calendarId==='work@example.com')",'Deselecting a calendar removes its imported events')
 js("window.__failGoogle=true;window.__selectionDone=false;selectGoogleCalendar('work@example.com',true).then(()=>window.__selectionDone=true)")
 wait("window.__selectionDone")
 check("!!googleSession.error && document.querySelector('#google-feedback').classList.contains('error')",'Failed calendar reads are reported instead of silently omitting busy time')
 js("window.__busyFailed=false;readBusy().catch(()=>window.__busyFailed=true)")
 wait("window.__busyFailed")
 check("window.__googleCalls.every(c=>c.method==='GET') && !JSON.stringify(state).includes('calendar-test-token')",'Read failures prevent scheduling and Google tokens stay out of workspace data')
 js("disconnectGoogle()")
 check("busy.length===0 && googleSession.calendars===null && !isConnected()",'Disconnect clears imported calendar data')
 check("window.__runtimeErrors.length===0",'Account and calendar features have no uncaught browser errors')
 js("document.querySelector('#connection-dialog').close();window.__change(null)");wait("window.HMSAccount.phase==='signed-out'")
 js("window.__planFixture={kind:'hmslab-project-plan',version:1,id:'fixture-plan',projects:[{id:'existing',name:'Nghiên cứu vật liệu mới'},{id:'startup',name:'Startup fixture'},{id:'rd',name:'R&D fixture'}],tasks:[{id:'task-one',project:'existing',title:'Private planned task',minutes:60,energy:2,group:Nhip.groups[3],date:localDate(),notes:'Keep existing data'}]};window.__planHash='#plan='+btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(window.__planFixture))));location.hash=window.__planHash;render()")
 check("!document.querySelector('#editor').open",'Private plan links wait until the account is authenticated')
 js("window.__change(window.__user('plan-user'))");wait("window.HMSAccount.ready() && document.querySelector('#editor').open")
 check("state.projects.length===0 && state.tasks.length===0",'Plan preview does not write before the add action')
 js("document.querySelector('#editor').close();state=seed();save()")
 wait("window.HMSAccount.canLeave()")
 js("location.hash='projects';render();location.hash=window.__planHash")
 wait("document.querySelector('#editor').open")
 js("document.querySelector('#editor-form').requestSubmit()")
 wait("location.hash==='#projects' && !document.querySelector('#editor').open && window.HMSAccount.canLeave()")
 check("state.projects.length===5 && state.tasks.length===11 && state.tasks.some(t=>t.title==='Private planned task')",'Adding a plan reuses matching projects and preserves existing projects and tasks')
 check("window.__docs.get('hmslabCalendar/plan-user/workspaces/main/chunks/0').text.includes('Private planned task')",'Added plan is confirmed in account storage')
 js("state.tasks.find(t=>t.title==='Private planned task').title='User edited this task';save()")
 wait("window.HMSAccount.canLeave()")
 js("location.hash=window.__planHash")
 wait("document.querySelector('#editor').open")
 js("document.querySelector('#editor-form').requestSubmit()")
 wait("!document.querySelector('#editor').open")
 check("state.tasks.length===11 && state.tasks.some(t=>t.title==='User edited this task')",'Repeated plan imports avoid duplicates and preserve user edits')
 js("window.__failWrite=true;window.__planFixture.id='failed-plan';location.hash='#plan='+btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(window.__planFixture))))")
 wait("document.querySelector('#editor').open")
 js("document.querySelector('#editor-form').requestSubmit()")
 wait("document.querySelector('#account-sync').dataset.error==='true'")
 check("document.querySelector('#editor').open && !window.__docs.get('hmslabCalendar/plan-user/workspaces/main/chunks/0').text.includes('plan-failed-plan')",'Failed account writes keep the plan preview open and do not claim success')
 js("window.__failWrite=false;window.__retryDone=false;window.HMSAccount.retrySave().then(()=>window.__retryDone=true)")
 wait("window.__retryDone")
 js("""
 document.querySelector('#editor').close();
 window.__calendarWrites=[];
 window.fetch=async(url,init={})=>{
   if(init.method==='POST'||init.method==='PATCH'){
     window.__calendarWrites.push({url,body:JSON.parse(init.body)});
     return {ok:true,status:200,json:async()=>JSON.parse(init.body)};
   }
   return {ok:false,status:404,json:async()=>({error:{message:'Not Found'}})};
 };
 token='send-test';expires=Date.now()+3600000;
 window.__slot={task:state.tasks[0],start:new Date(localDate()+'T19:00:00').toISOString(),end:new Date(localDate()+'T19:25:00').toISOString()};
 window.__failWrite=true;window.__sendFailure='';
 writeCalendarSlot(window.__slot).catch(error=>window.__sendFailure=error.message);
 """)
 wait("window.__sendFailure!==''")
 check("window.__calendarWrites.length===0 && !!state.tasks[0].eventId",'Calendar sends wait for account confirmation and retain the ID after a failed save')
 js("window.__originalEventId=state.tasks[0].eventId;window.__failWrite=false;window.__sendDone=false;window.HMSAccount.retrySave().then(()=>writeCalendarSlot(window.__slot)).then(()=>window.__sendDone=true)")
 wait("window.__sendDone")
 check("window.__calendarWrites.length===1 && window.__calendarWrites[0].body.id===window.__originalEventId",'Retry saves account data and sends exactly one Google event with the same ID')
 print('All account, calendar, and additive-plan checks passed with mocked services. Live authentication still requires user sign-in.')
finally:
 server.shutdown();plain.shutdown()
 if client:
  try:client.call('Browser.close')
  except Exception:pass
  client.sock.close()
 try:browser.wait(timeout=5)
 except subprocess.TimeoutExpired:browser.terminate()
