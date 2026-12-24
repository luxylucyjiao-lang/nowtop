// 브라우저에서 도는 부분: 기간·방문/조회·하루 고르기. 화면에 넣는 글자는 모두 textContent로만 넣는다.
export const CLIENT = String.raw`
const DATA=JSON.parse(document.getElementById("data").textContent),$=i=>document.getElementById(i),TODAY=DATA.today,FIRST=DATA.first;
const el=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e};
const shift=(d,k)=>new Date(Date.parse(d+"T00:00Z")+k*864e5).toISOString().slice(0,10);
const span=(end,k)=>Array.from({length:k},(_,i)=>shift(end,i-k+1));
const num=x=>x.toLocaleString("ko-KR"),md=d=>Number(d.slice(5,7))+"/"+Number(d.slice(8)),kd=d=>Number(d.slice(5,7))+"월 "+Number(d.slice(8))+"일";
const full=d=>kd(d)+" ("+"일월화수목금토"[new Date(d+"T00:00Z").getUTCDay()]+")";
const at=d=>DATA.days[d]?.total??[0,0],add=l=>l.reduce((a,d)=>[a[0]+at(d)[0],a[1]+at(d)[1]],[0,0]);
const all=span(TODAY,Math.round((Date.parse(TODAY)-Date.parse(FIRST))/864e5)+1);
const PERIOD={"최근 7일":span(TODAY,7),"최근 30일":span(TODAY,30),"누적 (전체)":all};
let per="최근 7일",kind=0,pick=null;
const compare=k=>{const end=shift(TODAY,-k);if(shift(end,1-k)<FIRST)return"비교할 기록 아직 없음";const x=add(span(TODAY,k))[0]-add(span(end,k))[0];return"그전 "+k+"일보다 "+(x>0?"+"+num(x):x===0?"변화 없음":"−"+num(-x))};
for(const[t,l,c]of[["오늘",[TODAY],"어제 하루 "+num(at(shift(TODAY,-1))[0])],["최근 7일",span(TODAY,7),compare(7)],["최근 30일",span(TODAY,30),compare(30)],["누적",all,(FIRST.slice(0,4)===TODAY.slice(0,4)?"":FIRST.slice(0,4)+"년 ")+kd(FIRST)+"부터"]]){const s=add(l),b=el("div");b.append(el("span",0,t),el("b",0,num(s[0])),el("span",0,"조회 "+num(s[1])),el("span","note",c));$("sum").append(b)}
const NAMES=new Intl.DisplayNames("ko",{type:"region"}),land=c=>{try{return NAMES.of(c)}catch{return c||"알 수 없음"}};
function table(title,head,days,col,by,name,link){
  const m=new Map;let whole=0;
  for(const d of days)for(const[key,p]of Object.entries(DATA.days[d]?.[col]??{})){const k=name(key),o=m.get(k)??{v:[0,0],key};o.v[0]+=p[0];o.v[1]+=p[1];m.set(k,o);whole+=p[by]}
  const f=document.createDocumentFragment();f.append(el("h2",0,title));
  if(!m.size){f.append(el("p","note","아직 기록이 없습니다."));return f}
  const t=el("table"),h=el("tr"),th=el("thead"),tb=el("tbody");for(const x of[head,"방문","조회"]){const c=el("th",0,x);c.scope="col";h.append(c)}th.append(h);t.append(th,tb);
  const list=[...m].sort((a,b)=>b[1].v[by]-a[1].v[by]||b[1].v[1]-a[1].v[1]);let shown=10;
  const fill=()=>{tb.replaceChildren(...list.slice(0,shown).map(([k,o])=>{const r=el("tr"),c=el("td"),pc=whole?100*o.v[by]/whole:0;let n=el("span",0,k);if(link&&/^\/[^\/\\]/.test(o.key)){n=el("a",0,k);n.href=o.key}
    const bar=el("span","share");bar.style.width=pc+"%";c.append(n,el("span","pc"," "+(pc>0&&pc<1?"1% 미만":Math.round(pc)+"%")),bar);r.append(c,el("td",0,num(o.v[0])),el("td",0,num(o.v[1])));return r}))};
  fill();f.append(t);if(list.length>10){const b=el("button",0,"더 보기");b.type="button";b.onclick=()=>{shown+=40;fill();b.hidden=shown>=list.length};f.append(b)}return f}
const tip=$("tip");
function draw(){
  const tabs=(box,opts,cur,set)=>$(box).replaceChildren(...opts.map(([k,t])=>{const b=el("button",0,t);b.type="button";b.setAttribute("aria-pressed",k===cur);b.onclick=()=>{set(k);draw()};return b}));
  tabs("tabs",Object.keys(PERIOD).map(k=>[k,k]),per,k=>{per=k;pick=null});tabs("kind",[[0,"방문"],[1,"조회"]],kind,k=>kind=k);tip.hidden=true;
  const l=PERIOD[per],s=add(l),live=l.filter(d=>d>=FIRST);
  const size=l.length>92?7:1,B=[];for(let e=l.length;e>0;e-=size)B.unshift(l.slice(Math.max(0,e-size),e));
  const vals=B.map(add),top=Math.max(1,...vals.map(v=>v[kind]));let step=1;for(let p=1;top/step>4;p*=10)for(const q of[2,5,10])if(top/step>4)step=q*p;const max=Math.ceil(top/step)*step;
  $("tot").replaceChildren(el("b",0,(kind?"조회 ":"방문 ")+num(s[kind])),el("span","note"," 하루 평균 "+(s[kind]/live.length).toFixed(1)+" · 방문 한 번에 "+(s[0]?(s[1]/s[0]).toFixed(1):"0")+"쪽"));
  $("grid").replaceChildren();for(let y=step;y<=max;y+=step){const g=el("div","grid");g.style.bottom=100*y/max+"%";g.append(el("span",0,num(y)));$("grid").append(g)}
  $("bars").replaceChildren(...B.map((ds,i)=>{
    const v=vals[i],key=ds[0],label=size>1&&ds.length>1?full(ds[0])+" ~ "+full(ds[ds.length-1]):full(ds[0]),before=ds[ds.length-1]<FIRST,b=el("button",key===pick?.[0]?"on":"");
    b.type="button";b.setAttribute("aria-pressed",key===pick?.[0]);b.setAttribute("aria-label",label+(before?" 기록 시작 전":" 방문 "+num(v[0])+", 조회 "+num(v[1])));
    const bar=el("i");bar.style.height=100*v[kind]/max+"%";b.append(bar);if(B.length<=10&&!before){const e=el("em",0,num(v[kind]));e.style.bottom="calc("+100*v[kind]/max+"% + 4px)";b.append(e)}
    const show=()=>{tip.replaceChildren(el("div",0,label));if(before)tip.append(el("div",0,"기록 시작 전"));else{const r=el("div");r.append(el("b",0,num(v[0])),el("span",0," 방문 · "),el("b",0,num(v[1])),el("span",0," 조회"));tip.append(r)}
      tip.hidden=false;const w=$("plot").clientWidth;tip.style.left=Math.min(Math.max(0,(i+.5)*w/B.length-tip.offsetWidth/2),w-tip.offsetWidth)+"px";tip.style.bottom="calc("+100*v[kind]/max+"% + 22px)"};
    b.onpointerenter=b.onfocus=show;b.onpointerleave=b.onblur=()=>{tip.hidden=true};
    b.onclick=()=>{if(before)return;pick=pick?.[0]===key?null:ds;draw();const n=$("bars").children[i];n.focus({preventScroll:true})};return b}));
  const every=B.length<=10?1:Math.ceil(B.length/6);$("x").replaceChildren(...B.map((ds,i)=>el("span",0,(B.length-1-i)%every===0?md(ds[0]):"")));
  $("pick").replaceChildren();if(pick){const p=el("p","pick",(pick.length>1?full(pick[0])+" ~ "+full(pick[pick.length-1]):full(pick[0]))+" 기록만 보는 중 "),b=el("button",0,"전체 보기");b.type="button";b.onclick=()=>{pick=null;draw()};p.append(b);$("pick").append(p)}
  const q=pick??l;$("tables").replaceChildren(table("유입 종류","종류",q,"sources",0,h=>DATA.kinds[h]),table("유입 경로","어디에서 왔는지",q,"sources",0,h=>DATA.sources[h]),table("많이 본 페이지","페이지",q,"pages",1,p=>DATA.pages[p],true),table("나라","나라",q,"countries",0,land),table("기기","기기",q,"devices",0,m=>({desktop:"PC",mobile:"휴대폰",tablet:"태블릿"})[m]??"알 수 없음"))}
draw();`;
