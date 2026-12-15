/* Homebrief.au: turn a spoken brief into form values. Pure function, no network. */
(function(root){
'use strict';
var NUM={zero:0,one:1,a:1,an:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10,eleven:11,twelve:12,fifteen:15,twenty:20,thirty:30,forty:40,fifty:50,sixty:60,seventy:70,eighty:80,ninety:90,hundred:100};
var NUMW='zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety';
function norm(s){
  return (' '+String(s||'')+' ').toLowerCase()
    .replace(/[\u2018\u2019']/g,'')
    .replace(/\u2013|\u2014/g,' to ')
    .replace(/\bsaint\b/g,'st').replace(/\bst\.\s/g,'st ')
    .replace(/\bmc mahons\b/g,'mcmahons')
    .replace(/(\d),(?=\d{3}\b)/g,'$1')
    .replace(/\s+/g,' ');
}
function wordsToDigits(t){
  // compound tens: "twenty five" -> 25
  t=t.replace(new RegExp('\\b(twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety)[ -](one|two|three|four|five|six|seven|eight|nine)\\b','g'),function(_,a,b){return ' '+(NUM[a]+NUM[b])+' ';});
  t=t.replace(/\ba couple of\b/g,' 2 ').replace(/\ba couple\b/g,' 2 ').replace(/\bdouble garage\b/g,' 2 car garage ').replace(/\bsingle garage\b/g,' 1 car garage ');
  t=t.replace(/\b(\d+(?:\.\d+)?|one|two|three|four|five|six|seven|eight|nine|ten)\s+and\s+a\s+half\b/g,function(_,n){return ' '+((isNaN(+n)?NUM[n]:+n)+0.5)+' ';});
  t=t.replace(/\ba half\b/g,' 0.5 ');
  t=t.replace(/\b(\d+)\s+point\s+(\d+)\b/g,'$1.$2');
  t=t.replace(new RegExp('\\b('+NUMW+')\\b','g'),function(w){return String(NUM[w]);});
  t=t.replace(/\b(\d+(?:\.\d+)?)\s+point\s+(\d+)\b/g,'$1.$2');
  t=t.replace(/\b(\d+)\s+hundred(?:\s+and)?\s+(\d+)\b/g,function(_,a,b){return String(+a*100+ +b);});
  t=t.replace(/\b(\d+)\s+hundred\b/g,function(_,a){return String(+a*100);});
  return t.replace(/\s+/g,' ');
}
var UNIT='(million|millions|mill|mil|mils|m|k|thousand|grand)';
function unitMult(u,n){
  if(!u){ if(n>=100000) return 1; if(n>=100) return 1000; return 1000000; }
  if(/^m/.test(u)) return 1000000;
  return 1000;
}
function money(n,u){ var v=Math.round(parseFloat(n)*unitMult(u,parseFloat(n))); return (v>=100000&&v<=100000000)?v:null; }
function parseBudget(t){
  var m, out={min:null,max:null,matched:null};
  var num='\\$?\\s?(\\d+(?:\\.\\d+)?)\\s?';
  // range: between 2 and 3 million / 2.5 to 3.5m / $1.8m - $2.2m
  var reRange=new RegExp('(?:between|from)?\\s*'+num+UNIT+'?\\s*(?:and|to|-)\\s*'+num+UNIT+'?\\b');
  m=t.match(reRange);
  if(m && ((m[2]||m[4]) && (m[4]||/budget|\$|spend|price/.test(t)) || (parseFloat(m[1])>=100000&&parseFloat(m[3])>=100000))){
    var u1=m[2]||m[4];
    var a=money(m[1],u1), b=money(m[3],m[4]||m[2]);
    if(a&&b&&b>a){ out.min=a; out.max=b; out.matched=m[0]; return out; }
  }
  var reMax=new RegExp('(?:under|up to|upto|below|max(?:imum)?(?: of)?|no more than|less than|at most|not over|cap(?:ped)? at|tops?)\\s*(?:about|around|of)?\\s*'+num+UNIT+'?\\b');
  var reMin=new RegExp('(?:over|above|more than|at least|minimum(?: of)?|starting (?:at|from)|from)\\s*(?:about|around)?\\s*'+num+UNIT+'?\\b');
  var mx=t.match(reMax), mn=t.match(reMin);
  if(mx){ var vmax=money(mx[1],mx[2]); if(vmax&&(mx[2]||/\$/.test(mx[0])||/budget|spend|price|million|mil/.test(t))) out.max=vmax; }
  if(mn){ var vmin=money(mn[1],mn[2]); if(vmin&&(mn[2]||/\$/.test(mn[0]))) out.min=vmin; }
  if(out.max||out.min){
    if(out.max&&!out.min) out.min=Math.round(out.max*0.8/100000)*100000;
    if(out.min&&!out.max) out.max=null;
    out.matched=(mx&&mx[0])||(mn&&mn[0]);
    return out;
  }
  // single amount: "around 3 million", "budget is $2.5m", "3 mil"
  var reOne=new RegExp('\\$\\s?(\\d+(?:\\.\\d+)?)\\s?'+UNIT+'?\\b|\\b(\\d+(?:\\.\\d+)?)\\s?'+UNIT+'\\b','g');
  var best=null;
  while((m=reOne.exec(t))){
    var v=m[1]!=null?money(m[1],m[2]):money(m[3],m[4]);
    var after=t.slice(reOne.lastIndex,reOne.lastIndex+12);
    if(v && !/^\s*(bed|bath|car|metre|meter|sq|m2|minute|min\b|km)/.test(after) && !(m[4]==='m'&&/^\s*(2|squared)/.test(after))){ best=v; out.matched=m[0]; }
  }
  if(best){ out.max=best; out.min=Math.round(best*0.8/100000)*100000; }
  return out;
}
function countNear(t,re){
  var m=t.match(re); if(!m) return null; var n=parseFloat(m[1]); return (n>0&&n<=10)?Math.floor(n):null;
}
var FEATURES=[
  ['Views',/\b(views?|outlook|water ?view|harbour ?view|ocean ?view)\b/],
  ['Pool',/\b(pool|swimming)\b/],
  ['Yard',/\b(yard|backyard|garden|lawn|grass|outdoor space|courtyard)\b/],
  ['Home office',/\b(home office|office|study|work from home|wfh)\b/],
  ['Boating facilities',/\b(boat|boating|mooring|jetty|pontoon|boatshed|slipway)\b/],
  ['Studio / self-contained',/\b(granny flat|studio|self[ -]?contained|in-?law)\b/],
  ['North-facing',/\b(north[ -]?facing|northerly|north aspect|northern aspect|lots of sun|sunny|good light)\b/],
  ['Walk to shops',/\b(walk(?:ing)? (?:distance )?to (?:the )?(?:shops|cafes|village|restaurants)|near (?:the )?shops|close to (?:the )?shops|cafes|village)\b/],
  ['Close to transport',/\b(train|station|transport|ferry|ferries|bus|buses|metro|wharf)\b/],
  ['School catchment',/\b(schools?|catchment|zoned)\b/],
  ['Private & quiet',/\b(quiet|private|privacy|cul[ -]de[ -]sac|no main road|not on a main road|dead end|leafy)\b/],
  ['Large land',/\b(big block|large block|big land|large land|land size|big backyard|lots of land|subdivi\w*)\b/]
];
var MUST=/\b(must|need|needs|needed|has to|have to|got to|gotta|essential|non[ -]?negotiable|require|required|requires|definitely|has got to|important|deal ?breaker)\b/;
var NICE=/\b(nice|ideally|ideal|would like|wed like|id like|bonus|prefer|preferably|love|keen|if possible|maybe|happy)\b/;
var NEG=/\b(no|not|dont|do not|without|avoid|wont|never)\b/;
var TYPE_RULES=[
  ['House',/\b(house|houses|freestanding|free standing|family home|terrace)\b/],
  ['Apartment',/\b(apartment|apartments|unit|units|flat|penthouse)\b/],
  ['Townhouse',/\b(townhouse|town house|townhome)\b/],
  ['Semi-detached',/\b(semi|semis|semi[ -]?detached)\b/],
  ['Duplex',/\b(duplex)\b/],
  ['Villa',/\b(villa)\b/],
  ['Land only',/\b(vacant land|block of land|land only|just land|development site)\b/],
  ['Open to anything',/\b(open to anything|anything really|any type|not fussy)\b/]
];
function hasNeg(clause,idx){ var pre=clause.slice(Math.max(0,idx-22),idx); return NEG.test(pre); }
function parseBrief(text, opts){
  opts=opts||{};
  var raw=String(text||'').trim();
  var t=wordsToDigits(norm(raw));
  var r={locations:[],propertyTypes:[],budgetMin:null,budgetMax:null,beds:null,baths:null,cars:null,condition:[],finance:null,timeline:null,buyerType:null,sell:null,features:{},notes:'',found:[]};
  // suburbs / areas: longest names first so "Cremorne Point" wins over "Cremorne"
  var names=(opts.locations||[]).slice().filter(function(n){return ['sydney','waterfront','harbourfront'].indexOf(n.toLowerCase())<0;});
  names.sort(function(a,b){return b.length-a.length;});
  var scan=t.split(/[.;!?,]/).filter(function(cl){return !/\b(sell|selling|sold|currently live|we live|i live|renting in|rent in|grew up)\b/.test(cl);}).join(' , ');
  names.forEach(function(n){
    var key=norm(n).trim().replace(/-/g,'[ -]?');
    var re=new RegExp('(^|[^a-z])'+key+'(?=$|[^a-z])','g');
    if(re.test(scan)){ r.locations.push(n); scan=scan.replace(re,'$1 # '); }
  });
  // property types
  TYPE_RULES.forEach(function(rule){ var m=t.match(rule[1]); if(m && !hasNeg(t,m.index)) r.propertyTypes.push(rule[0]); });
  // counts
  r.beds=countNear(t,/\b(\d+(?:\.\d+)?)\s?(?:-\s?)?(?:\+|plus\s)?\s?(?:bed|beds|bedroom|bedrooms|bdr|br)\b/)||countNear(t,/\b(?:bedrooms?|beds?)\s(?:of\s|at least\s|minimum\s)?(\d+)\b/);
  r.baths=countNear(t,/\b(\d+(?:\.\d+)?)\s?(?:-\s?)?(?:\+|plus\s)?\s?(?:bath|baths|bathroom|bathrooms)\b/)||countNear(t,/\b(?:bathrooms?|baths?)\s(?:of\s|at least\s)?(\d+)\b/);
  r.cars=countNear(t,/\b(\d+)\s?(?:-\s?)?(?:car|cars|car space|car spaces|parking spaces?|parking spots?|garage spaces?)\b/)||countNear(t,/\bparking for (\d+)\b/);
  if(!r.cars && /\b(garage|off[ -]street parking|car space|carport|parking)\b/.test(t) && !/\bno (garage|parking)\b/.test(t)) r.cars=1;
  // budget
  var b=parseBudget(t.replace(/\b\d+\s?(?:bed|beds|bedroom|bedrooms|bath|baths|bathroom|bathrooms|car|cars)\b/g,' '));
  r.budgetMin=b.min; r.budgetMax=b.max;
  // condition
  var C=[['Move in ready',/\b(move[ -]?in ready|ready to move in|turn ?key|fully renovated|already renovated|renovated|no work|nothing to do|brand new|new build)\b/],
         ['Cosmetic work only',/\b(cosmetic|lick of paint|bit of paint|freshen(?: up)?|light reno\w*|minor work|small reno\w*)\b/],
         ['Fixer upper',/\b(renovators?|fixer[ -]?upper|needs work|needs some work|project|do up|do it up|renovate|happy to renovate|reno job|potential)\b/],
         ['Knock down',/\b(knock[ -]?down|knock it down|rebuild|tear down|knockdown)\b/]];
  C.forEach(function(c){ var m=t.match(c[1]); if(m && !hasNeg(t,m.index)) r.condition.push(c[0]); });
  if(r.condition.indexOf('Fixer upper')>=0 && /\b(fully|already) renovated\b/.test(t) && !/\brenovat(e|or|ors)\b/.test(t)) r.condition.splice(r.condition.indexOf('Fixer upper'),1);
  // finance
  if(/\bcash\b/.test(t)) r.finance='Cash buyer';
  else if(/\b(pre[ -]?approved|pre[ -]?approval|finance (?:is )?approved|got (?:our |my )?finance|finance sorted|finance in place|unconditional approval)\b/.test(t)) r.finance='Pre-approved';
  else if(/\b(arranging finance|getting finance|sorting (?:out )?finance|working on finance|talking to (?:the |a |our |my )?(?:bank|broker)|applying for (?:a )?(?:loan|finance)|seeing (?:a |our |my )?broker)\b/.test(t)) r.finance='Arranging finance';
  else if(/\b(no finance yet|havent (?:got|sorted) finance|not yet (?:pre[ -]?approved|approved)|no approval yet)\b/.test(t)) r.finance='Not yet';
  // timeline
  if(/\b(ready now|ready to buy|ready to go|asap|as soon as possible|straight away|right away|right now|immediately|this month)\b/.test(t)) r.timeline='Ready now';
  else if(/\b(just (?:looking|exploring|browsing)|no rush|not in a rush|browsing|seeing whats out there|next year)\b/.test(t)) r.timeline='Just exploring';
  else if(/\b(?:in|within|next|over the next)\s(?:the\s)?(?:next\s)?(?:[4-6]|few|six|half a year)\s?(?:to\s\d\s)?months?\b|\b(?:[3-4]\sto\s[5-6]|4|5|6)\smonths\b/.test(t)) r.timeline='3–6 months';
  else if(/\b(?:[1-3]|1\sto\s3|2\sto\s3|couple of|few)\s?months?\b|\bnext month\b|\bsoon\b/.test(t)) r.timeline='1–3 months';
  // buyer type
  if(/\b(first home|first[ -]time buyers?|first property|first place)\b/.test(t)) r.buyerType='First home';
  else if(/\b(downsiz\w*|empty nest\w*|smaller place|scaling down)\b/.test(t)) r.buyerType='Downsizing';
  else if(/\b(invest\w*|rental yield|to rent out)\b/.test(t)) r.buyerType='Investor';
  else if(/\b(upgrad\w*|upsiz\w*|growing family|need more space|more room|something bigger|bigger place)\b/.test(t)) r.buyerType='Upgrading';
  // property to sell
  if(/\b(already sold|under contract|weve sold|we have sold|ive sold|sold our|sold my|exchanged on)\b/.test(t)) r.sell='Already sold or under contract';
  else if(/\b(need to sell|have to sell|selling (?:our|my)|sell (?:our|my)|got (?:a|our) place to sell|have (?:a|our) place to sell|once we sell|subject to sale)\b/.test(t)) r.sell='Yes';
  else if(/\b(nothing to sell|dont have (?:anything|a place|a property) to sell|renting at the moment|currently renting|were renting|im renting|no property to sell)\b/.test(t)) r.sell='No';
  // wish list, clause by clause, with must / nice wording
  var clauses=t.split(/[.;!?,]|\bbut\b|\balso\b|(?=\bideally\b|\bpreferably\b|\bwould be nice\b|\bif possible\b)/);
  var notes=[];
  clauses.forEach(function(cl){
    var any=false;
    FEATURES.forEach(function(f){
      var m=cl.match(f[1]); if(!m) return;
      if(hasNeg(cl,m.index) && !/\b(no main road|not on a main road)\b/.test(m[0])) return;
      var lvl=MUST.test(cl)?2:(NICE.test(cl)?1:(opts.defaultLevel||1));
      if(!r.features[f[0]]||r.features[f[0]]<lvl) r.features[f[0]]=lvl;
      any=true;
    });
    if(MUST.test(cl)||/\b(close to|near|walking distance|catchment)\b/.test(cl)) notes.push(cl.trim());
  });
  // must-haves and specifics as free text, taken from the original wording
  var KEEP=/\b(must|need|needs|has to|have to|essential|non[ -]?negotiable|important|close to|near|walking distance|catchment|school|street|avoid|no main road|not on a main road)\b/i;
  var origClauses=raw.split(/[.;!?,]/).map(function(s){return s.trim();}).filter(Boolean);
  var keep=[];
  origClauses.forEach(function(s){
    if(!KEEP.test(s)) return;
    if(s.length<=140){ keep.push(s); return; }
    // long unpunctuated speech: take a short window from each keyword
    var w=s.split(/\s+/), re=new RegExp(KEEP.source,'i');
    var STOP=/^(ideally|preferably|but|were|we're|we|budget|budgets|budget's|also|im|i'm|and)$/i;
    for(var i=0;i<w.length;i++){ if(re.test(w[i]+' '+(w[i+1]||''))){ var seg=[w[i]]; for(var j=i+1;j<w.length&&j<i+12;j++){ if(STOP.test(w[j])&&!(w[j].toLowerCase()==='and'&&j<i+5)) break; seg.push(w[j]); } keep.push(seg.join(' ')); i=j-1; } }
  });
  keep=keep.map(function(s){return s.charAt(0).toUpperCase()+s.slice(1);});
  r.notes=keep.join('. ').slice(0,1200);
  if(r.notes && !/[.!?]$/.test(r.notes)) r.notes+='.';
  // summary of what we caught
  if(r.locations.length) r.found.push('areas');
  if(r.propertyTypes.length) r.found.push('type');
  if(r.budgetMax||r.budgetMin) r.found.push('budget');
  if(r.beds||r.baths||r.cars) r.found.push('basics');
  if(Object.keys(r.features).length) r.found.push('wishlist');
  if(r.condition.length) r.found.push('condition');
  if(r.timeline) r.found.push('timeline');
  if(r.finance||r.buyerType||r.sell) r.found.push('situation');
  return r;
}
root.parseBrief=parseBrief;
if(typeof module!=='undefined') module.exports={parseBrief:parseBrief};
})(typeof window!=='undefined'?window:globalThis);
