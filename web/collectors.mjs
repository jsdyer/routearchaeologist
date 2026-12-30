import {metrics, timeline, ranking, firstMeeting, nearest, formatCount, describe, csv, julyOverlap} from './samples.mjs';

const $ = id => document.getElementById(id);
const origin = new URL('./',location.href);
const region = new Intl.DisplayNames(['en'], {type:'region'});
const colours = ['#06624f','#a4380e'];
let data, dates, names, points, metric, timer, loading, ready = false;
let viewLink = new URL('?view=collectors', origin);
let lookupLink = new URL(origin);
const showing = () => new URL(location.href).searchParams.get('view') === 'collectors';
const selected = () => Number($('rvRange').value);
const family = () => metrics[metric][1];
const label = (name) => {
  const cc = data.countries[name];
  return name + (cc ? ' · ' + region.of(cc) : '');
};
function shortName(name) {
  const cc=data.countries[name];
  return name.replace(/^route-views\./,'')+(cc?' · '+cc:'');
}
function html(tag,text,style) {
  const el=document.createElement(tag);
  el.textContent=text;
  if (style) el.className=style;
  return el;
}
function svg(tag, attrs, text='') {
  const item=document.createElementNS('http://www.w3.org/2000/svg',tag);
  Object.entries(attrs).forEach(([key,value])=>item.setAttribute(key,String(value)));
  if (text) item.textContent=text;
  return item;
}
function setPair(a,b) {
  const first = names.includes(a) ? a : names[0];
  const second = names.includes(b) && b!==first ? b : names.find(s=>s!==first);
  $('rvA').value=first;
  $('rvB').value=second;
}
function choose(side,name) {
  const other=side==='A'?'B':'A';
  const old = currentPair[side];
  if ($('rv'+other).value===name) $('rv'+other).value=old;
  $('rv'+side).value=name;
  rebuild();
}
function stop() {
  clearInterval(timer);
  timer=undefined;
  $('rvPlay').textContent='Play';
}
function link() {
  if (!ready || !showing()) return;
  const query=new URLSearchParams({view:'collectors',a:$('rvA').value,b:$('rvB').value,measure:metrics[metric][0],
    date:dates[selected()],target:$('rvTarget').value});
  viewLink=new URL('?'+query,origin);
  $('rvLink').href=viewLink;
  history.replaceState(null,'',viewLink);
}
function milestones() {
  const box=$('rvMilestones');
  box.replaceChildren();
  if (!$('rvTarget').checkValidity()) $('rvTarget').value=metrics[metric][2];
  const count=$('rvTarget').valueAsNumber;
  for (const side of ['a','b']) {
    const i=firstMeeting(points,side,count);
    const name=$('rv'+side.toUpperCase()).value;
    if (i<0) {
      box.append(html('span',name+' · no saved reading at '+formatCount(count)+' or above'));
      continue;
    }
    const button=html('button',name+' · '+points[i].day+' · '+formatCount(points[i][side]),'chip');
    button.addEventListener('click',()=>{ go(i); $('rvRange').focus(); });
    box.append(button);
  }
}
let scale;
function plot() {
  if (!points || $('rv').hidden) return;
  const surface=$('rvPlot');
  const width=surface.clientWidth;
  if (!width) return;
  const height=surface.clientHeight,pad=width<480?46:58;
  const left=pad, right=width-12, top=14, bottom=height-32;
  const low=points[0].time, high=points.at(-1).time;
  const largest=Math.max(1,...points.flatMap(p=>[p.a??0,p.b??0]));
  const unit=Math.max(1,10**Math.floor(Math.log10(largest))/10);
  const max=largest<4?largest:Math.ceil(largest/(unit*4))*unit*4;
  const y=n=>bottom-(bottom-top)*n/max;
  const x=t=>left+(t-low)/(high-low)*(right-left);
  scale={left,right,low,high,x,y};
  surface.replaceChildren();
  surface.setAttribute('aria-label',family()+' at '+$('rvA').value+' and '+$('rvB').value+', '+dates[0]+' to '+dates.at(-1)+'. Select a date with the slider for exact values.');
  const fmt=new Intl.NumberFormat('en-CA',{notation:'compact',maximumFractionDigits:2});
  const ticks=largest < 4 ? largest : 4;
  for(let i=0;i<=ticks;i++) {
    const v=max*i/ticks;
    surface.append(svg('line',{x1:left,x2:right,y1:y(v),y2:y(v),stroke:'#d4dac9'}),
      svg('text',{x:left-8,y:y(v)+4,'text-anchor':'end'},fmt.format(v)));
  }
  const y1=new Date(low).getUTCFullYear(),y2=new Date(high).getUTCFullYear();
  const stride=Math.max(1,Math.ceil((y2-y1+1)/Math.max(1,(right-left)/60)));
  for(let yr=y1;yr<=y2;yr+=stride) {
    const xx=x(Date.UTC(yr,0,1));
    if(xx>=left && xx<right-2) surface.append(svg('text',{x:xx,y:bottom+21,'text-anchor':'middle'},String(yr)));
  }
  for(const [j,side] of ['a','b'].entries()) {
    let path='',pen=false;
    const color=colours[j];
    for (const p of points) {
      if(p[side]===null) {pen=false;continue;}
      const cx=x(p.time),cy=y(p[side]);
      path+=(pen?'L':'M')+cx+','+cy;
      pen=true;
      const node=svg('circle',{cx,cy,r:2,fill:color});
      node.append(svg('title',{},p.day+' · '+$('rv'+side.toUpperCase()).value+' · '+formatCount(p[side])));
      surface.append(node);
    }
    surface.append(svg('path',{d:path,fill:'none',stroke:color,'stroke-width':2.4,'stroke-dasharray':j?'6 3':'none'}));
  }
  surface.append(svg('g',{id:'rvMark'}));
  marker();
}
function marker() {
  const g=$('rvMark');
  if (!g) return;
  const item=points[selected()],cx=scale.x(item.time);
  g.replaceChildren(svg('line',{x1:cx,x2:cx,y1:3,y2:scale.y(0),stroke:'#19271f','stroke-width':1.3}));
  for(const [i,k] of ['a','b'].entries()) if (item[k]!==null) {
    g.append(svg('circle',{cx,cy:scale.y(item[k]),r:i?4:6,fill:i?colours[i]:'white',stroke:colours[i],'stroke-width':2}));
  }
}
function list() {
  const day=dates[selected()];
  const all=ranking(data,day,metric);
  const max=Math.max(...all.map(x=>x.count),1);
  const q=$('rvFind').value.toLowerCase().trim();
  const fragment=document.createDocumentFragment();
  let matched=0;
  const active=document.activeElement?.dataset.rvPick;
  const scroll=$('rvRows').scrollTop;
  for(const [i,row] of all.entries()) {
    const cc=data.countries[row.name];
    if (!(label(row.name)+' '+(cc||'')).toLowerCase().includes(q)) continue;
    matched++;
    const wrap=html('div','','rvLine');
    const name=html('div','');
    const number=html('b',formatCount(row.count));
    const amount=html('div','','rvFill');
    amount.style.width=100*row.count/max+'%';
    name.append(html('span',(i+1)+'. '+label(row.name)),number,amount);
    wrap.append(name);
    for(const side of ['A','B']) {
      const chosen=$('rv'+side).value===row.name;
      const btn=html('button',side,'chip');
      btn.setAttribute('aria-pressed',String(chosen));
      btn.setAttribute('aria-label','Choose '+row.name+' as collector '+side);
      btn.dataset.rvPick=side+row.name;
      btn.addEventListener('click',()=>choose(side,row.name));
      wrap.append(btn);
    }
    fragment.append(wrap);
  }
  $('rvRows').replaceChildren(fragment);
  $('rvRows').scrollTop=scroll;
  if(active) Array.from($('rvRows').querySelectorAll('button')).find(b=>b.dataset.rvPick===active)?.focus({preventScroll:true});
  $('rvSelection').textContent='A · '+label(currentPair.A)+'   /   B · '+label(currentPair.B);
  $('rvOtherTitle').textContent=family()+' · '+day;
  $('rvMatches').textContent=matched+' of '+all.length+' reporting collectors. '+(matched?'Choose A or B beside any row to change the chart.':'Try a shorter term or another date.');
}
function showOverlap(point) {
  const sample = julyOverlap(point, metric, currentPair.A, currentPair.B);
  $('rvOverlap').hidden = !sample;
  if (!sample) return;
  $('rvCommon').textContent = formatCount(sample.common);
  $('rvOnlyLinx').textContent = formatCount(sample.onlyLinx);
  $('rvOnlySG').textContent = formatCount(sample.onlySG);
  $('rvFromPeer').textContent = formatCount(sample.singlePeer);
  const button = $('rvExclude');
  function display(exclude) {
    button.setAttribute('aria-pressed', String(exclude));
    const total = exclude ? sample.adjusted : sample.linx;
    const margin = formatCount(Math.abs(total - 1000000));
    const equation = exclude ? formatCount(sample.linx)+' − '+formatCount(sample.singlePeer)+' = ' : '';
    $('rvScenario').textContent = (exclude ? 'LINX example · ' : 'LINX observed · ') +
      equation + formatCount(total) + ' · ' + margin + (exclude ? ' below' : ' above') + ' one million';
  }
  display(false);
  button.onclick = () => {
    stop();
    display(button.getAttribute('aria-pressed') !== 'true');
  };
}
function go(index,playing=false) {
  if (!playing) stop();
  const p=points[index];
  $('rvRange').value=index;
  $('rvRange').setAttribute('aria-valuetext',p.day);
  $('rvDate').value=p.day;
  for (const side of ['A','B']) {
    $('rvName'+side).textContent=side+' · '+$('rv'+side).value;
    $('rvValue'+side).textContent=formatCount(p[side.toLowerCase()]);
    $('rvDiff'+side).textContent=describe(points,index,side.toLowerCase());
  }
  const diff=p.a===null || p.b===null ? 'One or both readings are missing. Try another date or choose a reporting collector below.' :
    p.a===p.b ? 'Both reported '+formatCount(p.a)+'.' :
    (p.a>p.b ? $('rvA').value : $('rvB').value)+' reported '+formatCount(Math.abs(p.a-p.b))+' more than '+(p.a>p.b?$('rvB').value:$('rvA').value)+'.';
  $('rvCaption').textContent=p.day+' · '+family()+'. '+diff;
  $('rvSource').href='https://api.routeviews.org/timeseries/?date='+p.day;
  showOverlap(p); marker(); list(); link();
}
let currentPair;
function rebuild(index=selected()) {
  metric=Number($('rvMeasure').value);
  currentPair={A:$('rvA').value,B:$('rvB').value};
  points=timeline(data,metric,currentPair.A,currentPair.B);
  $('rvRange').value=index;
  plot(); milestones(); go(index);
}
function preset(index,day=dates.length-1) {
  $('rvMeasure').value=index;
  $('rvTarget').value=metrics[index][2];
  setPair('route-views.linx','route-views.sg');
  rebuild(day);
}
function restore() {
  const params=new URL(location.href).searchParams;
  const index=metrics.findIndex(m=>m[0]===params.get('measure'));
  const day=dates.indexOf(params.get('date'));
  metric=Math.max(index,0);
  $('rvMeasure').value=metric;
  setPair(params.get('a') || 'route-views.linx',params.get('b') || 'route-views.sg');
  $('rvTarget').value=params.get('target');
  if (!$('rvTarget').checkValidity()) $('rvTarget').value=metrics[metric][2];
  rebuild(day>=0 ? day : dates.length-1);
}
function initialize(payload) {
  data=payload;
  dates=Object.keys(data.observations).sort();
  names=[...new Set(dates.flatMap(day=>Object.keys(data.observations[day])))].sort();
  if (names.length < 2 || dates.length < 2) throw Error('archive');
  const narrow=matchMedia('(max-width: 810px)');
  const menuLabels=()=>{
    for (const side of ['A','B']) {
      const menu=$('rv'+side),old=menu.value;
      menu.replaceChildren(...names.map(n=>{
        const option=new Option(narrow.matches ? shortName(n) : label(n),n);
        option.title=label(n);
        return option;
      }));
      if (names.includes(old)) menu.value=old;
    }
  };
  menuLabels();
  narrow.addEventListener('change',menuLabels);
  $('rvReturn').onclick=()=>{
    $('rvComparison').focus({preventScroll:true});
    $('rvComparison').scrollIntoView({block:'start'});
  };
  $('rvMeasure').replaceChildren(...metrics.map((m,i)=>new Option(m[1],i)));
  for (const side of ['A','B']) {
    const menu=$('rv'+side);
    menu.onchange=()=>choose(side,menu.value);
  }
  $('rvMeasure').onchange=()=>{ $('rvTarget').value=metrics[Number($('rvMeasure').value)][2]; rebuild(); };
  $('rvDate').replaceChildren(...dates.map(d=>new Option(d,d)));
  $('rvDate').onchange=()=>go(dates.indexOf($('rvDate').value));
  $('rvRange').max=dates.length-1;
  $('rvRange').oninput=()=>go(selected());
  $('rvFind').oninput=()=>{stop(); list();};
  $('rvPlay').onclick=()=>{
    if (timer) return stop();
    if (selected()===dates.length-1) go(0);
    $('rvPlay').textContent='Pause';
    timer=setInterval(()=>{
      go(selected()+1,true);
      if(selected()===dates.length-1) stop();
    },850);
  };
  $('rvPlot').onclick=e=>{
    const dx=e.clientX-$('rvPlot').getBoundingClientRect().left;
    go(nearest(points,scale.low+(dx-scale.left)/(scale.right-scale.left)*(scale.high-scale.low)));
  };
  $('rvTargetForm').onsubmit=e=>{e.preventDefault();stop();milestones();link();};
  $('rvMillion').onclick=()=>{
    preset(0);
    const result=firstMeeting(points,'a',1000000);
    if(result>=0) go(result);
    $('rvReturn').click();
  };
  $('rvV6').onclick=()=>{preset(1); $('rvReturn').click();};
  $('rvMix').onclick=()=>{
    let options=ranking(data,dates[selected()],metric).filter(x=>x.count>0);
    if (options.length<2) options=names.map(name=>({name}));
    const random=()=>options.splice(Math.floor(Math.random()*options.length),1)[0].name;
    setPair(random(),random());rebuild();
  };
  $('rvCSV').onclick=()=>{
    const blob=new Blob([csv(points,currentPair.A,currentPair.B,metric)],{type:'text/csv'});
    const a=document.createElement('a');
    a.href=URL.createObjectURL(blob);
    a.download='routeviews-'+metrics[metric][0]+'.csv';
    a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
  };
  document.addEventListener('visibilitychange',()=>{if(document.hidden) stop();});
  new ResizeObserver(plot).observe($('rvChart'));
  $('rvStatus').textContent=names.length+' collectors · '+dates.length+' sample dates · '+dates[0]+' to '+dates.at(-1)+' · Checked weekly';
  $('rvReady').hidden=false;
  ready=true;
}
async function show() {
  stop();
  const open=showing();
  $('lookupHero').hidden=$('lookupContent').hidden=open;
  $('rvHero').hidden=$('rv').hidden=!open;
  document.querySelector('.skip').textContent=open?'Skip to comparison':'Skip to lookup';
  $('methodLink').href=open?'#rvMethod':'#method';
  document.querySelector('.skip').href=open?'#rv':'#lookup';
  $('rvOpen').setAttribute('aria-current',open?'page':'false');
  $('rvBack').setAttribute('aria-current',open?'false':'page');
  if (!open) {window.dispatchEvent(new Event('resize'));return;}
  try {
    if(!ready) {
      loading??=fetch('./collectors/history.json').then(res=>{if(!res.ok) throw Error();return res.json();});
      const payload=await loading;
      if(!showing()) return;
      if(!ready) initialize(payload);
    }
    restore();
  } catch {
    loading=null;
    $('rvStatus').textContent='The RouteViews archive could not load. Try opening Compare collectors again or use Network lookup.';
  }
}
for(const id of ['rvOpen','rvBack']) {
  $(id).addEventListener('click',e=>{
    if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey) return;
    e.preventDefault();
    if (showing()!==(id==='rvOpen')) {
      if(id==='rvOpen') lookupLink=new URL(location.href);
      history.pushState(null,'',id==='rvOpen'?viewLink:lookupLink);
    }
    show();
  });
}
window.addEventListener('popstate',show);
show();
