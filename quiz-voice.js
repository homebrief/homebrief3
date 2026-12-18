/* Homebrief.au preview 5: quiz-style steps + "Say your brief" voice option + notes voice note, Nick-only copy.
   Loaded after the main script, so it uses its globals (locationSet, budgetSlider, featState, validators…). */
(function(){
'use strict';
var form=$('brief-form'), body=$('form-body'), card=$('form-card');
var pick=$('mode-pick'), vp=$('voice-panel');
var blocks=Array.prototype.slice.call(body.querySelectorAll(':scope > .q-block'));
var STEP_NAMES=['Areas','Home type','Budget','The basics','Wish list','Condition','Timing','Your situation','Anything else','Your details','Finish'];
var ids=['location','type','budget','basics','wishlist','condition','timeline','situation','notes','contact','finish'];
blocks.forEach(function(b,i){ b.dataset.step=ids[i]||('s'+i); var l=b.querySelector('.q-label'); if(l){ l.setAttribute('tabindex','-1'); } });
var cur=0, quizOn=false, method='quiz';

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
  if(blocks[cur]&&blocks[cur].dataset.step==='notes'&&i!==cur) nFinishIfRecording();
  cur=Math.max(0,Math.min(blocks.length-1,i));
  blocks.forEach(function(b,j){ b.classList.toggle('qz-active',j===cur); });
  var last=cur===blocks.length-1;
  count.textContent=last?'Last step':('Question '+(cur+1)+' of '+(blocks.length-1));
  fill.style.width=(((cur+1)/blocks.length)*100)+'%';
  bar.setAttribute('aria-valuenow',String(cur+1));
  bar.setAttribute('aria-label','Step '+(cur+1)+' of '+blocks.length+': '+STEP_NAMES[cur]);
  back.style.visibility='visible';
  nav.hidden=last;
  skip.hidden=!OPTIONAL[blocks[cur].dataset.step];
  next.textContent=(cur===blocks.length-2)?'Review my brief →':'Next →';
  if(last) renderGlance();
  var r=card.getBoundingClientRect();
  if(r.top<0||r.top>window.innerHeight*0.5) window.scrollTo({top:window.scrollY+r.top-12,behavior:opts.instant?'auto':'smooth'});
  if(!opts.noFocus){ var l=blocks[cur].querySelector('.q-label'); if(l) try{ l.focus({preventScroll:true}); }catch(e){} }
}
function startQuiz(at){
  quizOn=true;
  pick.hidden=true; vp.hidden=true; form.hidden=false;
  body.classList.add('qz'); card.classList.add('qz-card');
  show(at||0);
}
next.addEventListener('click',function(){ if(validateStep(cur)) show(cur+1); });
skip.addEventListener('click',function(){ show(cur+1); });
back.addEventListener('click',function(){
  if(cur>0) return show(cur-1);
  // back from the first question returns to the start choice (or the voice summary)
  form.hidden=true;
  if(method==='voice'){ vp.hidden=false; vShow('vp-done'); } else { pick.hidden=false; }
  quizOn=false;
});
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
  if(nRecording){ nFinish().then(function(){ form.requestSubmit?form.requestSubmit():$('submit-btn').click(); }); return true; }
  return false;
}
function showFor(node){
  if(!quizOn||!node) return;
  var b=node.closest('.q-block'); var i=blocks.indexOf(b); if(i>=0&&i!==cur) show(i,{noFocus:true});
}

$('pick-quiz').addEventListener('click',function(){ method='quiz'; startQuiz(0); });
$('pick-voice').addEventListener('click',function(){ method='voice'; pick.hidden=true; vp.hidden=false; vShow('vp-intro'); });

// ── VOICE ───────────────────────────────────
var SR=window.SpeechRecognition||window.webkitSpeechRecognition;
var canRecord=!!(navigator.mediaDevices&&navigator.mediaDevices.getUserMedia&&window.MediaRecorder);
var MAX_SECS=180;
var V={blob:null,mime:null,ext:null,url:null,consent:false,used:false,transcript:''};
var rec=null, recognition=null, stream=null, chunks=[], t0=0, timer=null, finalText='', recording=false, srOk=!!SR;

(function supportNote(){
  var n=$('v-support');
  if(!canRecord) n.textContent='Recording isn\u2019t available in this browser, but you can still type your brief.';
  else if(!SR) n.textContent='This browser can record but can\u2019t transcribe live. We\u2019ll record you, and you can type the main points too.';
})();
function vShow(id){
  ['vp-intro','vp-rec','vp-check','vp-done'].forEach(function(s){ $(s).hidden=(s!==id); });
  var t=$(id).querySelector('.vp-title'); if(t) try{ t.focus({preventScroll:true}); }catch(e){}
  var r=card.getBoundingClientRect(); if(r.top<0) window.scrollTo({top:window.scrollY+r.top-12,behavior:'smooth'});
}
$('vp-back').addEventListener('click',function(){
  if(recording) stopAll(true);
  var vis=['vp-intro','vp-rec','vp-check','vp-done'].filter(function(s){return !$(s).hidden;})[0];
  if(vis==='vp-done') return vShow('vp-check');
  if(vis==='vp-check') return vShow('vp-intro');
  vp.hidden=true; pick.hidden=false; method='quiz';
});
$('v-consent').addEventListener('change',function(){ $('err-vconsent').textContent=''; });

function pickMime(){
  var c=['audio/webm;codecs=opus','audio/webm','audio/mp4;codecs=mp4a.40.2','audio/mp4','audio/aac','audio/ogg;codecs=opus'];
  for(var i=0;i<c.length;i++){ try{ if(MediaRecorder.isTypeSupported&&MediaRecorder.isTypeSupported(c[i])) return c[i]; }catch(e){} }
  return '';
}
function extFor(m){ m=(m||'').split(';')[0]; return {'audio/webm':'webm','audio/mp4':'m4a','audio/aac':'aac','audio/ogg':'ogg','audio/mpeg':'mp3','audio/wav':'wav'}[m]||'webm'; }
function fmtT(s){ return Math.floor(s/60)+':'+('0'+Math.floor(s%60)).slice(-2); }
function renderLive(interim){
  var live=$('v-live'); live.textContent='';
  live.appendChild(document.createTextNode(finalText));
  if(interim){ var s=el('span','interim',' '+interim); live.appendChild(s); }
  if(!finalText&&!interim) live.appendChild(el('span','interim','Your words will appear here as you talk…'));
  live.scrollTop=live.scrollHeight;
}
function startRecognition(){
  if(!SR||!srOk) return;
  try{
    recognition=new SR(); recognition.lang='en-AU'; recognition.continuous=true; recognition.interimResults=true; recognition.maxAlternatives=1;
    recognition.onresult=function(e){
      var interim='';
      for(var i=e.resultIndex;i<e.results.length;i++){
        var tx=e.results[i][0].transcript;
        if(e.results[i].isFinal) finalText=(finalText+' '+tx).replace(/\s+/g,' ').trim(); else interim+=tx;
      }
      renderLive(interim);
    };
    recognition.onerror=function(e){
      if(e.error==='no-speech'||e.error==='aborted') return;
      srOk=false; showTyped('Live transcription stopped ('+e.error+'). We\u2019re still recording. You can type the main points below.');
    };
    recognition.onend=function(){ if(recording&&srOk){ try{ recognition.start(); }catch(x){} } };
    recognition.start();
  }catch(e){ srOk=false; showTyped(); }
}
function showTyped(msg){
  var ta=$('v-typed'); ta.hidden=false; if(msg) $('v-status').textContent=msg;
}
async function startAll(){
  finalText=''; chunks=[]; V.blob=null; srOk=!!SR;
  $('v-typed').value=''; $('v-typed').hidden=true;
  renderLive('');
  vShow('vp-rec');
  $('v-status').textContent='Starting the microphone…';
  try{
    stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true}});
  }catch(e){
    $('v-status').textContent='';
    vShow('vp-check'); $('err-vtext').textContent='We couldn\u2019t use your microphone, so nothing was recorded. You can type your brief here instead.';
    $('v-audio-wrap').hidden=true; return;
  }
  var mime=pickMime();
  try{ rec=mime?new MediaRecorder(stream,{mimeType:mime,audioBitsPerSecond:48000}):new MediaRecorder(stream); }catch(e){ rec=new MediaRecorder(stream); }
  rec.ondataavailable=function(e){ if(e.data&&e.data.size) chunks.push(e.data); };
  rec.onstop=function(){
    var type=(rec.mimeType||mime||'audio/webm');
    if(chunks.length){ V.blob=new Blob(chunks,{type:type.split(';')[0]}); V.mime=type.split(';')[0]; V.ext=extFor(type); }
    if(V.url) URL.revokeObjectURL(V.url);
    if(V.blob){ V.url=URL.createObjectURL(V.blob); $('v-audio').src=V.url; $('v-audio-wrap').hidden=false; } else $('v-audio-wrap').hidden=true;
  };
  rec.start(1000);
  recording=true; t0=Date.now();
  $('v-status').textContent=SR?'Listening\u2026 speak naturally. Tap \u201cI\u2019m done\u201d when you\u2019ve finished.':'Recording\u2026';
  if(!SR) showTyped('Recording\u2026 This browser can\u2019t transcribe live, so please type the main points below as well.');
  startRecognition();
  timer=setInterval(function(){
    var s=(Date.now()-t0)/1000; $('v-timer').textContent=fmtT(Math.min(s,MAX_SECS));
    if(s>=MAX_SECS-15) $('v-status').textContent='15 seconds left\u2026';
    if(s>=MAX_SECS){ finish(); }
  },250);
}
function stopAll(discard){
  recording=false; clearInterval(timer);
  try{ if(recognition) recognition.stop(); }catch(e){}
  try{ if(rec&&rec.state!=='inactive') rec.stop(); }catch(e){}
  if(stream) stream.getTracks().forEach(function(t){ t.stop(); });
  if(discard){ setTimeout(function(){ V.blob=null; chunks=[]; $('v-audio-wrap').hidden=true; },50); }
}
function finish(){
  stopAll(false);
  var typed=$('v-typed').value.trim();
  var text=[finalText,typed].filter(Boolean).join('. ');
  $('v-text').value=text; $('err-vtext').textContent='';
  vShow('vp-check');
  if(!text) $('err-vtext').textContent=SR?'We didn\u2019t catch any words. Type your brief below, or record again.':'Type the main points of your brief below.';
}
$('v-start').addEventListener('click',function(){
  if(!$('v-consent').checked){ $('err-vconsent').textContent='Please tick the box so we can record you, or choose to type instead.'; $('v-consent').focus(); return; }
  V.consent=true;
  if(!canRecord){ vShow('vp-check'); $('err-vtext').textContent='Recording isn\u2019t available in this browser. Type your brief here instead.'; return; }
  startAll();
});
$('v-stop').addEventListener('click',finish);
$('v-cancel').addEventListener('click',function(){ stopAll(true); vShow('vp-intro'); });
$('v-again').addEventListener('click',function(){ if(!$('v-consent').checked){ vShow('vp-intro'); return; } startAll(); });
$('v-type').addEventListener('click',function(){ V.blob=null; $('v-audio-wrap').hidden=true; $('v-text').value=''; $('err-vtext').textContent=''; vShow('vp-check'); $('v-text').focus(); });

// ── apply parsed values to the form ──────────
function setGroup(name,vals,single){
  var g=document.querySelector('[data-group="'+name+'"]'); if(!g) return;
  g.querySelectorAll('button[data-value]').forEach(function(b){ setPressed(b, vals.indexOf(b.dataset.value)>=0); });
}
function setFeature(label,state){
  var i=features.findIndex(function(f){return f.label===label;}); if(i<0) return;
  var cardEl=$('feat-grid').children[i]; var guard=0;
  while(featState[label]!==state&&guard++<3) cardEl.click();
}
function tag(step){
  var b=blocks[ids.indexOf(step)]; if(!b||b.querySelector('.vf-tag')) return;
  var t=el('div','vf-tag','\uD83C\uDF99\uFE0F Filled in from what you said. Check it\u2019s right.');
  var lab=b.querySelector('.q-label'); if(lab&&lab.nextSibling) b.insertBefore(t,lab.nextSibling); else b.appendChild(t);
}
var allNames=(function(){ var s={}; locationOptions.forEach(function(n){s[n]=1;}); REGION_GROUPS.forEach(function(g){ s[g.name]=1; g.suburbs.forEach(function(x){s[x]=1;}); }); return Object.keys(s); })();
function applyParsed(r){
  document.querySelectorAll('.vf-tag').forEach(function(n){ n.remove(); });
  var heard=[];
  if(r.locations.length){ locationSet.clear(); r.locations.forEach(addLocationValue); renderLocationTags(); tag('location'); heard.push(['📍','Areas',r.locations.join(', ')]); }
  if(r.propertyTypes.length){ setGroup('property_types',r.propertyTypes); tag('type'); heard.push(['🏠','Home',r.propertyTypes.join(', ')]); }
  if(r.budgetMax||r.budgetMin){ budgetSlider.setRange(r.budgetMin||BUDGET_SCALE[0], r.budgetMax); tag('budget'); heard.push(['💰','Budget',budgetSlider.label()]); }
  if(r.beds||r.baths||r.cars){ if(r.beds) setCounter('beds',r.beds); if(r.baths) setCounter('baths',r.baths); if(r.cars) setCounter('cars',r.cars); tag('basics');
    heard.push(['🛏️','Size',[r.beds?r.beds+'+ bed':null,r.baths?r.baths+'+ bath':null,r.cars?r.cars+'+ car':null].filter(Boolean).join(' · ')]); }
  var fk=Object.keys(r.features);
  if(fk.length){ fk.forEach(function(k){ setFeature(k,r.features[k]); }); tag('wishlist');
    heard.push(['⭐','Wish list',fk.map(function(k){return k+(r.features[k]===2?' (must)':'');}).join(', ')]); }
  if(r.condition.length){ setGroup('condition',r.condition); tag('condition'); heard.push(['🔨','Condition',r.condition.join(', ')]); }
  if(r.timeline){ setGroup('timeline',[r.timeline]); tag('timeline'); heard.push(['⏱️','Timing',r.timeline]); }
  var sit=[];
  if(r.finance){ setGroup('finance_status',[r.finance]); sit.push(r.finance); }
  if(r.buyerType){ setGroup('buyer_type',[r.buyerType]); sit.push(r.buyerType); }
  if(r.sell){ setGroup('has_property_to_sell',[r.sell]); sit.push(r.sell==='Yes'?'Property to sell':r.sell); }
  if(sit.length){ tag('situation'); heard.push(['📋','Situation',sit.join(', ')]); }
  if(r.notes && !$('free-text').value.trim()){ $('free-text').value=r.notes; tag('notes'); }
  return heard;
}
$('v-fill').addEventListener('click',function(){
  var text=$('v-text').value.trim();
  if(text.length<4){ $('err-vtext').textContent='Say or type a few words about what you\u2019re after first.'; $('v-text').focus(); return; }
  V.transcript=text.slice(0,10000); V.used=true;
  var r=parseBrief(text,{locations:allNames});
  var heard=applyParsed(r);
  var ul=$('v-heard'); ul.textContent='';
  heard.forEach(function(h){ var li=el('li'); li.appendChild(el('span','hi',h[0])); var d=el('div'); d.appendChild(el('strong',null,h[1])); d.appendChild(el('span',null,h[2])); li.appendChild(d); ul.appendChild(li); });
  var need=[]; if(!r.locations.length&&!locationSet.size) need.push('areas'); if(!r.budgetMax&&!r.budgetMin) need.push('budget'); if(!r.propertyTypes.length) need.push('home type');
  $('v-missing').textContent=(heard.length?'':'We couldn\u2019t pick out details automatically, but that\u2019s fine. ')+(need.length?'We\u2019ll ask you about your '+need.join(', ').replace(/, ([^,]*)$/,' and $1')+' next. ':'')+'You can change anything on the next screens.';
  $('vp-done').querySelector('.vp-title').textContent=heard.length>=3?'Nice! We\u2019ve filled in your brief':(heard.length?'We\u2019ve filled in what we could':'Let\u2019s finish your brief');
  vShow('vp-done');
});
$('v-review').addEventListener('click',function(){ startQuiz(0); });
$('v-skip').addEventListener('click',function(){ var i=ids.indexOf('contact'); startQuiz(locationSet.size?i:0); });

// ── NOTES VOICE NOTE (preview 5) ─────────────
// Optional voice note on the "Anything else?" step. Separate recorder state from the opening "Say your brief" recording.
var N={blob:null,mime:null,ext:null,url:null,consent:false,transcript:'',inserted:''};
var nRec=null, nSR=null, nStream=null, nChunks=[], nT0=0, nTimer=null, nFinal='', nRecording=false, nSrOk=!!SR, nStopping=null;
(function(){
  var n=$('nv-support');
  if(!canRecord){ n.textContent='Recording isn\u2019t available in this browser, but you can still type your notes above.'; $('nv-start').disabled=true; }
  else if(!SR) n.textContent='This browser can record but can\u2019t transcribe live. We\u2019ll keep your recording, and you can type your notes above.';
})();
function nShow(id){ ['nv-idle','nv-rec','nv-done'].forEach(function(s){ $(s).hidden=(s!==id); }); }
function nOpen(open){
  $('nv-panel').hidden=!open;
  $('nv-open').setAttribute('aria-expanded',open?'true':'false');
  if(open){
    // Already agreed to recording at the start? Pre-tick the same consent here.
    if(!N.consent && ($('v-consent').checked || V.consent)){ $('nv-consent').checked=true; }
    if(!$('nv-done').hidden || N.blob) nShow('nv-done');
  }
}
$('nv-open').addEventListener('click',function(){ nOpen($('nv-panel').hidden); });
$('nv-close').addEventListener('click',function(){ if(nRecording) nFinish(); nOpen(false); $('nv-open').focus(); });
$('nv-consent').addEventListener('change',function(){ $('err-nvconsent').textContent=''; });
function nLive(interim){
  var live=$('nv-live'); live.textContent='';
  live.appendChild(document.createTextNode(nFinal));
  if(interim) live.appendChild(el('span','interim',' '+interim));
  if(!nFinal&&!interim) live.appendChild(el('span','interim',SR&&nSrOk?'Your words will appear here as you talk\u2026':'Recording\u2026'));
  live.scrollTop=live.scrollHeight;
}
function nStartSR(){
  if(!SR||!nSrOk) return;
  try{
    nSR=new SR(); nSR.lang='en-AU'; nSR.continuous=true; nSR.interimResults=true; nSR.maxAlternatives=1;
    nSR.onresult=function(e){
      var interim='';
      for(var i=e.resultIndex;i<e.results.length;i++){
        var tx=e.results[i][0].transcript;
        if(e.results[i].isFinal) nFinal=(nFinal+' '+tx).replace(/\s+/g,' ').trim(); else interim+=tx;
      }
      nLive(interim);
    };
    nSR.onerror=function(e){
      if(e.error==='no-speech'||e.error==='aborted') return;
      nSrOk=false; $('nv-status').textContent='Live transcription stopped. We\u2019re still recording; you can type your notes above.';
    };
    nSR.onend=function(){ if(nRecording&&nSrOk){ try{ nSR.start(); }catch(x){} } };
    nSR.start();
  }catch(e){ nSrOk=false; }
}
async function nStart(){
  if(!$('nv-consent').checked){ $('err-nvconsent').textContent='Please tick the box so we can record you, or just type your notes above.'; $('nv-consent').focus(); return; }
  N.consent=true;
  if(!canRecord) return;
  nFinal=''; nChunks=[]; nSrOk=!!SR; nLive('');
  nShow('nv-rec'); $('nv-status').textContent='Starting the microphone\u2026';
  try{ nStream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true}}); }
  catch(e){ nShow(N.blob?'nv-done':'nv-idle'); $('nv-support').textContent='We couldn\u2019t use your microphone, so nothing was recorded. You can type your notes above instead.'; return; }
  var mime=pickMime();
  try{ nRec=mime?new MediaRecorder(nStream,{mimeType:mime,audioBitsPerSecond:48000}):new MediaRecorder(nStream); }catch(e){ nRec=new MediaRecorder(nStream); }
  var thisRec=nRec;
  nRec.ondataavailable=function(e){ if(e.data&&e.data.size) nChunks.push(e.data); };
  nStopping=new Promise(function(resolve){ thisRec.onstop=function(){
    var type=(thisRec.mimeType||mime||'audio/webm');
    if(nChunks.length){ N.blob=new Blob(nChunks,{type:type.split(';')[0]}); N.mime=type.split(';')[0]; N.ext=extFor(type); }
    if(N.url) URL.revokeObjectURL(N.url);
    if(N.blob){ N.url=URL.createObjectURL(N.blob); $('nv-audio').src=N.url; $('nv-audio-wrap').hidden=false; } else $('nv-audio-wrap').hidden=true;
    resolve();
  }; });
  nRec.start(1000);
  nRecording=true; nT0=Date.now(); $('nv-timer').textContent='0:00';
  $('nv-status').textContent=(SR&&nSrOk)?'Listening\u2026 speak naturally. Tap \u201cI\u2019m done\u201d when you\u2019ve finished.':'Recording\u2026';
  nStartSR();
  clearInterval(nTimer);
  nTimer=setInterval(function(){
    var s=(Date.now()-nT0)/1000; $('nv-timer').textContent=fmtT(Math.min(s,MAX_SECS));
    if(s>=MAX_SECS-15) $('nv-status').textContent='15 seconds left\u2026';
    if(s>=MAX_SECS) nFinish();
  },250);
}
function nStopTracks(){
  nRecording=false; clearInterval(nTimer);
  try{ if(nSR) nSR.stop(); }catch(e){}
  try{ if(nRec&&nRec.state!=='inactive') nRec.stop(); }catch(e){}
  if(nStream) nStream.getTracks().forEach(function(t){ t.stop(); });
}
// Put the transcript into the notes box (replacing an earlier voice-note transcript if it's still there).
function nInsertTranscript(text){
  if(!text) return;
  var ta=$('free-text'), v=ta.value;
  if(N.inserted && v.indexOf(N.inserted)>=0) v=v.replace(N.inserted,'').replace(/\n{3,}/g,'\n\n').trim();
  v=v.replace(/\s+$/,'');
  var add=(v?(v+(/[.!?]$/.test(v)?' ':'\n')):'')+text;
  ta.value=add.slice(0,2000);
  N.inserted=text;
}
async function nFinish(){
  if(!nRecording && !nStopping) return;
  nStopTracks();
  if(nStopping){ await Promise.race([nStopping,new Promise(function(r){setTimeout(r,3000);})]); }
  nStopping=null;
  // give speech recognition a moment to deliver its last final result
  await new Promise(function(r){ setTimeout(r,350); });
  if(!N.blob){ nShow('nv-idle'); $('nv-support').textContent='Nothing was recorded. Try again, or type your notes above.'; return; }
  N.transcript=nFinal.trim().slice(0,5000);
  if(N.transcript){ nInsertTranscript(N.transcript); $('nv-saved').textContent='\u2713 Voice note added. Your words are in the box above, so you can edit them.'; }
  else $('nv-saved').textContent='\u2713 Voice note saved. We didn\u2019t catch any words, so please type your notes in the box above.';
  $('nv-open').innerHTML='<span aria-hidden="true">\uD83C\uDF99\uFE0F</span> Voice note added \u00b7 listen or change';
  nShow('nv-done');
}
function nDiscard(){
  if(nRecording) nStopTracks();
  nStopping=null;
  N.blob=null; N.transcript='';
  if(N.url){ URL.revokeObjectURL(N.url); N.url=null; }
  $('nv-audio').removeAttribute('src');
  var ta=$('free-text');
  if(N.inserted && ta.value.indexOf(N.inserted)>=0) ta.value=ta.value.replace(N.inserted,'').replace(/\n{3,}/g,'\n\n').trim();
  N.inserted='';
  $('nv-open').innerHTML='<span aria-hidden="true">\uD83C\uDF99\uFE0F</span> Add a voice note';
  nShow('nv-idle');
}
$('nv-start').addEventListener('click',nStart);
$('nv-stop').addEventListener('click',nFinish);
$('nv-cancel').addEventListener('click',function(){ nStopTracks(); nStopping=null; nChunks=[]; nShow(N.blob?'nv-done':'nv-idle'); });
$('nv-again').addEventListener('click',function(){ nStart(); });
$('nv-delete').addEventListener('click',nDiscard);
// If the buyer moves on while still recording, finish and keep the note.
function nFinishIfRecording(){ return nRecording ? nFinish() : Promise.resolve(); }

async function uploadBlob(briefId,blob,mime,ext,prefix){
  if(!blob||blob.size>10*1024*1024||!supabaseClient) return null;
  var path=briefId+'/'+prefix+'-'+Date.now()+'.'+(ext||'webm');
  try{
    var res=await supabaseClient.storage.from('brief-recordings').upload(path,blob,{contentType:mime||'audio/webm',upsert:false,cacheControl:'3600'});
    if(res.error){ console.error('recording upload',res.error); return null; }
    return path;
  }catch(e){ console.error(e); return null; }
}

// Upload recording(s) through the anon client. Insert-only bucket; returns the path to store, or null.
// voice_recording_path holds ONE path (DB format check), so:
//   - opening voice brief only  -> <id>/voice-<ts>.<ext>
//   - notes voice note only     -> <id>/notes-<ts>.<ext>
//   - both                      -> both files are uploaded; the column stores the opening voice brief path.
//                                  The notes clip sits in the same folder as <id>/notes-<ts>.<ext>.
async function uploadRecording(briefId){
  await nFinishIfRecording();
  var startPath=null, notesPath=null;
  if(method==='voice'&&V.used&&V.consent&&V.blob) startPath=await uploadBlob(briefId,V.blob,V.mime,V.ext,'voice');
  if(N.blob&&N.consent) notesPath=await uploadBlob(briefId,N.blob,N.mime,N.ext,'notes');
  N.uploadedPath=notesPath;
  return startPath||notesPath;
}
function voiceFields(){
  var isVoice=method==='voice'&&V.used;
  var out={brief_method:isVoice?'voice':'quiz'};
  var startT=isVoice?(V.transcript||'').trim():'';
  var notesT=(N.blob&&N.consent)?(N.transcript||'').trim():'';
  var hasNote=!!(N.blob&&N.consent);
  if(startT&&hasNote) out.voice_transcript=('Voice brief:\n'+startT+'\n\nNotes voice note:\n'+(notesT||'(no words transcribed)')).slice(0,10000);
  else if(startT) out.voice_transcript=startT;
  else if(hasNote) out.voice_transcript=('Notes voice note:\n'+(notesT||'(no words transcribed)')).slice(0,10000);
  return out;
}
function done(){ if(N.url){ URL.revokeObjectURL(N.url); } pick.hidden=true; vp.hidden=true; nav.hidden=true; top.hidden=true; if(V.url){ URL.revokeObjectURL(V.url); } }

form.hidden=true;
window.HBQuiz={interceptSubmit:interceptSubmit, showFor:showFor, uploadRecording:uploadRecording, voiceFields:voiceFields, done:done, start:startQuiz, _V:V, _applyParsed:applyParsed, _N:N, _method:function(m){ if(m){method=m;} return method; }};
})();
