'use strict';

function projectCoverMarkup(p,className='project-cover',interactive=false){
  const image=`<img class="${className}" src="${esc(Nhip.projectCover(p))}" alt="Ảnh minh họa ${esc(p.name)}" width="960" height="640" loading="lazy">`;
  return interactive?`<button type="button" class="project-cover-button" data-open-project="${esc(p.id)}" aria-label="Mở dự án ${esc(p.name)}">${image}</button>`:image;
}

function projectImagePicker(p){
  const current=Nhip.projectCover(p);
  return `<fieldset class="image-picker"><legend>Ảnh minh họa dự án</legend><input type="hidden" name="cover" value="${esc(current)}"><img id="project-image-preview" src="${esc(current)}" width="600" height="400" alt="Ảnh bìa đang chọn"><div class="image-presets">${Nhip.coverPaths.map((path,i)=>`<button type="button" data-cover-preset="${path}" class="${current===path?'selected':''}" aria-pressed="${current===path}" aria-label="${['Nghiên cứu vật liệu','Phát triển sản phẩm','Bài báo khoa học'][i]}"><img src="${path}" width="180" height="120" alt="${['Nghiên cứu vật liệu','Phát triển sản phẩm','Bài báo khoa học'][i]}"></button>`).join('')}</div><label class="button upload-cover" for="project-photo">Tải ảnh của bạn</label><input id="project-photo" type="file" accept="image/jpeg,image/png,image/webp" hidden><p class="image-upload-note" id="cover-upload-status" role="status">JPG, PNG hoặc WebP · tối đa 10 MB. Ảnh được lưu cùng dự án.</p></fieldset>`;
}

function selectProjectImage(value){
  const form=$('#editor-form');if(!form.elements.cover)return;
  form.elements.cover.value=value;$('#project-image-preview').src=value;
  form.querySelectorAll('[data-cover-preset]').forEach(button=>{const active=button.dataset.coverPreset===value;button.classList.toggle('selected',active);button.setAttribute('aria-pressed',String(active));});
}

document.addEventListener('click',e=>{
  const button=e.target.closest('[data-cover-preset]');if(button)selectProjectImage(button.dataset.coverPreset);
});
document.addEventListener('change',async e=>{
  if(e.target.id!=='project-photo'||!e.target.files[0])return;
  const file=e.target.files[0],form=e.target.form,submit=form.querySelector('[type=submit]'),status=$('#cover-upload-status');
  if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>10*1024*1024){status.textContent='Chọn ảnh JPG, PNG hoặc WebP không quá 10 MB.';e.target.value='';return;}
  submit.disabled=true;status.textContent='Đang chuẩn bị ảnh…';
  let bitmap;
  try{
    bitmap=await createImageBitmap(file);
    if(!bitmap.width||!bitmap.height)throw new Error('Không đọc được kích thước ảnh.');
    const canvas=document.createElement('canvas'),scale=Math.min(1,960/bitmap.width,640/bitmap.height);canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));canvas.getContext('2d').drawImage(bitmap,0,0,canvas.width,canvas.height);
    let image=canvas.toDataURL('image/webp',.82);
    if(image.length>400000)image=canvas.toDataURL('image/webp',.6);
    if(!Nhip.validCover(image))throw new Error('Ảnh còn quá lớn. Hãy chọn ảnh có ít chi tiết hơn.');
    if(!form.isConnected||!status.isConnected||!form.elements.cover)return;
    selectProjectImage(image);status.textContent='Ảnh đã sẵn sàng. Bấm Lưu dự án để giữ thay đổi.';
  }catch(error){if(status.isConnected)status.textContent=error.message||'Không đọc được tệp ảnh này. Hãy thử ảnh khác.';}
  finally{bitmap?.close();if(submit.isConnected)submit.disabled=false;e.target.value='';}
});
