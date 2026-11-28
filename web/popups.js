'use strict';

function finishEditor(context){
  render();
  if(context)restorePopup(context);
  else $('#editor').close();
}

function simplifyTaskEditor(form){
  const details=document.createElement('details');details.className='simple-options';
  details.innerHTML='<summary>Dự án & tùy chọn khác</summary><div class="form-grid"></div>';
  const grid=details.querySelector('.form-grid');
  for(const name of ['project','group','date','priority','status']){
    const field=form.elements[name]?.closest('.field');if(field)grid.append(field);
  }
  form.querySelector('.form-actions').before(details);
}

function restorePopup(context){
  if(!context)return;
  if(context.kind==='task'&&taskBy(context.id))viewTask(context.id);
  if(context.kind==='project'&&project(context.id))viewProject(context.id);
}

function viewTask(id){
  selectTask(id);
  const t=taskBy(id);if(!t)return;
  const p=project(t.project),planned=state.plan.includes(id);
  modal(esc(t.title),`
    <div class="popup-kicker"><span>CÔNG VIỆC NGHIÊN CỨU</span>${p?`<button type="button" class="project-tag" data-open-project="${esc(p.id)}">${esc(p.name)}</button>`:''}</div>
    <div class="popup-status" role="group" aria-label="Trạng thái công việc">${[['todo','Chưa bắt đầu'],['doing','Đang làm'],['done','Hoàn thành']].map(([s,title])=>`<button type="button" data-task-status="${esc(id)}" data-status="${s}" class="${t.status===s?'selected':''}" aria-pressed="${t.status===s}">${title}</button>`).join('')}</div>
    <dl class="popup-info"><div><dt>Ngày dự kiến</dt><dd class="${t.date&&t.date<localDate()&&t.status!=='done'?'overdue':''}">${t.date===localDate()?'Hôm nay':formatDate(t.date)}${t.date&&t.date<localDate()&&t.status!=='done'?' · Quá hạn':''}</dd></div><div><dt>Thời gian & năng lượng</dt><dd>${t.minutes} phút · ${energyNames[t.energy]}</dd></div></dl>
    <section class="next-step"><h3>Bước tiếp theo</h3><p>${esc(t.notes||'Ghi một bước thật nhỏ để lần tới bạn biết bắt đầu từ đâu. Bấm “Chỉnh sửa” để thêm ghi chú.')}</p></section>
    <div class="popup-inline-actions"><button type="button" class="button ${planned?'is-planned':''}" data-toggle-plan="${esc(id)}" aria-pressed="${planned}">${planned?'✓ Trong kế hoạch hôm nay':'＋ Thêm vào hôm nay'}</button>${t.date!==localDate()?`<button type="button" class="button" data-move-today="${esc(id)}">Đổi ngày sang hôm nay</button>`:''}</div><details class="simple-options"><summary>Thông tin thêm</summary><dl class="popup-info"><div><dt>Nhóm công việc</dt><dd>${esc(t.group)}</dd></div><div><dt>Mức ưu tiên</dt><dd>${['','Thấp','Bình thường','Cao'][t.priority]}</dd></div></dl></details>`,
    `<button type="button" class="button danger" data-delete-task="${esc(id)}">Xóa</button><button type="button" class="button" data-action="close">Đóng</button><button type="button" class="button primary" data-edit-task="${esc(id)}">Chỉnh sửa</button>`);
  popupContext={kind:'task',id};
}

function viewProject(id){
  const p=project(id);if(!p)return;
  const tasks=state.tasks.filter(t=>t.project===id),done=tasks.filter(t=>t.status==='done').length;
  modal(esc(p.name),`
    ${projectCoverMarkup(p,'popup-project-cover')}
    <div class="popup-kicker"><span>DỰ ÁN NGHIÊN CỨU</span><span>Mốc mục tiêu: ${formatDate(p.deadline)}</span></div>
    <p class="popup-description">${esc(p.description||'Chưa có mô tả mục tiêu. Bạn có thể bổ sung khi chỉnh sửa dự án.')}</p>
    <div class="popup-project-progress"><div class="project-progress"><span>${done}/${tasks.length} công việc hoàn thành</span><strong>${pct(p)}%</strong></div><div class="progress-line"><i style="width:${pct(p)}%;background:${p.color}"></i></div></div>
    <div class="popup-section-heading"><h3>Các bước trong dự án</h3><button type="button" class="text-button" data-new-project-task="${esc(id)}">＋ Thêm việc</button></div>
    <div class="popup-task-list">${tasks.length?tasks.map(t=>taskRow(t)).join(''):empty('Bắt đầu bằng một bước nhỏ','Thêm công việc đầu tiên cho dự án này.')}</div>`,
    `<button type="button" class="button danger" data-delete-project="${esc(id)}">Xóa dự án</button><button type="button" class="button" data-action="close">Đóng</button><button type="button" class="button primary" data-edit-project="${esc(id)}">Chỉnh sửa</button>`);
  popupContext={kind:'project',id};
}

function confirmDelete(kind,id){
  const item=kind==='task'?taskBy(id):project(id);if(!item)return;
  const previous=popupContext;
  modal(kind==='task'?'Xóa công việc này?':'Xóa dự án này?',`<p class="popup-delete-name">${esc(item.title||item.name)}</p><p class="popup-caution">${kind==='task'?'Công việc sẽ được bỏ khỏi danh sách và kế hoạch hôm nay. Sự kiện đã đưa lên Google Calendar vẫn được giữ.':'Các công việc vẫn được giữ nhưng không còn thuộc dự án này.'}</p>`,
    '<button type="button" class="button" id="cancel-delete">Giữ lại</button><button type="submit" class="button danger">Xác nhận xóa</button>');
  $('#cancel-delete').onclick=()=>{if(previous)restorePopup(previous);else $('#editor').close();};
  $('#editor-form').onsubmit=e=>{
    e.preventDefault();
    if(kind==='task'){state.tasks=state.tasks.filter(t=>t.id!==id);state.plan=state.plan.filter(t=>t!==id);}
    else{state.projects=state.projects.filter(p=>p.id!==id);state.tasks.forEach(t=>{if(t.project===id)t.project='';});}
    save();$('#editor').close();render();toast(kind==='task'?'Đã xóa công việc.':'Đã xóa dự án.');
  };
}

// Handle popup-only actions before the shared page actions.
document.addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;
  const d=b.dataset;
  if(d.deleteTask||d.deleteProject){e.stopImmediatePropagation();confirmDelete(d.deleteTask?'task':'project',d.deleteTask||d.deleteProject);return;}
  if(d.newProjectTask){editTask(undefined,d.newProjectTask);return;}
  if(d.taskStatus){const t=taskBy(d.taskStatus);if(!t)return;t.status=d.status;save();render();viewTask(t.id);toast(t.status==='done'?'Thêm một bước tiến. Bạn đã làm được rồi.':'Đã cập nhật trạng thái.');}
  if(d.togglePlan){const id=d.togglePlan;state.plan=state.plan.includes(id)?state.plan.filter(x=>x!==id):[...state.plan,id];state.planDate=localDate();save();render();viewTask(id);}
  if(d.moveToday){const t=taskBy(d.moveToday);if(!t)return;t.date=localDate();save();render();viewTask(t.id);toast('Đã chuyển ngày dự kiến sang hôm nay.');}
},true);

$('#editor').addEventListener('close',()=>{popupContext=null;document.body.classList.remove('popup-open');});
// Close only when a click starts and ends outside the popup bounds.
let outsideStart=false;
const outside=e=>{const r=$('#editor').getBoundingClientRect();return e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom;};
$('#editor').addEventListener('pointerdown',e=>{outsideStart=e.target===$('#editor')&&outside(e);});
$('#editor').addEventListener('click',e=>{if(outsideStart&&e.target===$('#editor')&&outside(e))$('#editor').close();outsideStart=false;});
document.addEventListener('keydown',e=>{
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){
    e.preventDefault();if($('#editor').open)return;editTask();
  }
});
