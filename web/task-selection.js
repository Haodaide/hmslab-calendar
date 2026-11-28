'use strict';

function selectTask(id){
  if(!id||!taskBy(id))return;
  selectedTaskId=id;
  document.querySelectorAll('[data-task-row]').forEach(row=>{
    const selected=row.dataset.taskRow===id;
    row.classList.toggle('is-selected',selected);
    row.dataset.selected=String(selected);
  });
}

// Selection is independent of completion; clicking a row never checks it.
document.addEventListener('click',e=>{
  const row=e.target.closest('[data-task-row]');if(row)selectTask(row.dataset.taskRow);
},true);
document.addEventListener('focusin',e=>{
  const row=e.target.closest('[data-task-row]');if(row)selectTask(row.dataset.taskRow);
});
