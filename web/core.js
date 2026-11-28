/* Pure planning and calendar functions, shared by the UI and tests. */
(function (root) {
  'use strict';
  const groups = ['Đọc tài liệu', 'Phân tích dữ liệu', 'Thí nghiệm', 'Viết & tổng hợp', 'Phát triển sản phẩm', 'Điều phối'];
  const coverPaths=['assets/projects/materials.webp','assets/projects/prototype.webp','assets/projects/paper.webp'];
  function validCover(value){return typeof value==='string'&&(coverPaths.includes(value)||(/^data:image\/webp;base64,[A-Za-z0-9+/]+=*$/.test(value)&&value.length<=400000));}
  function projectCover(p){
    if(validCover(p.cover))return p.cover;
    if(p.id==='p1')return coverPaths[0];if(p.id==='p2')return coverPaths[1];if(p.id==='p3')return coverPaths[2];
    const key=(p.id||p.name||'').split('').reduce((sum,ch)=>sum+ch.charCodeAt(0),0);
    return coverPaths[key%coverPaths.length];
  }
  function localDate(date = new Date()) {
    return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
  }
  function choosePlan(tasks, energy, budget, today = localDate()) {
    const chosen = []; let minutes = 0;
    const eligible = tasks.filter(t => t.status !== 'done' && t.energy <= energy && (!t.date || t.date <= today));
    eligible.sort((a,b) => (b.date && b.date < today ? 1 : 0) - (a.date && a.date < today ? 1 : 0) || b.priority-a.priority || (a.date || '9999').localeCompare(b.date || '9999') || a.minutes-b.minutes);
    for (const task of eligible) {
      if (minutes + task.minutes <= budget) { chosen.push(task.id); minutes += task.minutes; }
    }
    return chosen;
  }
  function schedule(tasks, date, start, busy = [], gap = 10) {
    let cursor = new Date(`${date}T${start}:00`);
    const endOfDay = new Date(`${date}T23:59:00`);
    const intervals = busy.filter(e => e.status !== 'cancelled' && e.transparency !== 'transparent').map(e => ({start: new Date(e.start.dateTime || `${e.start.date}T00:00:00`), end: new Date(e.end.dateTime || `${e.end.date}T00:00:00`)})).sort((a,b)=>a.start-b.start);
    return tasks.map(task => {
      let end = new Date(+cursor + task.minutes*60000);
      for (const event of intervals) {
        if (cursor < event.end && end > event.start) { cursor = new Date(event.end); end = new Date(+cursor + task.minutes*60000); }
      }
      if (end > endOfDay) throw new Error('Không đủ thời gian trong ngày. Hãy bớt việc hoặc chọn giờ bắt đầu sớm hơn.');
      const result = {task, start: cursor.toISOString(), end: end.toISOString()};
      cursor = new Date(+end + gap*60000); return result;
    });
  }
  const escapeICS = s => String(s).replace(/\\/g,'\\\\').replace(/\r?\n/g,'\\n').replace(/;/g,'\\;').replace(/,/g,'\\,');
  function ics(slots) {
    const stamp = d => new Date(d).toISOString().replace(/[-:]/g,'').replace(/\.\d{3}Z/,'Z');
    const lines = ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//HMSlab//Research Planner//VI','CALSCALE:GREGORIAN'];
    for (const s of slots) lines.push('BEGIN:VEVENT',`UID:${s.task.id}-${s.start.slice(0,10)}@nhip.local`,`DTSTAMP:${stamp(new Date())}`,`DTSTART:${stamp(s.start)}`,`DTEND:${stamp(s.end)}`,`SUMMARY:${escapeICS(s.task.title)}`,`DESCRIPTION:${escapeICS(s.task.notes || s.task.group)}`,'END:VEVENT');
    lines.push('END:VCALENDAR');
    // Fold at 75 UTF-8 octets, including continuation space (RFC 5545).
    return lines.map(line => { let out='', current='', bytes=0; for (const ch of line) { const size=new TextEncoder().encode(ch).length; if(bytes+size>75) {out+=current+'\r\n'; current=' '; bytes=1;} current+=ch; bytes+=size; } return out+current; }).join('\r\n')+'\r\n';
  }
  function validate(data) {
    const dateOK = d => !d || (/^\d{4}-\d{2}-\d{2}$/.test(d) && !isNaN(new Date(d+'T00:00:00').getTime()) && localDate(new Date(d+'T00:00:00'))===d);
    if (!data || data.version !== 1 || !Array.isArray(data.tasks) || !Array.isArray(data.projects) || !data.settings || !Array.isArray(data.plan)) throw new Error('Tệp sao lưu không đúng định dạng HMSlab.');
    const ids = new Set();
    for (const p of data.projects) {
      if(p.cover!==undefined&&!validCover(p.cover))throw new Error('Ảnh dự án trong tệp không hợp lệ.');
      if (!p || typeof p.id !== 'string' || !p.id || ids.has(p.id) || typeof p.name !== 'string' || !p.name.trim() || !dateOK(p.deadline) || typeof p.color !== 'string' || !/^#[0-9a-f]{6}$/i.test(p.color)) throw new Error('Dự án trong tệp không hợp lệ.');
      ids.add(p.id);
    }
    const tids=new Set();
    for (const t of data.tasks) {
      if (!t || typeof t.id !== 'string' || !t.id || tids.has(t.id) || typeof t.title !== 'string' || !t.title.trim() || !groups.includes(t.group) || ![1,2,3].includes(t.energy) || ![1,2,3].includes(t.priority) || !Number.isInteger(t.minutes) || t.minutes < 5 || t.minutes>480 || !['todo','doing','done'].includes(t.status) || !dateOK(t.date) || (t.project && !ids.has(t.project)) || typeof t.notes !== 'string' || (t.eventId && !/^[a-v0-9]+$/.test(t.eventId))) throw new Error('Công việc trong tệp không hợp lệ.');
      tids.add(t.id);
    }
    if (!data.plan.every(id=>typeof id==='string' && tids.has(id)) || new Set(data.plan).size!==data.plan.length || ![1,2,3].includes(data.energy) || !Number.isInteger(data.budget) || data.budget<15 || data.budget>480 || !dateOK(data.planDate) || typeof data.settings.clientId !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(data.settings.start)) throw new Error('Thiết lập trong tệp không hợp lệ.');
    return data;
  }
  root.Nhip = {groups, localDate, choosePlan, schedule, ics, validate, coverPaths, validCover, projectCover};
})(globalThis);
