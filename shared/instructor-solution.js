const $=id=>document.getElementById(id);
const STORAGE_KEY='investments-instructor-key';
const chapter=document.body.dataset.chapter;
const expectedViews=Number(document.body.dataset.views);
const CONTEXT='investments-'+chapter+'-instructor-solution-v1';
let slides=[],position=0,revealed=[],full=false,busy=false,payload;
function storedKey(){try{return sessionStorage.getItem(STORAGE_KEY)||'';}catch{return '';}}
function saveKey(value){try{value?sessionStorage.setItem(STORAGE_KEY,value):sessionStorage.removeItem(STORAGE_KEY);}catch{}}
function bytes(s){return Uint8Array.from(atob(s),c=>c.charCodeAt(0));}
async function unseal(p,password,context){
 if(p.version!==1||p.context!==context||p.iterations!==600000)throw new Error('The solution format is not supported. Reload the page.');
 const material=await crypto.subtle.importKey('raw',new TextEncoder().encode(password),'PBKDF2',false,['deriveKey']);
 const key=await crypto.subtle.deriveKey({name:'PBKDF2',salt:bytes(p.salt),iterations:p.iterations,hash:'SHA-256'},material,{name:'AES-GCM',length:256},false,['decrypt']);
 try{return await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes(p.iv),additionalData:new TextEncoder().encode(context),tagLength:128},key,bytes(p.ciphertext));}
 catch{throw new Error('Access key not accepted. Use your instructor access key.');}
}
async function decrypt(password){
 if(!crypto.subtle)throw new Error('Use the HTTPS address in a current browser to unlock this page.');
 if(!payload){const response=await fetch('solution.enc.json',{cache:'no-store',referrerPolicy:'no-referrer'});if(!response.ok)throw new Error('The solution could not be loaded. Please try again.');payload=await response.json();}
 return new TextDecoder().decode(await unseal(payload,password,CONTEXT));
}
function maxSteps(slide){return Math.max(0,...[...slide.querySelectorAll('[data-reveal]')].map(el=>Number(el.dataset.reveal)));}
function render(){
 slides.forEach((slide,i)=>{
  slide.hidden=!full&&i!==position;
  slide.querySelectorAll('[data-reveal]').forEach(el=>{el.hidden=!full&&Number(el.dataset.reveal)>revealed[i];});
  slide.querySelectorAll('[data-until]').forEach(el=>{el.hidden=full||revealed[i]>=Number(el.dataset.until);});
 });
 $('viewSelect').value=String(position);$('previous').disabled=position===0;
 const nav=$('viewNav');
 if(nav){
  const buttons=[...nav.children];
  buttons.forEach((button,i)=>{
   if(i===position)button.setAttribute('aria-current','step');
   else button.removeAttribute('aria-current');
   const total=maxSteps(slides[i]);
   const complete=total>0&&revealed[i]===total;
   button.toggleAttribute('data-complete',complete);
   button.firstElementChild.textContent=complete?'✓':String(i+1);
   button.setAttribute('aria-label','View '+(i+1)+', '+slides[i].dataset.title+(complete?', complete':''));
  });
 }
 const max=maxSteps(slides[position]),step=revealed[position];
 const progress=$('viewProgress');
 if(progress){
  progress.max=Math.max(1,max);
  progress.value=step;
  progress.hidden=max===0;
 }
 $('stepStatus').textContent='View '+(position+1)+' of '+slides.length+' · '+step+' of '+max+' solution steps shown';
 $('next').textContent=step<max?'Reveal next step':position<slides.length-1?'Next view →':'Discussion complete';
 $('next').disabled=step===max&&position===slides.length-1;
 $('restart').disabled=step===0;
 $('handout').textContent=full?'Presentation view':'Full solution';$('handout').setAttribute('aria-pressed',String(full));
 document.body.classList.toggle('full-solution',full);
 $('content').querySelectorAll('.handout-only').forEach(el=>{el.hidden=!full;});
}
function focusTitle(){const title=slides[position].querySelector('h2');title.tabIndex=-1;title.focus({preventScroll:true});}
function go(index){position=Math.max(0,Math.min(slides.length-1,index));render();focusTitle();window.scrollTo({top:0,behavior:'instant'});}
function next(){if(!slides.length||full)return;if(revealed[position]<maxSteps(slides[position])){revealed[position]++;render();}else if(position<slides.length-1)go(position+1);}
let lastReset='';
function resetAll(stamp){
 if(!stamp||stamp===lastReset)return;lastReset=stamp;
 if(!slides.length)return;
 position=0;revealed=slides.map(()=>0);full=false;render();window.scrollTo({top:0,behavior:'instant'});
 if(document.visibilityState==='visible')focusTitle();
}
window.addEventListener('storage',event=>{if(event.key==='investments-solution-reset:'+chapter)resetAll(event.newValue);});
try{const channel=new BroadcastChannel('investments-instructor-solutions');channel.onmessage=event=>{if(event.data?.type==='reset'&&event.data.caseId===chapter)resetAll(event.data.stamp);};}catch{}
function mount(html){
 // Only authenticated, locally decrypted course content is inserted here.
 $('content').innerHTML=html;slides=[...$('content').querySelectorAll('.slide')];
 if(!Number.isInteger(expectedViews)||expectedViews<1||slides.length!==expectedViews)throw new Error('Incomplete solution. Please reload the page.');
 position=0;revealed=slides.map(()=>0);full=false;$('viewSelect').replaceChildren();$('viewNav')?.replaceChildren();
 slides.forEach((slide,i)=>{
  const option=document.createElement('option');
  option.value=String(i);option.textContent=String(i+1).padStart(2,'0')+' · '+slide.dataset.title;
  $('viewSelect').append(option);
  const nav=$('viewNav');
  if(!nav)return;
  const button=document.createElement('button');
  button.type='button';button.className='case-step solution-view';
  const icon=document.createElement('span');
  icon.className='case-step-icon';icon.setAttribute('aria-hidden','true');
  const label=document.createElement('span');
  label.textContent=slide.dataset.title
    .replace(/^Gate \d+ · /,'')
    .replace(/^Recommendation and /,'Verdict and ')
    .replace('The spreadsheet case','Spreadsheet setup')
    .replace('Operating free cash flows','Operating FCF');
  button.append(icon,label);button.addEventListener('click',()=>go(i));
  nav.append(button);
 });
 $('locked').hidden=true;$('solution').hidden=false;document.body.classList.add('unlocked');render();
}
async function unlock(password){
 if(busy)return;busy=true;$('unlockButton').disabled=true;$('accessStatus').className='';$('accessStatus').textContent='Unlocking…';
 try{mount(await decrypt(password));saveKey(password);$('accessKey').value='';$('accessStatus').textContent='';focusTitle();}
 catch(error){$('solution').hidden=true;$('content').replaceChildren();$('locked').hidden=false;document.body.classList.remove('unlocked');$('accessStatus').textContent=error.message;$('accessStatus').className='error';$('accessKey').focus();}
 finally{password='';busy=false;$('unlockButton').disabled=false;}
}
function lock(){
 saveKey('');$('solution').hidden=true;$('content').replaceChildren();$('viewSelect').replaceChildren();$('viewNav')?.replaceChildren();slides=[];revealed=[];position=0;full=false;
 document.body.classList.remove('unlocked','full-solution');$('locked').hidden=false;$('accessStatus').textContent='Solution locked.';$('accessKey').value='';$('accessKey').focus();
 if(document.fullscreenElement)void document.exitFullscreen().catch(()=>{});
}
$('unlockForm').addEventListener('submit',event=>{event.preventDefault();const password=$('accessKey').value.trim();if(password)void unlock(password);});
$('previous').addEventListener('click',()=>go(position-1));$('next').addEventListener('click',next);
$('restart').addEventListener('click',()=>{revealed[position]=0;render();});
$('viewSelect').addEventListener('change',()=>go(Number($('viewSelect').value)));
$('handout').addEventListener('click',()=>{full=!full;render();window.scrollTo({top:0,behavior:'instant'});});
$('print').addEventListener('click',()=>window.print());$('lock').addEventListener('click',lock);
$('downloadWorkbook')?.addEventListener('click',async()=>{
 const button=$('downloadWorkbook'),status=$('downloadStatus');let password=storedKey();
 if(button.disabled||!password||$('solution').hidden)return;
 button.disabled=true;button.textContent='Preparing Excel…';status.textContent='';
 try{
  const response=await fetch('workbook.enc.json',{cache:'no-store',referrerPolicy:'no-referrer'});if(!response.ok)throw new Error('Workbook could not be loaded. Please try again.');
  const data=await unseal(await response.json(),password,'investments-'+chapter+'-instructor-workbook-v1');
  if($('solution').hidden||storedKey()!==password)return;
  const url=URL.createObjectURL(new Blob([data],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}));
  const a=document.createElement('a');a.href=url;a.download='Green_Wheels_Instructor_Solution.xlsx';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);status.textContent='Excel solution downloaded.';
 }catch(error){status.textContent=error.message;button.textContent='Retry Excel download';}
 finally{password='';button.disabled=false;if(button.textContent==='Preparing Excel…')button.textContent='Download Excel solution';}
});
$('fullscreen').addEventListener('click',async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();}catch{$('stepStatus').textContent='Use your browser’s full-screen command to maximise this view.';}});
document.addEventListener('keydown',event=>{
 if(!$('locked').hidden||full||event.altKey||event.ctrlKey||event.metaKey||event.shiftKey||['INPUT','SELECT','TEXTAREA','A'].includes(event.target.tagName))return;
 if(event.key===' '&&event.target.tagName!=='BUTTON'){event.preventDefault();next();}
 if(event.key==='ArrowRight'){event.preventDefault();go(position+1);}
 if(event.key==='ArrowLeft'){event.preventDefault();go(position-1);}
});
// Do not retain decrypted course content in the browser's back/forward cache.
window.addEventListener('pagehide',()=>{$('content').replaceChildren();$('viewNav')?.replaceChildren();$('viewSelect').replaceChildren();slides=[];revealed=[];$('solution').hidden=true;$('locked').hidden=false;document.body.classList.remove('unlocked','full-solution');});
window.addEventListener('pageshow',event=>{if(event.persisted){const key=storedKey();if(key)void unlock(key);}});
const initialKey=storedKey();if(initialKey)void unlock(initialKey);
