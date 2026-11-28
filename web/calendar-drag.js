'use strict';
let calendarDrag=null,calendarLastMove=null,calendarClickBlock=0,calendarScrollFrame=0;

function calendarUndoMarkup(){return calendarLastMove?'<button type="button" class="button small calendar-undo" data-calendar-undo>Hoàn tác chuyển ngày</button>':'';}

function moveCalendarTask(id,date,{undo=false}={}){
  const task=taskBy(id);
  if(!task||!/^\d{4}-\d{2}-\d{2}$/.test(date)||date<'2000-01-01'||date>'2100-12-31'||localDate(new Date(date+'T12:00:00'))!==date)return false;
  if(task.date===date)return false;
  const previous={id,date:task.date,plan:[...state.plan],planDate:state.planDate},nextPlan=state.plan.filter(x=>x!==id);
  task.date=date;
  if(date===localDate()&&task.status!=='done')nextPlan.push(id);
  state.plan=nextPlan;
  if(!save()){task.date=previous.date;state.plan=previous.plan;return false;}
  if(!undo)calendarLastMove={...previous,toDate:date};
  render();
  const target=[...document.querySelectorAll('[data-calendar-move]')].find(b=>b.dataset.calendarMove===id);
  target?.focus({preventScroll:true});
  toast(`Đã chuyển “${task.title}” sang ${formatDate(date)}.`);
  return true;
}

function undoCalendarMove(){
  const move=calendarLastMove,task=move&&taskBy(move.id);
  if(!task||task.date!==move.toDate){calendarLastMove=null;render();toast('Công việc đã thay đổi. Không còn thao tác chuyển ngày để hoàn tác.');return;}
  const beforeDate=task.date,beforePlan=[...state.plan];task.date=move.date;
  // Restore only this task's selection; preserve changes made to other tasks.
  state.plan=state.plan.filter(id=>id!==move.id);
  const originalIndex=move.plan.indexOf(move.id);
  if(originalIndex>=0&&move.planDate===state.planDate)state.plan.splice(Math.min(originalIndex,state.plan.length),0,move.id);
  if(!save()){task.date=beforeDate;state.plan=beforePlan;return;}
  calendarLastMove=null;render();toast('Đã hoàn tác chuyển ngày.');
}

function chooseCalendarDate(id){
  const task=taskBy(id);if(!task)return;
  modal('Chuyển ngày công việc',`<p class="popup-description">${esc(task.title)}</p><label class="field">Ngày dự kiến<input type="date" name="moveDate" min="2000-01-01" max="2100-12-31" value="${esc(task.date||localDate())}" required autofocus></label><p class="calendar-help">Chuyển sang hôm nay sẽ thêm việc chưa hoàn thành vào kế hoạch. Chuyển sang ngày khác sẽ bỏ việc khỏi kế hoạch hôm nay.</p>`, '<button type="button" class="button" data-action="close">Hủy</button><button type="submit" class="button primary">Chuyển ngày</button>');
  $('#editor-form').onsubmit=e=>{e.preventDefault();const date=new FormData(e.target).get('moveDate');if(date===task.date){$('#editor').close();return;}if(moveCalendarTask(id,date))$('#editor').close();};
}

function calendarTarget(x,y){return document.elementFromPoint(x,y)?.closest('[data-drop-date]')||null;}
function highlightCalendarDay(day){document.querySelectorAll('.day.drop-target').forEach(d=>{if(d!==day)d.classList.remove('drop-target');});day?.classList.add('drop-target');}
function scrollCalendar(){
  const drag=calendarDrag;if(!drag?.started)return;
  const board=$('.week-grid');if(!board)return;
  const rect=board.getBoundingClientRect(),margin=44;
  if(drag.x<rect.left+margin)board.scrollLeft-=12;
  else if(drag.x>rect.right-margin)board.scrollLeft+=12;
  const top=$('.site-header')?.getBoundingClientRect().bottom||0;
  if(drag.y<top+50)window.scrollBy(0,-10);else if(drag.y>innerHeight-55)window.scrollBy(0,10);
  highlightCalendarDay(calendarTarget(drag.x,drag.y));
  calendarScrollFrame=requestAnimationFrame(scrollCalendar);
}
function cleanupCalendarDrag(){
  const drag=calendarDrag;
  cancelAnimationFrame(calendarScrollFrame);calendarScrollFrame=0;
  drag?.ghost?.remove();drag?.card?.classList.remove('is-dragging');
  document.body.classList.remove('calendar-dragging');highlightCalendarDay(null);
  if(drag?.capture?.hasPointerCapture?.(drag.pointerId))drag.capture.releasePointerCapture(drag.pointerId);
  calendarDrag=null;
}

document.addEventListener('pointerdown',e=>{
  if(e.button!==0||calendarDrag||page()!=='week'||$('#editor').open)return;
  const card=e.target.closest('[data-calendar-task]');if(!card)return;
  if(e.pointerType!=='mouse'&&!e.target.closest('[data-calendar-move]'))return;
  calendarDrag={id:card.dataset.calendarTask,pointerId:e.pointerId,startX:e.clientX,startY:e.clientY,x:e.clientX,y:e.clientY,card,capture:e.target,started:false};
});
document.addEventListener('pointermove',e=>{
  const drag=calendarDrag;if(!drag||drag.pointerId!==e.pointerId)return;
  drag.x=e.clientX;drag.y=e.clientY;
  if(!drag.started){
    if(Math.hypot(e.clientX-drag.startX,e.clientY-drag.startY)<7)return;
    drag.started=true;drag.capture.setPointerCapture?.(e.pointerId);
    drag.ghost=drag.card.cloneNode(true);drag.ghost.classList.add('calendar-ghost');drag.ghost.setAttribute('aria-hidden','true');drag.ghost.inert=true;
    drag.ghost.style.width=Math.min(230,drag.card.getBoundingClientRect().width)+'px';document.body.append(drag.ghost);
    drag.card.classList.add('is-dragging');document.body.classList.add('calendar-dragging');scrollCalendar();
  }
  e.preventDefault();drag.ghost.style.left=e.clientX+15+'px';drag.ghost.style.top=e.clientY+12+'px';
  highlightCalendarDay(calendarTarget(e.clientX,e.clientY));
},{passive:false});
document.addEventListener('pointerup',e=>{
  const drag=calendarDrag;if(!drag||e.pointerId!==drag.pointerId)return;
  const started=drag.started,date=started?calendarTarget(e.clientX,e.clientY)?.dataset.dropDate:null,id=drag.id;
  if(started){calendarClickBlock=performance.now()+400;e.preventDefault();}
  cleanupCalendarDrag();if(date)moveCalendarTask(id,date);
});
document.addEventListener('pointercancel',cleanupCalendarDrag);
window.addEventListener('blur',cleanupCalendarDrag);
window.addEventListener('hashchange',cleanupCalendarDrag);
document.addEventListener('dragstart',e=>{if(e.target.closest('[data-calendar-task]'))e.preventDefault();});
document.addEventListener('click',e=>{
  if(performance.now()<calendarClickBlock&&e.target.closest('.calendar-board')){e.preventDefault();e.stopImmediatePropagation();return;}
  const grip=e.target.closest('[data-calendar-move]');
  if(grip){e.preventDefault();e.stopImmediatePropagation();chooseCalendarDate(grip.dataset.calendarMove);}
  else if(e.target.closest('[data-calendar-undo]'))undoCalendarMove();
},true);
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&calendarDrag?.started){calendarClickBlock=performance.now()+400;cleanupCalendarDrag();toast('Đã hủy kéo thả.');return;}
  const card=e.target.closest('[data-calendar-task]');
  if(card&&e.altKey&&!e.ctrlKey&&!e.metaKey&&['ArrowLeft','ArrowRight'].includes(e.key)){
    e.preventDefault();const task=taskBy(card.dataset.calendarTask);if(task?.date)moveCalendarTask(task.id,addDays(task.date,e.key==='ArrowLeft'?-1:1));
  }
});
