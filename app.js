const $=s=>document.querySelector(s), app=$("#app");
const KEY="patagonia-v1";
let S={done:{},missed:{},interest:{hike:1,bike:1,town:1},last:null,step:{},rate:0.85};
try{Object.assign(S,JSON.parse(localStorage.getItem(KEY)||"{}"))}catch(e){}
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}};
const el=(tag,attrs={},...kids)=>{const n=document.createElement(tag);for(const[k,v]of Object.entries(attrs)){if(k.startsWith("on"))n[k]=v;else if(v!=null&&v!==false)n.setAttribute(k,v)}n.append(...kids.flat(Infinity).filter(x=>x!=null&&x!==false));return n};
const shuffle=a=>a.map(x=>[Math.random(),x]).sort((p,q)=>p[0]-q[0]).map(x=>x[1]);

/* ---- voice ---- */
let voices=[];const loadVoices=()=>{voices=window.speechSynthesis?speechSynthesis.getVoices():[]};
if(window.speechSynthesis){loadVoices();speechSynthesis.onvoiceschanged=loadVoices}
function voice(){const es=voices.filter(v=>/^es/i.test(v.lang));for(const p of["es[-_]AR","es[-_]CL","es[-_]US","es[-_]MX"]){const v=es.find(v=>new RegExp(p,"i").test(v.lang));if(v)return v}return es[0]}
function say(text,slow){if(!window.speechSynthesis)return;speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(text);const v=voice();if(v){u.voice=v;u.lang=v.lang}else u.lang="es-US";u.rate=slow?0.6:S.rate;speechSynthesis.speak(u)}
const audioButtons=t=>el("div",{class:"row"},el("button",{class:"btn soft",onclick:()=>say(t)},"🔊 Play"),el("button",{class:"btn soft",onclick:()=>say(t,true)},"🐢 Slow"));

/* ---- listening ---- */
const Rec=window.SpeechRecognition||window.webkitSpeechRecognition;
const NUM=["cero","uno","dos","tres","cuatro","cinco","seis","siete","ocho","nueve","diez"];
const norm=s=>s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/\b(10|\d)\b/g,d=>NUM[+d]).replace(/[^a-z0-9 ]+/g," ").replace(/\s+/g," ").trim();
function close(a,b){if(a===b)return true;if(a.length<4||Math.abs(a.length-b.length)>1)return false;let i=0,j=0,e=0;while(i<a.length&&j<b.length){if(a[i]===b[j]){i++;j++}else{if(++e>1)return false;if(a.length>b.length)i++;else if(b.length>a.length)j++;else{i++;j++}}}return true}
function score(heard,target){const h=norm(heard).split(" "),t=norm(target).split(" ");return t.filter(w=>h.some(x=>close(x,w))).length/t.length}
const hasKey=(heard,keys)=>{const h=" "+norm(heard)+" ";return keys.some(k=>h.includes(" "+norm(k)+" "))};
let active=null;
function stopMic(){if(active){active.onresult=active.onerror=active.onend=null;try{active.abort()}catch(e){}active=null}}
/* mic(onAlternatives) returns a button and a status line */
function mic(onHeard){
  const status=el("p",{class:"status","aria-live":"polite"});
  const b=el("button",{class:"btn mic"},"🎤 Speak");
  if(!Rec){b.disabled=true;status.textContent="This browser can't listen. Open the app with Chrome.";return[b,status]}
  b.onclick=()=>{
    if(active){stopMic();b.textContent="🎤 Speak";status.textContent="";return}
    window.speechSynthesis&&speechSynthesis.cancel();
    const r=new Rec();active=r;r.lang="es-AR";r.maxAlternatives=5;r.interimResults=false;
    b.textContent="● Listening… tap to stop";status.textContent="";let got=false;
    r.onresult=e=>{got=true;const alts=[...e.results[0]].map(a=>a.transcript);status.textContent="I heard: “"+alts[0]+"”";onHeard(alts,status)};
    r.onerror=e=>{got=true;status.textContent={"not-allowed":"The microphone is blocked. Allow it in the app's site settings.","no-speech":"I didn't hear anything. Try again.","network":"Listening needs an internet connection.","audio-capture":"No microphone found."}[e.error]||"Listening failed. Try again."};
    r.onend=()=>{if(active===r)active=null;b.textContent="🎤 Speak";if(!got)status.textContent="I didn't catch that. Try again."};
    try{r.start()}catch(e){status.textContent="Couldn't start the microphone."}
  };
  return[b,status];
}

/* ---- screens ---- */
document.head.append(el("style",{},".w{border:0;background:none;padding:0;font:inherit;color:inherit;text-decoration:underline dotted;text-underline-offset:4px}.tip{text-align:center;color:var(--mut);min-height:1.4em;margin:2px 0}"));
const go=h=>{if(location.hash==="#"+h)route();else location.hash=h};
function screen(title,...kids){stopMic();window.speechSynthesis&&speechSynthesis.cancel();app.replaceChildren(el("header",{},location.hash&&location.hash!=="#home"?el("button",{class:"back","aria-label":"Home",onclick:()=>go("home")},"‹"):null,el("h1",{},title)),...kids.flat(Infinity).filter(Boolean));window.scrollTo(0,0)}
const card=(title,sub,fn)=>el("button",{class:"card tap",onclick:fn},el("strong",{},title),el("span",{},sub));
const topCats=()=>Object.keys(CATS).sort((a,b)=>S.interest[b]-S.interest[a]);
const sceneOrder=()=>Object.keys(SCENES).sort((a,b)=>(S.interest[SCENES[b].cats[0]]-(S.done["s:"+b]?3:0))-(S.interest[SCENES[a].cats[0]]-(S.done["s:"+a]?3:0)));

function home(){
  const next=ALL.find(x=>!S.done[x.id])||ALL[0];
  screen("MonoLingo",
    el("button",{class:"card hero",onclick:()=>go("lesson/"+next.id)},el("small",{},S.step[next.id]?"Continue":"Suggested next"),el("strong",{},next.t.emoji+" "+next.part.title),el("span",{},"One short lesson. Do as many as you like.")),
    TOPICS.map(t=>[el("h2",{},t.emoji+" "+t.title),ALL.filter(x=>x.t===t).map(x=>card(x.part.title,S.done[x.id]?"Done ✓ · tap to repeat":S.step[x.id]?"In progress":x.part.p.length+" new phrases",()=>go("lesson/"+x.id)))]),
    el("h2",{},"More"),
    card("🏔️ Explore Patagonia","Hikes, bike rides, towns and food",()=>go("explore")),
    card("💬 Role-play","Conversations that follow your interests",()=>go("roles")),
    card("⚙️ Voice & microphone test","Check your phone is ready",()=>go("setup")));
}
function setup(){
  const info=el("p",{}, voice()?"Spanish voice found: "+voice().name+" ("+voice().lang+")":"No Spanish voice found yet. In Android Settings, search “Text-to-speech” and install Spanish for Google's engine.");
  screen("Test your phone",info,audioButtons("Hola, bienvenido a la Patagonia"),
    el("h2",{},"Microphone"),el("p",{},"Tap Speak and say “Hola, buenos días”."),
    mic((a,st)=>{if(a.some(x=>score(x,"hola buenos días")>=0.6))st.textContent+=" ✓ It works!"}),
    el("p",{class:"muted"},"Listening uses your browser's speech service and needs internet."),
    el("h2",{},"Progress"),el("button",{class:"btn soft",onclick:()=>{if(confirm("Erase all progress?")){try{localStorage.removeItem(KEY)}catch(e){}location.hash="home";location.reload()}}},"Reset progress"));
}

/* ---- words ---- */
const tokens=s=>s.toLowerCase().match(/[a-záéíóúñü]+/g)||[];
function newWords(text,known){return[...new Set(tokens(text))].filter(w=>!known.has(w)&&GLOSS[w])}
/* a Spanish line where any word can be tapped for its meaning */
function tappable(text,cls){
  const tip=el("p",{class:"tip","aria-live":"polite"},"");
  const line=el("p",{class:cls,lang:"es"},text.split(/([A-Za-zÁÉÍÓÚÑÜáéíóúñü]+)/).map(part=>{const g=GLOSS[part.toLowerCase()];return g?el("button",{class:"w",onclick:()=>{tip.textContent=part+" = "+g;say(part)}},part):part}));
  return el("div",{},line,tip);
}

/* ---- lessons ---- */
const partId=(t,n)=>t.id+"-"+(n+1);
const ALL=TOPICS.flatMap(t=>PARTS[t.id].map((part,n)=>({t,part,n,id:partId(t,n)})));
function buildSteps({t,part,n}){
  const phrases=part.p.map(i=>t.phrases[i]);
  const known=new Set();
  ALL.filter(x=>S.done[x.id]||(x.t===t&&x.n<=n)).forEach(x=>x.part.p.forEach(i=>tokens(x.t.phrases[i][0]).forEach(w=>known.add(w))));
  const steps=shuffle(Object.entries(S.missed).filter(([es])=>!phrases.some(p=>p[0]===es))).slice(0,3).map(p=>({k:"learn",p,review:true}));
  /* learn two, then practise those two straight away */
  for(let i=0;i<phrases.length;i+=2){const pair=phrases.slice(i,i+2);pair.forEach(p=>steps.push({k:"learn",p}));shuffle(pair).forEach(p=>steps.push({k:"listen",p}))}
  shuffle(phrases).forEach(p=>steps.push({k:"recall",p}));
  const teach=text=>{const w=newWords(text,known);if(w.length){steps.push({k:"words",w});w.forEach(x=>known.add(x))}};
  part.r.forEach(i=>{teach(t.read[i][0]);steps.push({k:"read",r:t.read[i]})});
  part.s.forEach(i=>{const q=t.speak[i];teach(q[0]+" "+q[3]);steps.push({k:"speak",q})});
  if(n===PARTS[t.id].length-1)steps.push({k:"role"});
  return steps;
}
let lesson=null;
function startLesson(id){
  const x=ALL.find(l=>l.id===id);if(!x)return home();
  if(!lesson||lesson.id!==id){const steps=buildSteps(x);lesson={...x,steps,i:Math.min(S.step[id]||0,steps.length-1)}}
  renderStep();
}
function advance(){lesson.i++;const id=lesson.id;if(lesson.i>=lesson.steps.length){S.done[id]=true;delete S.step[id];save();lesson=null;return finished()}S.step[id]=lesson.i;save();renderStep()}
function finished(){const next=ALL.find(x=>!S.done[x.id]);screen("Lesson done",el("p",{class:"big"},"¡Muy bien!"),next?el("button",{class:"btn",onclick:()=>go("lesson/"+next.id)},"Next: "+next.part.title):null,el("button",{class:"btn soft",onclick:()=>go("home")},"Home"))}
function miss(p){S.missed[p[0]]=p[1];save()}
function hit(p){delete S.missed[p[0]];save()}
function options(correct,wrong,onPick){
  let answered=false;
  return el("div",{},shuffle([correct,...wrong]).map(o=>el("button",{class:"btn opt",onclick:e=>{if(answered)return;const ok=o===correct;e.currentTarget.classList.add(ok?"good":"bad");if(ok){answered=true}onPick(ok)}},o)));
}
function renderStep(){
  const {t,part,n,steps,i}=lesson,s=steps[i],title=part.title;
  const bar=el("progress",{max:steps.length,value:i});
  const next=el("button",{class:"btn",onclick:advance},"Next");
  const skip=el("button",{class:"link",onclick:advance},"Skip");
  if(s.k==="learn"){
    const [es,en]=s.p;
    screen(title,bar,el("p",{class:"tag"},s.review?"Review":"New phrase"),i===0&&n===0?el("p",{class:"note"},t.note):null,
      tappable(es,"big"),el("p",{class:"en"},en),audioButtons(es),el("p",{class:"muted"},"Listen, then say it. Tap a word to see its meaning."),
      mic((alts,st)=>{if(alts.some(a=>score(a,es)>=0.6)){st.textContent+=" ✓ Understood!";hit(s.p)}else{st.textContent+=" — try once more, or tap Next.";miss(s.p)}}),next);
    say(es);
  }else if(s.k==="listen"){
    const [es,en]=s.p;const reveal=el("p",{class:"en",lang:"es"});next.hidden=true;
    const pool=part.p.map(j=>t.phrases[j][1]).filter(x=>x!==en);
    screen(title,bar,el("p",{class:"tag"},"Listening: what does it mean?"),audioButtons(es),options(en,shuffle(pool).slice(0,2),ok=>{if(ok){reveal.textContent=es;next.hidden=false}else miss(s.p)}),reveal,next);
    say(es);
  }else if(s.k==="recall"){
    const [es,en]=s.p;const answer=el("div");next.hidden=true;
    const show=()=>{if(answer.childNodes.length)return;answer.replaceChildren(el("p",{class:"big",lang:"es"},es),audioButtons(es));next.hidden=false};
    screen(title,bar,el("p",{class:"tag"},"Your turn: say it in Spanish"),el("p",{class:"big"},en),
      mic((alts,st)=>{if(alts.some(a=>score(a,es)>=0.6)){st.textContent+=" ✓ Yes!";hit(s.p);show()}else{st.textContent+=" — try again, or show the answer.";miss(s.p)}}),
      el("button",{class:"link",onclick:()=>{miss(s.p);show()}},"Show me"),answer,next);
  }else if(s.k==="words"){
    screen(title,bar,el("p",{class:"tag"},"New words first"),el("p",{class:"muted"},"Tap each one to hear it."),
      s.w.map(w=>el("button",{class:"word",onclick:()=>say(w)},el("strong",{lang:"es"},"🔊 "+w),el("span",{},GLOSS[w]))),next);
  }else if(s.k==="read"){
    const [es,en,wrong]=s.r;next.hidden=true;const after=el("div");
    screen(title,bar,el("p",{class:"tag"},"Reading: what does it say?"),el("p",{class:"sign",lang:"es"},es),options(en,wrong,ok=>{if(ok){next.hidden=false;after.replaceChildren(audioButtons(es))}}),after,next);
  }else if(s.k==="speak"){
    const [q,en,keys,sample]=s.q;
    screen(title,bar,el("p",{class:"tag"},"Speaking: answer aloud"),tappable(q,"big"),el("p",{class:"en"},en),audioButtons(q),
      el("p",{class:"note"},"You could say: "+sample),audioButtons(sample),
      mic((alts,st)=>{st.textContent+=alts.some(a=>hasKey(a,keys))?" ✓ Good answer!":" — I'm not sure that answers it. Try again."}),next,skip);
    say(q);
  }else{
    screen(title,bar,el("p",{class:"tag"},"Optional: role-play"),el("p",{class:"big"},SCENES[t.scene].title),
      el("p",{class:"muted"},"This has new words. English is shown, and you can tap any word."),
      el("button",{class:"btn",onclick:()=>role(t.scene,"a",[],advance)},"Start"),el("button",{class:"btn soft",onclick:advance},"Finish without it"));
  }
}

/* ---- explore ---- */
function explore(){
  screen("Explore Patagonia",el("p",{class:"muted"},"Facts checked "+CHECKED+". Rules, prices and weather change, so confirm before you go."),
    topCats().map(c=>[el("h2",{},CATS[c]),PLACES.filter(p=>p.cat===c).map(p=>card(p.name,p.where+" · "+p.facts[2][1],()=>go("place/"+p.id)))]).flat());
}
const bump=(c,n)=>{S.interest[c]=(S.interest[c]||0)+n;save()};
function place(id){
  const p=PLACES.find(x=>x.id===id);if(!p)return explore();
  bump(p.cat,1);S.last=p.id;save();
  let opened=false;
  screen(p.name,el("p",{class:"muted"},p.where),el("p",{},p.text),
    el("dl",{},p.facts.map(([k,v])=>[el("dt",{},k),el("dd",{},v)]).flat()),
    el("h2",{},"Dig deeper"),p.deep.map(([h,b])=>el("details",{ontoggle:()=>{if(!opened){opened=true;bump(p.cat,1)}}},el("summary",{},h),el("p",{},b))),
    el("h2",{},"Useful words"),p.words.map(([es,en])=>el("button",{class:"word",onclick:()=>say(es)},el("strong",{lang:"es"},"🔊 "+es),el("span",{},en))),
    el("button",{class:"btn",onclick:()=>role(p.scene,"a",[])},"💬 Talk about it: "+SCENES[p.scene].title),
    p.src.length?el("p",{class:"muted"},"Sources: ",p.src.map(([n,u],i)=>[i?" · ":"",el("a",{href:u,target:"_blank",rel:"noopener"},n)]).flat()):null);
}

/* ---- role-play ---- */
function roles(){
  const order=sceneOrder(),last=PLACES.find(p=>p.id===S.last);
  screen("Role-play",el("p",{class:"muted"},last?"You were reading about "+last.name+". Ordered by what you explore most.":"Explore places and this list will follow your interests."),
    order.map((id,i)=>card((i===0?"⭐ ":"")+SCENES[id].title,SCENES[id].place+(S.done["s:"+id]?" · Done ✓":""),()=>role(id,"a",[]))),
    el("h2",{},"Open conversation"),el("p",{},"Copy a tailored prompt, paste it into the Claude app, and chat by voice. This uses your Claude plan."),
    copyButton());
}
function prompt(){
  const p=PLACES.find(x=>x.id===S.last)||PLACES.find(x=>x.cat===topCats()[0]);
  const known=ALL.filter(x=>S.done[x.id]).map(x=>x.part.title).join(", ")||"a few basic phrases";
  return `Let's role-play in Spanish. I'm a beginner; I know: ${known}. My aim is speaking and understanding, for a trip to Patagonia.
Play a friendly local in ${p.where}. Base it on ${p.name}: ${p.text} ${p.deep.map(d=>d[1]).join(" ")}
My strongest interest is ${CATS[topCats()[0]].toLowerCase()}. Speak simple South American Spanish, one or two short sentences per turn, and ask me one question at a time. Add something intriguing about the place to make me curious. If I get stuck, help briefly in English. Don't invent facts about real places; say if you're unsure.`;
}
function copyButton(){
  const status=el("p",{class:"status"}),box=el("div");
  return[el("button",{class:"btn",onclick:async()=>{try{await navigator.clipboard.writeText(prompt());status.textContent="Copied. Now open Claude and paste it."}catch(e){const t=el("textarea",{rows:8,readonly:true});t.value=prompt();box.replaceChildren(t);t.select();status.textContent="Press and hold to copy."}}},"📋 Copy prompt for Claude"),status,box];
}
function role(id,node,log,onDone){
  const sc=SCENES[id],[line,en,choices]=sc.nodes[node];
  const pick=c=>{if(c[0].startsWith("Me gusta caminar"))bump("hike",1);if(c[0].startsWith("Me gusta la bici"))bump("bike",1);if(c[0].startsWith("Me gusta la comida"))bump("town",1);role(id,c[2],[...log,["them",line],["me",c[0]]],onDone)};
  if(!choices.length){S.done["s:"+id]=true;save()}
  screen(sc.title,
    el("div",{class:"chat"},log.map(([who,t])=>el("p",{class:who,lang:"es"},t)),tappable(line,"them"),el("p",{class:"muted"},en)),
    audioButtons(line),el("p",{class:"muted"},"Tap any word to see its meaning."),
    choices.length?[el("p",{class:"muted"},choices.length>1?"Say one of these:":"Say this:"),
      choices.map(c=>el("div",{class:"choice"},el("button",{class:"btn opt",onclick:()=>pick(c)},el("strong",{lang:"es"},c[0]),el("span",{},c[1])),el("button",{class:"btn soft mini","aria-label":"Hear "+c[0],onclick:()=>say(c[0])},"🔊"))),
      mic((alts,st)=>{let best=null,bs=0;for(const c of choices)for(const a of alts){const s=score(a,c[0]);if(s>bs){bs=s;best=c}}if(bs>=0.5){st.textContent+=" ✓";active=null;setTimeout(()=>{if(st.isConnected)pick(best)},900)}else st.textContent+=" — try again, or tap a reply."})]
    :[el("p",{class:"big"},"Fin ✓"),onDone?el("button",{class:"btn",onclick:onDone},"Finish lesson"):el("button",{class:"btn",onclick:()=>go("roles")},"More role-plays"),onDone?null:copyButton()]);
  say(line);
  window.scrollTo(0,document.body.scrollHeight*(log.length?0.15:0));
}

function route(){const[a,b]=location.hash.slice(1).split("/");({lesson:()=>startLesson(b),explore,place:()=>place(b),roles,setup}[a]||home)()}
/* Role-play screens reuse the current route, so tapping the same link must redraw */
window.addEventListener("hashchange",route);route();
if("serviceWorker" in navigator)navigator.serviceWorker.register("sw.js").catch(()=>{});
