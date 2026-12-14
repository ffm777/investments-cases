(async()=>{
'use strict';
const $=id=>document.getElementById(id);
const layout=window.InvestmentsCaseLayout.create({onStart:save});
const done=layout.completed;
const homework=new URLSearchParams(location.search).get('homework')==='1';
if(homework){
 $('liveInfo').hidden=true;
 $('liveStatus').textContent='Individual homework · No live tracking. Your answers are not sent to your instructor.';
}
const live=homework?{key:x=>x,passed:()=>{}}:await window.InvestmentsLive.start('chapter5');
const key=live.key('investments-chapter5-solo-v2');
const specs={
customers1:[1,'Customers in year 1','Model!E16',2200,0,'Use population × 1%. Growth starts in year 2.'],

revenue1:[1,'Total revenue in year 1 (EUR)','Model!E20',488400,1,'Include 12 monthly fees plus 120 rides with three half-hours each.'],
revenue5:[1,'Total revenue in year 5 (EUR)','Model!I20',488400*1.02**4,1,'Grow the customer base four times from year 1 to year 5. Keep prices constant.'],
tax0:[2,'Date-0 tax expense / benefit (EUR, enter the benefit as negative)','Model!D28',-52500,1,'The app creates negative EBIT at date 0. Multiply by 35%; enter negative tax expense.'],
fcf0:[2,'Date-0 free cash flow (EUR)','Model!D33',-342500,1,'Subtract €245000 bicycle capex and the €150000 app expense, then add its immediate tax saving.'],
ebit1:[2,'EBIT in year 1 (EUR)','Model!E27',247280,1,'Subtract maintenance, administration, support and €49000 depreciation. Do not charge the app again.'],
fcf1:[2,'Free cash flow in year 1 (EUR)','Model!E33',209732,1,'Tax EBIT, then add back depreciation. No new capex occurs in year 1.'],

npv:[3,'Net present value (EUR)','Model!E7',534104.5235745132,1,'NPV uses years 1–5; add date-0 FCF separately. Discount at 8%.'],

irr:[3,'Internal rate of return (%)','Model!E8',56.29281846230745,.005,'Use all six cash flows, from date 0 through year 5. Enter the rate in percent to two decimal places.'],
payback:[3,'Payback: first whole year-end (years)','Model!E9',2,0,'Use the cumulative undiscounted cash-flow row. Here cash flows arrive at year-end; do not interpolate.'],
customerNpv:[4,'NPV with 0.8% starting customer share (EUR)','Review!F9',317978.12228067254,1,'Change Inputs!C7 only; keep 2% growth, €0.33 per ride and 8% discount rate.'],
costNpv:[4,'NPV with €0.45 maintenance per ride (EUR)','Review!F10',448791.47043220757,1,'Restore customer share to 1.0%, then change Inputs!C20 only.'],
rateNpv:[4,'NPV with 12% discount rate (EUR)','Review!F11',447542.3236301511,1,'Restore €0.33 maintenance and 1% customer share before changing the rate.'],
lowPay:[4,'Payback at 0.8% uptake (years)','Review!G9',3,0,'Read the first nonnegative year-end in row 37 while C7 is 0.8%. Restore C7 afterwards.'],
feeNpv:[4,'NPV with a €9 monthly fee (EUR)','Review!F12',605198.73,1,'Only C12 changes. Check whether every subscription formula uses that input.'],
halfNpv:[4,'NPV with 0.5% starting share (EUR)','Review!F13',-6211.48,1,'Use 0.5% in C7, with the original fee, maintenance cost and discount rate. Check the sign.'],
minimum:[4,'Minimum whole customers for a nonnegative NPV','Review!C36',1113,0,'Check both neighbours. One fewer must produce a negative NPV. Use a count divided by C6, without rounding the share.'],
minNpv:[4,'NPV at this minimum (EUR)','Review!D36',174.07,1,'Divide the whole customer count by population in Inputs C7. Avoid rounding the percentage. Restore C7 after the test.']
};
const choice={
 decision:[3,'accept','Does the base-case NPV create or destroy value?'],
 interval:[3,'50','Read down column C on Review. Find the change from positive to negative.'],
 meaning:[3,'irr','Which rate makes the present value of inflows equal the initial outflow?'],
 conflict:[4,'ceo','Compare NPV with zero and payback with two years. Payback ignores later flows.'],
 driver:[4,'customers','Compare the NPVs in F9 through F11 with the same base NPV.'],
 vote:[4,null,'Choose the recommendation you would defend in class.'],
 reason:[4,null,'Support the decision with a figure and explain your reasoning.'],
 risk:[4,null,'Identify a critical assumption.'],
 action:[4,null,'Suggest a specific check before investing.']
};
for(const [id,[p,label,ref,target]] of Object.entries(specs)){
 const el=document.createElement('div');el.className='field';
 el.innerHTML='<label for="'+id+'">'+label+'<br><span class="sheetref">'+ref+'</span></label><div class="entry"><div style="width:100%;min-width:0"><input id="'+id+'" inputmode="decimal" data-number-kind="'+(id==='irr'?'percent':'number')+'" autocomplete="off" aria-describedby="fb-'+id+'"></div></div><span class="feedback" aria-live="polite" id="fb-'+id+'"></span>';
 $('fields'+p).append(el);
 if(label.includes('EUR')){
  const sign=document.createElement('button');sign.type='button';sign.className='sign';sign.textContent='±';sign.setAttribute('aria-label','Change sign of '+label);
  sign.onclick=()=>{const f=$(id);const s=f.value.trim();f.value=/^[-−]/.test(s)?s.slice(1):'-'+s;f.dispatchEvent(new Event('input',{bubbles:true}));f.focus();if(s)validate(id);};
  el.querySelector('.entry').append(sign);
 }
}
const entries={...specs,...choice};
const ids=Object.keys(entries);
function save(){
 try{localStorage.setItem(key,JSON.stringify({started:layout.started,a:Object.fromEntries(ids.map(id=>[id,$(id).value]))}));}
 catch{$('saveState').textContent='Browser storage unavailable. Keep this page open, save the workbook and download your decision note before leaving.';}
}
function validate(id){
 const f=$(id), feedback=$('fb-'+id);
 let good, msg;
 if(specs[id]){
  const [,,,target,tol,hint]=specs[id], value=window.InvestmentsNumbers.read(f);
  good=Number.isFinite(value)&&Math.abs(value-target)<=tol;
  msg=good?(tol>=1?'Correct within €1.':'Correct.'):Number.isFinite(value)?hint:'Enter a number. Either decimal separator is fine.';
 }else{
  const [,target,hint]=choice[id];
  good=target===null?!!f.value.trim():f.value===target;
  msg=good?(target===null?'Recorded for discussion.':'Correct.'):hint;
 }
 f.setAttribute('aria-invalid',String(!good));f.dataset.ok=String(good);
 feedback.className='feedback '+(good?'good':'bad');feedback.textContent=msg;return good;
}
function check(p,report=true){
 if(!layout.canCheck(p,report))return;
 const bad=ids.filter(id=>entries[id][0]===p&&!validate(id)),ok=bad.length===0;
 $('status'+p).textContent=ok?'Gate complete.':'Check the marked fields and try again.';
 if(ok&&report)live.passed(p);
 layout.finishCheck(p,ok,report);
 $('finish').hidden=!done.has(4);save();
 if(report&&(!ok||p===4)){
   const target=ok?$('finish'):$(bad[0]);target.focus({preventScroll:true});
   (target.closest('.field')||target).scrollIntoView({block:'start'});
 }
}
let saved={};
try{saved=JSON.parse(localStorage.getItem(key)||'{}')||{};}catch{}
for(const id of ids){
 const f=$(id),p=entries[id][0];
 if(typeof saved.a?.[id]==='string')f.value=saved.a[id];
 f.addEventListener('input',()=>{
  if(done.has(p)){done.delete(p);$('status'+p).textContent='Changed. Check this gate again.';layout.sync();}
  $('finish').hidden=true;f.removeAttribute('aria-invalid');delete f.dataset.ok;$('fb-'+id).textContent='';save();
 });
 f.addEventListener('change',()=>{if(f.value.trim())validate(id);});
}
document.querySelectorAll('[data-check]').forEach(b=>b.onclick=()=>check(Number(b.dataset.check)));
function download(filename,content){
 if(!done.has(4))return;
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([content],{type:'text/plain;charset=utf-8'}));a.download=filename;
 document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
}
$('downloadNote').onclick=()=>download('Green-Wheels-Decision.txt',[
 'GREEN WHEELS  /  Investment committee', $('vote').selectedOptions[0].textContent,'',
 'Base NPV (EUR)   '+$('npv').value,'IRR (%)   '+$('irr').value,'Payback (years)   '+$('payback').value,
 '0.8% uptake   EUR '+$('customerNpv').value+' NPV, payback in year '+$('lowPay').value,
 'Minimum customers   '+$('minimum').value+'   /   NPV (EUR)   '+$('minNpv').value,
 '','Reasons',$('reason').value,'','Critical assumption',$('risk').value,'','Next step',$('action').value
].join('\r\n'));
$('ballot').onclick=()=>download('Green-Wheels-Vote.txt','GREEN-WHEELS-V1|'+$('vote').value);
$('print').onclick=()=>window.print();
$('reset').addEventListener('click',()=>{
 if(!confirm('Clear this attempt and the written note from this browser? Your downloads, workbook and recorded class progress are unchanged.'))return;
 for(const id of ids){const f=$(id);f.value='';f.removeAttribute('aria-invalid');delete f.dataset.ok;$('fb-'+id).textContent='';}
 for(let n=1;n<=4;n++)$('status'+n).textContent='';
 $('finish').hidden=true;layout.reset();save();
});
window.InvestmentsNumbers.mount();
layout.restore(check,{started:saved.started,hasSavedWork:ids.some(id=>$(id).value.trim())});
})();