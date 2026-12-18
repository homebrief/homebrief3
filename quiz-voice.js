/* Homebrief.au preview 5b: quiz-style steps, voice removed for now (voice version kept in backup).
   Loaded after the main script, so it uses its globals (locationSet, budgetSlider, featState, validators…). */
(function(){
'use strict';
var form=$('brief-form'), body=$('form-body'), card=$('form-card');
var blocks=Array.prototype.slice.call(body.querySelectorAll(':scope > .q-block'));
var STEP_NAMES=['Areas','Home type','Budget','The basics','Wish list','Condition','Timing','Your situation','Anything else','Your details','Finish'];
var ids=['location','type','budget','basics','wishlist','condition','timeline','situation','notes','contact','finish'];
blocks.forEach(function(b,i){ b.dataset.step=ids[i]||('s'+i); var l=b.querySelector('.q-label'); if(l){ l.setAttribute('tabindex','-1'); } });
var cur=0, quizOn=false;

// ── quiz chrome ─────────────────────────────
var top=el('div','qz-top');
var row=el('div','qz-row');
var back=el('button','qz-back','← Back'); back.type='button';
var count=el('div','qz-count','');
row.appendChild(back); row.appendChild(count);
var bar=el('div','qz-bar'); var fill=el('div','qz-fill'); bar.appendChild(fill);
bar.setAttribute('role','progressbar'); bar.setAttribute('aria-valuemin','0'); bar.setAttribute('aria-valuemax',String(blocks.length));
top.appendChild(row); top.appendChild(bar);
form.insertBefore(top, body);
var nav=el('div','qz-nav');
var next=el('button','qz-next','Next →'); next.type='button';
var skip=el('button','qz-skip','Skip'); skip.type='button';
nav.appendChild(skip); nav.appendChild(next);
form.appendChild(nav);
var glance=el('div','glance'); glance.id='glance';
blocks[blocks.length-1].insertBefore(glance, blocks[blocks.length-1].firstChild);

var OPTIONAL={wishlist:1,condition:1,timeline:1,situation:1,notes:1,type:1,basics:1};
function validateStep(i){
  var s=blocks[i].dataset.step;
  if(s==='location') return vLoc();
  if(s==='budget') return vBudget();
  if(s==='contact'){ var a=vName(), b=vContactAll(), c=vPref(); return a&&b&&c; }
  return true;
}
function show(i,opts){
  opts=opts||{};
  cur=Math.max(0,Math.min(blocks.length-1,i));
  blocks.forEach(function(b,j){ b.classList.toggle('qz-active',j===cur); });
  var last=cur===blocks.length-1;
  count.textContent=last?'Last step':('Question '+(cur+1)+' of '+(blocks.length-1));
  fill.style.width=(((cur+1)/blocks.length)*100)+'%';
  bar.setAttribute('aria-valuenow',String(cur+1));
  bar.setAttribute('aria-label','Step '+(cur+1)+' of '+blocks.length+': '+STEP_NAMES[cur]);
  back.style.visibility=(cur===0)?'hidden':'visible';   // nothing before Question 1
  nav.hidden=last;
  skip.hidden=!OPTIONAL[blocks[cur].dataset.step];
  next.textContent=(cur===blocks.length-2)?'Review my brief →':'Next →';
  if(last) renderGlance();
  if(!opts.initial){
    var r=card.getBoundingClientRect();
    if(r.top<0||r.top>window.innerHeight*0.5) window.scrollTo({top:window.scrollY+r.top-12,behavior:opts.instant?'auto':'smooth'});
    if(!opts.noFocus){ var l=blocks[cur].querySelector('.q-label'); if(l) try{ l.focus({preventScroll:true}); }catch(e){} }
  }
}
function startQuiz(at,opts){
  quizOn=true;
  form.hidden=false;
  body.classList.add('qz'); card.classList.add('qz-card');
  show(at||0, opts);
}
next.addEventListener('click',function(){ if(validateStep(cur)) show(cur+1); });
skip.addEventListener('click',function(){ show(cur+1); });
back.addEventListener('click',function(){ if(cur>0) show(cur-1); });
// single-choice "Timing" auto-advances after a short pause
document.querySelector('[data-group="timeline"]').addEventListener('click',function(e){
  var b=e.target.closest('button[data-value]'); if(!b||!quizOn) return;
  if(b.getAttribute('aria-pressed')==='true') setTimeout(function(){ if(blocks[cur].dataset.step==='timeline') show(cur+1); },380);
});

function persona(p){
  var who={'First home':'First home buyer','Upgrading':'Upsizer','Downsizing':'Downsizer','Investor':'Investor'}[p.buyer_type]||'Home hunter';
  var t=(p.property_types&&p.property_types.length===1&&p.property_types[0]!=='Open to anything')?p.property_types[0].toLowerCase():'home';
  var bits=[]; if(p.bedrooms) bits.push(p.bedrooms+'+ bed '+t); else bits.push(t);
  var icon={'house':'🏡','apartment':'🏙️','townhouse':'🏘️','land only':'🌳'}[t]||'🏠';
  if(p.must_have&&p.must_have.indexOf('Views')>=0) icon='🌊';
  var where=p.locations.slice(0,2).join(' & ')+(p.locations.length>2?' +'+(p.locations.length-2):'');
  return {icon:icon, who:who, line:bits[0]+(where?' in '+where:'')};
}
function renderGlance(){
  var p=buildPayload(); glance.textContent='';
  var pe=persona(p);
  var h=el('div','glance-head');
  h.appendChild(el('div','glance-icon',pe.icon));
  var tx=el('div'); tx.appendChild(el('div','glance-kicker','Your brief at a glance'));
  tx.appendChild(el('div','glance-title',pe.who+': '+pe.line)); h.appendChild(tx);
  glance.appendChild(h);
  var dl=el('dl','glance-dl');
  function r(k,v,step){ if(v==null||v===''||(Array.isArray(v)&&!v.length)) return; var d=el('div','glance-row'); d.appendChild(el('dt',null,k)); d.appendChild(el('dd',null,Array.isArray(v)?v.join(', '):String(v)));
    var e=el('button','glance-edit','Edit'); e.type='button'; e.setAttribute('aria-label','Edit '+k); e.addEventListener('click',function(){ show(ids.indexOf(step)); }); d.appendChild(e); dl.appendChild(d); }
  r('Areas',p.locations,'location'); r('Budget',p.budget,'budget'); r('Home',p.property_types,'type');
  r('Size',[p.bedrooms?p.bedrooms+'+ bed':null,p.bathrooms?p.bathrooms+'+ bath':null,p.car_spaces?p.car_spaces+'+ car':null].filter(Boolean),'basics');
  r('Must have',p.must_have,'wishlist'); r('Nice to have',p.nice_to_have,'wishlist'); r('Condition',p.condition,'condition'); r('Timing',p.timeline,'timeline');
  r('Contact',[p.name,p.email,p.phone].filter(Boolean).join(' · '),'contact');
  glance.appendChild(dl);
}

// Called at the top of the form's submit handler. Returns true when it handled the event.
function interceptSubmit(){
  if(!quizOn) return false;
  if(cur<blocks.length-1){ if(validateStep(cur)) show(cur+1); return true; }
  return false;
}
function showFor(node){
  if(!quizOn||!node) return;
  var b=node.closest('.q-block'); var i=blocks.indexOf(b); if(i>=0&&i!==cur) show(i,{noFocus:true});
}
function done(){ nav.hidden=true; top.hidden=true; }

// Start straight on Question 1 (Areas), without scrolling or stealing focus on page load.
startQuiz(0,{initial:true});
window.HBQuiz={interceptSubmit:interceptSubmit, showFor:showFor, done:done, start:startQuiz};
})();
