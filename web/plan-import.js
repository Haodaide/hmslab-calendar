'use strict';
// Plans travel in a URL fragment, never in public source files or server queries.
(function(){
  let displayed = '';
  function readPlan(){
    if(!location.hash.startsWith('#plan='))return null;
    const encoded=location.hash.slice(6);
    if(encoded.length>60000)throw Error('Kế hoạch quá lớn.');
    const binary=atob(encoded.replace(/-/g,'+').replace(/_/g,'/'));
    const plan=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(Uint8Array.from(binary,c=>c.charCodeAt(0))));
    if(plan.kind!=='hmslab-project-plan'||plan.version!==1||!Array.isArray(plan.projects)||!Array.isArray(plan.tasks)||plan.projects.length>10||plan.tasks.length>100||!/^[a-z0-9-]{1,80}$/.test(plan.id))throw Error('Kế hoạch không đúng định dạng.');
    return plan;
  }
  const nameKey=name=>String(name).trim().toLocaleLowerCase('vi').replace(/[–—]/g,'-').replace(/\s+/g,' ');
  function mergePlan(plan){
    const next=JSON.parse(JSON.stringify(state)),mapping=new Map(),colors=['#6588dc','#e47a30','#6ba795'];
    let addedProjects=0,addedTasks=0;
    for(const [index,p] of plan.projects.entries()){
      if(typeof p.id!=='string'||typeof p.name!=='string'||!p.name.trim()||p.name.length>150||mapping.has(p.id))throw Error('Dự án không hợp lệ.');
      let item=next.projects.find(existing=>nameKey(existing.name)===nameKey(p.name));
      if(!item){item={id:crypto.randomUUID(),name:p.name,description:String(p.description||'').slice(0,2000),deadline:p.deadline||'',color:colors[index%colors.length]};next.projects.push(item);addedProjects++;}
      mapping.set(p.id,item.id);
    }
    const sourceIds=new Set();
    for(const task of plan.tasks){
      if(typeof task.id!=='string'||!/^[a-z0-9-]{1,80}$/.test(task.id)||sourceIds.has(task.id)||!mapping.has(task.project))throw Error('Công việc không hợp lệ.');
      sourceIds.add(task.id);
      const id='plan-'+plan.id+'-'+task.id;
      if(next.tasks.some(existing=>existing.id===id))continue;
      next.tasks.push({id,title:task.title,project:mapping.get(task.project),group:task.group,minutes:task.minutes,energy:task.energy,priority:task.priority||3,date:task.date,status:'todo',notes:String(task.notes||'').slice(0,5000)});
      addedTasks++;
    }
    validate(next);
    return {next,addedProjects,addedTasks};
  }
  window.showPlanImport=function(){
    if(window.HMSAccount&&!window.HMSAccount.ready()||!location.hash.startsWith('#plan=')||displayed===location.hash||document.querySelector('dialog[open]'))return;
    displayed=location.hash;
    try{
      const plan=readPlan();const preview=mergePlan(plan);
      modal('Thêm kế hoạch vào tài khoản',`<p>Thêm vào <strong>${esc(window.HMSAccount?.user?.email||'không gian hiện tại')}</strong>. Dữ liệu đang có được giữ nguyên.</p><ul>${plan.projects.map(p=>`<li>${esc(p.name)}</li>`).join('')}</ul><p>${preview.addedProjects} dự án mới · ${preview.addedTasks} công việc mới. Các việc đã thêm trước đó sẽ được bỏ qua.</p><p class="muted">${esc(plan.note||'')}</p>`, '<button type="button" class="button" data-action="close">Để sau</button><button type="submit" class="button primary">Thêm vào tài khoản</button>');
      document.querySelector('#editor-form').onsubmit=async event=>{
        event.preventDefault();const button=event.target.querySelector('[type=submit]');button.disabled=true;
        try{
          const result=mergePlan(plan);
          if(result.addedProjects||result.addedTasks){
            if(window.HMSAccount){if(!window.HMSAccount.save(result.next)){button.disabled=false;return;}}
            else localStorage.setItem(KEY,JSON.stringify(result.next));
            state=result.next;
            if(window.HMSAccount)await window.HMSAccount.flush();
          }
          history.replaceState(null,'','#projects');document.querySelector('#editor').close();render();
          toast('Đã lưu kế hoạch vào tài khoản.');
        }catch(error){toast('Chưa lưu: '+error.message);button.disabled=false;}
      };
    }catch(error){toast('Không mở được kế hoạch: '+error.message);}
  };
  window.addEventListener('hashchange',()=>{displayed='';window.showPlanImport();});
})();
