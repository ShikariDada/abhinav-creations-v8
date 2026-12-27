(() => {
  'use strict';
  const doc = document.documentElement;
  doc.classList.add('js');
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduceMQ = matchMedia('(prefers-reduced-motion: reduce)');
  const isReduced = () => reduceMQ.matches;
  const finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const themeBtn = $('#theme-btn'), themeMeta = $('#theme-meta');
  let activeVT = null, fallbackTimer = 0, prewarmed = false;
  const setMetaTheme = (dark) => {
    if (themeMeta) themeMeta.content = dark ? '#120F0D' : '#FBF8F3';
  };
  function updateSwatches() {
    const style=getComputedStyle(doc);
    $$('[data-value]').forEach(el=>el.textContent=style.getPropertyValue('--'+el.dataset.value).trim());
  }
  const syncThemeUI = (t, updateMeta = true) => {
    const dark = t === 'dark';
    doc.dataset.theme = t;
    if (updateMeta) setMetaTheme(dark);
    if (location.hash==='#system') updateSwatches();
    if (themeBtn) {
      themeBtn.setAttribute('aria-pressed', String(dark));
      themeBtn.setAttribute('aria-label', dark ? 'Switch to light mode' : 'Switch to dark mode');
    }
  };
  syncThemeUI(doc.dataset.theme === 'light' ? 'light' : 'dark');
  const releaseVTState = (dark) => {
    doc.classList.remove('vt-active');
    prewarmed = false;
    setMetaTheme(dark);
  };
  const prewarmVT = () => {
    if (isReduced() || typeof document.startViewTransition !== 'function' || activeVT || prewarmed) return;
    prewarmed = true;
    doc.classList.add('vt-active');
  };
  const cancelPrewarm = () => {
    if (!prewarmed || activeVT) return;
    prewarmed = false;
    doc.classList.remove('vt-active');
  };
  let requestedTheme = doc.dataset.theme;
  const toggleTheme = () => {
    if (!activeVT) requestedTheme = doc.dataset.theme;
    const next = requestedTheme === 'dark' ? 'light' : 'dark';
    requestedTheme = next;
    try { localStorage.setItem('ac-v8-theme', next); } catch {}
    if (isReduced()) { cancelPrewarm(); syncThemeUI(next); return; }
    const rect = themeBtn.getBoundingClientRect();
    const x = rect.left + rect.width / 2;
    const y = rect.top + rect.height / 2;
    const vw = Math.max(innerWidth, window.visualViewport ? window.visualViewport.width : 0);
    const vh = Math.max(innerHeight, window.visualViewport ? window.visualViewport.height : 0);
    const r = Math.ceil(Math.hypot(Math.max(x, vw - x), Math.max(y, vh - y))) + 2;
    if (typeof document.startViewTransition === 'function') {
      if (activeVT) { try { activeVT.skipTransition(); } catch {} activeVT = null; }
      if (!prewarmed) {
        doc.classList.add('vt-active');
      }
      prewarmed = false;
      const vt = document.startViewTransition(() => syncThemeUI(next, false));
      activeVT = vt;
      vt.ready.then(() => {
        doc.animate(
          { clipPath: [`circle(1px at ${x.toFixed(1)}px ${y.toFixed(1)}px)`, `circle(${r}px at ${x.toFixed(1)}px ${y.toFixed(1)}px)`] },
          { duration: 500, easing: 'cubic-bezier(0.4, 0, 0.2, 1)', fill: 'both', pseudoElement: '::view-transition-new(root)' }
        );
      }).catch(() => {});
      vt.finished.finally(() => {
        if (activeVT !== vt) return;
        activeVT = null;
        requestAnimationFrame(() => releaseVTState(doc.dataset.theme === 'dark'));
      });
    } else {
      cancelPrewarm();
      clearTimeout(fallbackTimer);
      doc.classList.add('theme-fallback');
      requestAnimationFrame(() => {
        syncThemeUI(next, true);
        fallbackTimer = setTimeout(() => doc.classList.remove('theme-fallback'), 290);
      });
    }
  };
  if (themeBtn) {
    themeBtn.addEventListener('pointerdown', prewarmVT, { passive: true });
    themeBtn.addEventListener('pointercancel', cancelPrewarm, { passive: true });
    themeBtn.addEventListener('pointerleave', cancelPrewarm, { passive: true });
    themeBtn.addEventListener('click', toggleTheme);
  }
  const footEngrave = $('.foot-engrave'), footLit = $('.foot-engrave-lit'), footEl = $('.foot');
  if (footEngrave && footLit && footEl && finePointer) {
    const HOME_X = 50, HOME_Y = 62;
    let cx = HOME_X, cy = HOME_Y, tx = HOME_X, ty = HOME_Y;
    let hovering = false, rafId = 0;
    const applySpot = () => {
      footLit.style.setProperty('--ex', `${cx.toFixed(2)}%`);
      footLit.style.setProperty('--ey', `${cy.toFixed(2)}%`);
    };
    applySpot();
    const tick = () => {
      const k = hovering ? 0.14 : 0.042;
      cx += (tx - cx) * k;
      cy += (ty - cy) * k;
      if (Math.abs(tx - cx) < 0.06 && Math.abs(ty - cy) < 0.06) {
        cx = tx; cy = ty; applySpot(); rafId = 0; return;
      }
      applySpot();
      rafId = requestAnimationFrame(tick);
    };
    const startLoop = () => {
      if (isReduced()) { cx = tx; cy = ty; applySpot(); return; }
      if (!rafId) rafId = requestAnimationFrame(tick);
    };
    footEl.addEventListener('pointermove', (e) => {
      const r = footEngrave.getBoundingClientRect();
      hovering = true;
      tx = clamp((e.clientX - r.left) / Math.max(1, r.width)) * 100;
      ty = clamp((e.clientY - r.top) / Math.max(1, r.height)) * 100;
      startLoop();
    }, { passive: true });
    footEl.addEventListener('pointerleave', () => {
      hovering = false;
      tx = HOME_X; ty = HOME_Y;
      startLoop();
    }, { passive: true });
  }

  addEventListener('storage', e => {
    if (e.key === 'ac-v8-theme' && e.newValue) syncThemeUI(e.newValue);
  });
  addEventListener('pageshow', () => {
    try {
      const saved = localStorage.getItem('ac-v8-theme');
      if (saved) syncThemeUI(saved);
    } catch {}
  });

  // Each photograph belongs to a named work or to a documented part of the build.
  const projects = [
    ['shatabdi','Shatabdi Samaroh','Stage design','The central arch frames the speaker. Along the wings, smaller arches repeat the same carved detail. We painted the ornament from scaffolding before lighting the stage.',[
      ['work-ceremonial','Shatabdi Samaroh 2026, the completed stage'],
      ['process-7','Painting the arches from the scaffold'],
      ['process-8','The central arch under the stage lights'],
      ['hero','A wider view from the hall']]],
    ['temple','Temple at dusk','Architecture','Light picks out the carved columns and the tower against the evening sky.',[['work-temple','Temple facade and illuminated colonnade']]],
    ['mahakumbh','Mahakumbh','Architecture','The central opening leads into the grounds. A second view from above shows the scale of the entrance against the rows of tents beyond.',[['work-gateway','The entrance gateway'],['work-campus','The campus seen from above']]],
    ['relief','Narrative relief','Sculpture','A raised hand draws the eye to the standing figure. The faces on either side turn towards him, framed by the branches of two trees.',[['work-sculpture','Narrative relief panel']]],
    ['leaf','Steel leaf','Public art','We cut away the steel between the ribs of the leaf so the sky shows through.',[['metal-leaf','Freestanding steel sculpture by the water']]],
    ['mural','Sant Haridas Ji','Wall art','The forest scene spans the reception wall. Its figures sit at opposite ends of a clearing.',[['work-mural','Reception mural of Sant Haridas Ji']]],
    ['palace','Illuminated palace','Architecture','A white palace facade with a central passage, a row of balconies and a pair of domed pavilions.',[['work-illuminated','Palace facade at night']]],
    ['ocean','Underwater stage','Stage design','Blue light connects the sculptural forms across the stage. A closer view shows the modelling of the shell and the figure beside it.',[['work-theme-stage','The stage seen from the audience'],['work-theme','Figure and conch shell']]],
    ['steelwall','Backlit steel wall','Public art','A line of light runs between the overlapping edges of the wall panels.',[['metal-wall','Backlit steel wall']]],
    ['mahelav','Mahelav Mandir','Architecture','A gateway for Rajat Jayanti Mahotsav. The central spire rises above the Gujarati inscription.',[['work-cultural','Mahelav Mandir Rajat Jayanti Mahotsav gateway']]],
    ['stone','Sculpted backdrop','Stage design','A large carved face rises behind the seated speaker, with smaller figures to either side.',[['work-thematic','Devotional stage and sculpted backdrop']]],
    ['pillars','Illuminated pillars','Public art','Cut patterns cast light through a group of freestanding metal pillars.',[['metal-totems','Outdoor metal pillars at dusk']]],
    ['colour','Sculptural wall art','Wall art','Bright, raised shapes cast small shadows across the wall. A second study brings the same intensity of colour to a face.',[['work-wallart','Two contemporary wall pieces'],['work-objects','Painted sculptural face']]],
    ['arch','Stone arch stage','Stage design','A carved lintel and two columns frame a view into the stage. The audience gives a sense of the scale.',[['work-stagecraft','A performance beneath the arch']]],
    ['canopy','Under the canopy','Stage design','The striped canopy picks up the colours of the floral arch and the carved pavilions below.',[['work-devotional','Devotional stage beneath a striped canopy']]],
    ['portrait','Terracotta portrait','Sculpture','Deep grooves separate the curls of the hair and beard. Finer lines pick out the eyes and brow.',[['work-sculpture-face','Detail of a terracotta face']]]
  ].map(([id,title,kind,description,photos])=>({id,title,kind,description,photos}));
  const making = [
    ['Drawing','We draw the elevation to place the openings and the domes. On site, the first thing to go up is the frame.',[['design-cad','Facade elevation'],['process-1','The supporting frame']]],
    ['Assembly','The crew fits the panels to the structure. Sections that are too large to handle at height are finished on the ground.',[['process-2','Fixing the facade panels'],['process-3','Dome sections beside the gateway']]],
    ['Installation','A crane lifts the shikhara into position. After dark, the crew can see how the light falls on the finished surface.',[['process-6','Lifting the shikhara'],['process-4','Lighting check on site']]],
    ['Stage finish','For Shatabdi Samaroh, the crew painted the ornament from the scaffold before the stage lights came on.',[['process-7','Painting the ornament'],['process-8','The finished stage']]]
  ];
  const base = 'assets/img/';
  const path = (slug,ext='webp') => base + slug + '.' + ext;
  function picture([slug,alt],size='50vw',priority=false) {
    const [w,h,sm,md] = dimensions[slug];
    const mid = md ? `${path(slug+'-md','avif')} ${md}w, ` : '';
    return `<picture><source type="image/avif" srcset="${path(slug+'-sm','avif')} ${sm}w, ${mid}${path(slug,'avif')} ${w}w" sizes="${size}"><img width="${w}" height="${h}" src="${path(slug)}" alt="${alt}" draggable="false" ${priority?'fetchpriority="high"':'loading="lazy"'} decoding="async"></picture>`;
  }
  // The photo viewer is fetched the first time a page offers photographs.
  let kit;
  function loadViewer() {
    kit??=new Promise((resolve,reject)=>{
      const css=document.createElement('link'),js=document.createElement('script');
      css.rel='stylesheet';css.href='assets/vendor/photoswipe.css';
      js.src='assets/vendor/photoswipe.umd.min.js';
      const sheet=new Promise(done=>{css.onload=css.onerror=done;});
      js.onload=()=>sheet.then(resolve);
      js.onerror=()=>{kit=null;reject(new Error('Viewer unavailable'));};
      $('link[href^="styles.css"]').before(css);
      document.head.append(js);
    });
    return kit;
  }
  let viewer;
  async function openPhotos(photos,index,trigger) {
    // Reuse the format the page already holds, so the full view opens from cache.
    const ext=/\.avif$/.test($('img',trigger).currentSrc)?'avif':'webp';
    try {await loadViewer();} catch {location.assign(path(photos[index][0],ext));return;}
    if(!trigger.isConnected||viewer)return;
    const dataSource=photos.map(([name,alt])=>({
      src:path(name,ext),alt,width:dimensions[name][0],height:dimensions[name][1],
      msrc:path(name+'-thumb')
    }));
    const ps=new PhotoSwipe({dataSource,index,bgOpacity:.97,loop:photos.length>2,
      indexIndicatorSep:' of ',showHideAnimationType:isReduced()?'none':'zoom',
      showAnimationDuration:260,hideAnimationDuration:200,returnFocus:true,
      padding:{top:56,bottom:64,left:12,right:12}});
    viewer=ps;
    ps.addFilter('thumbEl',(el,item,i)=>i===index?trigger.querySelector('img'):null);
    ps.on('uiRegister',()=>ps.ui.registerElement({name:'caption',order:9,isButton:false,appendTo:'root',
      onInit:el=>{const sync=()=>{el.textContent=dataSource[ps.currIndex]?.alt||'';};ps.on('change',sync);sync();}
    }));
    ps.on('destroy',()=>{viewer=null;});
    ps.init();
  }
  function mountPhotos(el,photos) {
    el.innerHTML=photos.map((photo,i)=>`<figure><button class="zoom" aria-label="Enlarge: ${photo[1]}">${picture(photo,el.id==='frames'?'92vw':'(max-width:760px) 46vw, 35vw',i===0 && el.id==='frames')}<span aria-hidden="true">+</span></button><figcaption>${photo[1]}</figcaption></figure>`).join('');
    $$('button',el).forEach((b,i)=>b.onclick=()=>openPhotos(photos,i,b));
    setTimeout(()=>loadViewer().catch(()=>{}),700);
  }


  const stage=$('#stage'), scenes=$('#scenes'), feature=$('#feature');
  const covers=['relief','temple','shatabdi','pillars'].map(id=>projects.find(p=>p.id===id));
  const link=p=>'#project/'+p.id;
  function cut(scene) {
    const layer=$('.plate',scene).cloneNode(true);
    layer.classList.add('cut');
    layer.setAttribute('aria-hidden','true');
    scene.append(layer);
  }
  cut(stage.firstElementChild);
  let current=0, requested=0, serial=0;
  function select(i) {
    const p=covers[i];
    feature.href=link(p);
    $('small',feature).textContent=p.kind;
    $('strong',feature).textContent=p.title;
    $('#count').textContent=(i+1)+' of '+covers.length;
    [...scenes.children].forEach((el,n)=>el.setAttribute('aria-pressed',String(n===i)));
  }
  // Trace one stepped edge across the incoming picture. The seven panels
  // share a single scene and the same coordinate space, even during rotation.
  function panes(progress,direction){
    const anchor=direction>0?100:0,points=['0% '+anchor+'%'];
    for(let n=0;n<7;n++){
      const t=clamp((662*progress-44*Math.abs(n-3))/530);
      const y=(anchor-direction*100*t*t*(3-2*t)).toFixed(3)+'%';
      points.push(n*100/7+'% '+y,(n+1)*100/7+'% '+y);
    }
    points.push('100% '+anchor+'%');
    return 'polygon('+points.join(',')+')';
  }
  const shutters=new Map();
  function keyframes(direction){
    if(shutters.has(direction))return shutters.get(direction);
    const frames=Array.from({length:41},(_,step)=>({clipPath:panes(step/40,direction)}));
    shutters.set(direction,frames);
    return frames;
  }
  let flight;
  function reveal(scene, direction) {
    if(isReduced()) {stage.replaceChildren(scene);return;}
    const old=stage.firstElementChild;
    old.setAttribute('aria-hidden','true');
    stage.append(scene);
    scene.classList.add('shutter');
    flight=scene.animate(keyframes(direction),{duration:662,fill:'both'});
    flight.onfinish=()=>{
      old.remove();
      scene.classList.remove('shutter');
      flight.cancel();
      flight=null;
    };
  }
  function compose(p) {
    const scene=document.createElement('div');
    scene.className='scene '+p.id;
    scene.innerHTML='<div class="plate">'+picture(p.photos[0],'(orientation:portrait) 160vh, 100vw',true)+'</div><h1>Abhinav <span>Creations</span></h1>';
    if(p.id==='shatabdi') $('picture',scene).insertAdjacentHTML('afterbegin','<source media="(max-aspect-ratio:4/5)" type="image/avif" srcset="assets/img/process-8.avif"><source media="(max-aspect-ratio:4/5)" srcset="assets/img/process-8.webp">');
    return scene;
  }
  // Fetch a cover as soon as someone reaches for it, so the panels move at once.
  const warmed=new Map();
  function warm(i) {
    if(i===current||warmed.has(i))return;
    const scene=compose(covers[i]);
    $('img',scene).fetchPriority='low';
    warmed.set(i,scene);
  }
  async function change(i) {
    const token=++serial;
    requested=(i+covers.length)%covers.length;
    if(flight){
      flight.onfinish=null;
      flight.cancel();
      flight=null;
      stage.firstElementChild.remove();
      stage.lastElementChild.classList.remove('shutter');
    }
    if(requested===current)return;
    const p=covers[requested];
    const scene=compose(p);
    if(p.id==='relief')cut(scene);
    // Decode off screen with the correct picture source before committing.
    stage.after(scene);
    scene.style.visibility='hidden';
    try {await Promise.all($$('img',scene).map(el=>el.decode()));}
    catch {if(token===serial) requested=current;scene.remove();return;}
    scene.remove();
    scene.style.visibility='';
    if(token!==serial)return;
    const direction=(requested-current+covers.length)%covers.length===covers.length-1?-1:1;
    current=requested;
    select(current);
    reveal(scene,direction);
    if(!navigator.connection?.saveData)warm((current+direction+covers.length)%covers.length);
    if(!isReduced())feature.animate([{opacity:.35,transform:'translateY(6px)'},{opacity:1,transform:'none'}],{duration:320,easing:'ease-out'});
  }
  covers.forEach((p,i)=>{
    const b=scenes.children[i];
    b.onclick=()=>change(i);
    for(const type of ['pointerenter','pointerdown','focus'])b.addEventListener(type,()=>warm(i),{passive:true});
  });
  select(0);
  document.addEventListener('keydown',e=>{
    if($('#home').hidden||scrollY>innerHeight*.5||e.altKey||e.ctrlKey||e.metaKey||!['ArrowLeft','ArrowRight'].includes(e.key)) return;
    e.preventDefault();change(requested+(e.key==='ArrowRight'?1:-1));
    if(scenes.contains(e.target))scenes.children[requested].focus({preventScroll:true});
  });
  let touch;
  $('#cover').addEventListener('touchstart',e=>{touch=e.touches.length===1?e.touches[0]:null;},{passive:true});
  $('#cover').addEventListener('touchend',e=>{
    if(!touch)return;
    const x=e.changedTouches[0].clientX-touch.clientX,y=e.changedTouches[0].clientY-touch.clientY;
    if(Math.abs(x)>48&&Math.abs(x)>Math.abs(y)*1.8)change(requested+(x>0?-1:1));
    touch=null;
  },{passive:true});

  const modes=$$('.modes button'), directory=$('#directory');
  const choices=$('#choices');
  const compact=matchMedia('(max-width:700px)');
  const kinds=['All work',...new Set(projects.map(p=>p.kind))];
  const slug=kind=>kind.toLowerCase().replace(' ','-');
  const workHash=()=>category==='All work'?'#work':'#work/'+slug(category);
  let mode='grid',category='All work',list=projects;
  const ratio=p=>dimensions[p.photos[0][0]][0]/dimensions[p.photos[0][0]][1];
  function rows(items){
    const queue=[...items],result=[];
    while(queue.length){
      const row=[queue.shift()];
      if(compact.matches){
        // On phones, wide photographs fill the width and tall ones share a row.
        const mate=ratio(row[0])<1.1?queue.findIndex(p=>ratio(p)<1.1):-1;
        if(mate>=0)row.push(queue.splice(mate,1)[0]);
      }else row.push(...queue.splice(0,queue.length===2?2:1));
      result.push(row);
    }
    return result;
  }
  function displayWork(){
    list=projects.filter(p=>category==='All work'||p.kind===category);
    modes.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mode===mode)));
    $$('button',choices).forEach(b=>b.setAttribute('aria-pressed',String(b.textContent===category)));
    directory.className=mode;
    if(mode==='grid')fillGrid(directory,list);
    else directory.innerHTML=list.map(p=>entry(p,'<img width="82" height="56" alt="" src="'+path(p.photos[0][0]+'-thumb')+'">')).join('');
  }
  function entry(p,media){
    return `<a class="entry" href="${link(p)}" style="--ratio:${ratio(p)}">${media}<span>${p.title}</span><small>${p.kind}</small></a>`;
  }
  function fillGrid(el,items){
    el.innerHTML=rows(items).map(row=>{
      const total=row.reduce((sum,p)=>sum+ratio(p),0);
      return '<div class="spread">'+row.map(p=>entry(p,picture(p.photos[0],Math.ceil(100*ratio(p)/total)+'vw'))).join('')+'</div>';
    }).join('');
  }
  function refreshWork(){
    displayWork();
    if(!isReduced())directory.animate([{opacity:.3,transform:'translateY(5px)'},{opacity:1,transform:'none'}],{duration:210,easing:'cubic-bezier(.22,1,.36,1)'});
  }
  compact.addEventListener('change',()=>{
    if(ready&&mode==='grid')displayWork();
    if(furnished)fillGrid($('#picks'),picks);
  });
  modes.forEach(b=>b.onclick=()=>{
    if (mode===b.dataset.mode) return;
    mode=b.dataset.mode;refreshWork();
  });
  for(const kind of kinds) {
    const b=document.createElement('button');
    b.textContent=kind;choices.append(b);
    b.onclick=()=>{
      if(category===kind)return;
      category=kind;
      // Each discipline has its own address, so it can be shared.
      history.replaceState(history.state,'',workHash());
      refreshWork();
      const top=scrollY+directory.getBoundingClientRect().top-$('.toolbar').offsetHeight-header.offsetHeight*(compact.matches?0:1);
      if(scrollY>top)window.scrollTo({top,behavior:'instant'});
      b.scrollIntoView({block:'nearest',inline:'center',behavior:isReduced()?'instant':'smooth'});
    };
  }

  // The rest of the home page. Its photographs wait until the cover has loaded.
  const find=id=>projects.find(p=>p.id===id);
  const picks=['stone','steelwall','ocean','mural'].map(find);
  const panels=[['canopy','50% 60%'],['palace','50% 60%'],['portrait','50% 40%'],['leaf','50% 40%'],['colour','50% 30%']];
  let furnished=false;
  function furnish(){
    if(furnished)return;
    furnished=true;
    $$('#home [data-photo]').forEach((el,i,all)=>{
      const name=el.dataset.photo,first=all.findIndex(o=>o.dataset.photo===name)===i;
      const alt=[...projects,...making.map(m=>({photos:m[2]}))].flatMap(p=>p.photos).find(p=>p[0]===name)[1];
      el.innerHTML=picture([name,first?alt:''],el.dataset.sizes);
    });
    $('#panels').innerHTML=panels.map(([id,pos])=>{
      const p=find(id);
      return `<a href="#work/${slug(p.kind)}" style="--pos:${pos}">${picture([p.photos[0][0],''],'(max-width:960px) 120vw, 60vw')}<strong>${p.kind}</strong></a>`;
    }).join('');
    fillGrid($('#picks'),picks);
  }
  // The page scroll raises the panels from the scaffold to the finished stage.
  const revealEl=$('#reveal'),lit=$('.lit',revealEl);
  let shown=-1;
  function syncReveal(){
    if($('#home').hidden)return;
    const box=revealEl.getBoundingClientRect(),room=box.height-innerHeight;
    let t=clamp((-box.top/Math.max(1,room)-.12)/.62);
    if(isReduced())t=t<.5?0:1;
    if(t===shown)return;
    shown=t;
    lit.style.clipPath=t===1?'none':panes(t,1);
  }

  // Carry one photograph from the page being left to the page being opened.
  let morphing=false;
  function carry(from,find,update){
    const box=from?.getBoundingClientRect();
    if(!box||box.bottom<0||box.top>innerHeight||isReduced()||activeVT||morphing||typeof document.startViewTransition!=='function'){update();return;}
    const source=(from.matches('img')?from:$('img',from)).currentSrc;
    let to;
    morphing=true;
    from.style.viewTransitionName='photo';
    doc.classList.add('vt-photo');
    const vt=document.startViewTransition(()=>{
      from.style.viewTransitionName='';
      update();
      to=find();
      if(!to)return;
      if(source&&to.matches('#frames picture'))to.style.background=`url("${source}") center / cover`;
      to.style.viewTransitionName='photo';
    });
    vt.ready.catch(()=>{});
    vt.finished.finally(()=>{
      if(to)to.style.viewTransitionName='';
      doc.classList.remove('vt-photo');
      morphing=false;
    });
  }

  function project(p) {
    if(!list.includes(p)){category='All work';if(ready)displayWork();else list=projects;}
    const nextList=list.length>1?list:projects;
    const next=nextList[(nextList.indexOf(p)+1)%nextList.length];
    const gateway=p.id==='mahakumbh';
    $('#project').innerHTML=`
      <a class="line-btn back" href="${workHash()}"><svg viewBox="0 0 24 24"><path d="m15 5-7 7 7 7"/></svg>${category}</a>
      <div class="lead ${gateway?'gateway':''}"><div><h1>${p.title}</h1><p class="kind">${p.kind}</p>
      ${gateway?'<p class="deva" lang="hi">महाकुंभ</p>':''}</div><p>${p.description}</p></div>
      <div id="frames"></div>
      <a class="next" href="${link(next)}"><span>Next project</span><strong>${next.title}</strong>${picture(next.photos[0],'(orientation:portrait) 120vh, 100vw')}</a>`;
    mountPhotos($('#frames'),p.photos);
    if(!isReduced()&&!morphing){
      const frame=$('#frames picture');
      frame.animate([{transform:'scale(1.035)'},{transform:'none'}],{duration:590,easing:'cubic-bezier(.22,1,.36,1)'});
    }
  }
  function studio() {
    if($('#making').children.length)return;
    for(const [title,copy,photos] of making) {
      const row=document.createElement('article');
      row.innerHTML=`<div><h2>${title}</h2><p>${copy}</p></div><div class="pair"></div>`;
      $('#making').append(row);
      mountPhotos($('.pair',row),photos);
    }
  }
  function contact() {
    if($('#numbers').children.length)return;
    const phones=['+91 91490 87019','+91 89795 06800'];
    $('#numbers').innerHTML=phones.map(phone=>{
      const digits=phone.replace(/\D/g,'');
      const chat='https://wa.me/'+digits+'?text='+encodeURIComponent('Hello, I would like to discuss a project.');
      return `<div class="phone"><a href="tel:+${digits}">${phone}</a>
      <div class="tail"><a class="action" href="${chat}" rel="noopener" target="_blank">WhatsApp</a><a class="action ghost" href="tel:+${digits}">Call</a>
      <button class="action ghost" data-copy="${phone}">Copy</button></div></div>`;
    }).join('')+'<a class="line-btn" href="https://www.instagram.com/abhinavcreations/" target="_blank" rel="noopener">@abhinavcreations</a>';
    mountPhotos($('#art'),[['contact-art','Cow and calf beneath a tree, sculptural relief']]);
    let timer;
    $$('[data-copy]').forEach(btn=>btn.onclick=async()=>{
      const note=$('#notice');
      try{await navigator.clipboard.writeText(btn.dataset.copy);note.textContent='Number copied';}
      catch{note.textContent=btn.dataset.copy;}
      clearTimeout(timer);timer=setTimeout(()=>note.textContent='',2400);
    });
  }

  const home=$('#home'),header=$('header'),dock=$('nav'),cover=$('#cover');
  let previous, returnPosition=0, ready=false;
  function catalogue(){
    if(ready)return;
    ready=true;
    displayWork();
  }
  function syncHeader(){
    if(home.hidden)return;
    document.body.classList.toggle('on-cover',cover.getBoundingClientRect().bottom>header.offsetHeight);
    syncReveal();
  }
  function system(){
    mountPhotos($('#sample-photo'),projects[3].photos);
    $('#sample-theme').onclick=()=>themeBtn.click();
    $('.swatches').innerHTML=['paper','ink','secondary','rule','accent'].map(token=>`<span><b style="background:var(--${token})"></b>${token}<small data-value="${token}"></small></span>`).join('');
    updateSwatches();
  }
  function route(restore=false){
    viewer?.close();
    const [page,id]=location.hash.slice(1).split('/');
    const item=page==='project'&&projects.find(p=>p.id===id);
    const key=item?'project':['work','studio','contact','system'].includes(page)?page:'home';
    const section=$('#'+key);
    if(key==='work'){
      const kind=kinds.find(k=>slug(k)===id)||'All work';
      if(kind!==category){category=kind;if(ready)displayWork();}
      catalogue();
    }
    if(key==='home'&&(restore||previous))furnish();
    $$('main>section').forEach(el=>el.hidden=el!==section);
    document.body.dataset.page=key;
    document.body.classList.toggle('on-cover',key==='home');
    $('#enquire').hidden=key==='contact'||key==='system';
    $$('[data-chat]').forEach(a=>a.href='https://wa.me/919149087019?text='+encodeURIComponent(item?
      `Hello, I saw ${item.title} on your website and would like to discuss a project.`:'Hello, I would like to discuss a project.'));
    $$('nav a').forEach(a=>{
      if(a.hash==='#'+(item?'work':key))a.setAttribute('aria-current','page');
      else a.removeAttribute('aria-current');
    });
    if(item)project(item);
    if(key==='studio')studio();
    if(key==='contact')contact();
    if(key==='system')system();
    document.title=key==='home'?'Abhinav Creations | Design, Art, Production':
      (item?item.title:key[0].toUpperCase()+key.slice(1))+' | Abhinav Creations';
    let y=restore&&history.state?.y||0;
    if(!restore&&previous==='project'&&key==='work')y=returnPosition;
    if(previous){
      section.tabIndex=-1;section.focus({preventScroll:true});
      if(!isReduced()&&!morphing&&previous!==key)section.animate([{opacity:.4,transform:'translateY(12px)'},{opacity:1,transform:'none'}],{duration:320,easing:'cubic-bezier(.22,1,.36,1)'});
    }
    window.scrollTo({top:y,behavior:previous===key&&!restore&&!item&&!isReduced()?'smooth':'instant'});
    syncHeader();
    previous=key;
  }
  history.scrollRestoration='manual';
  document.addEventListener('click',e=>{
    const a=e.target.closest('a[href^="#"]');
    if(!a||e.defaultPrevented||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||e.button)return;
    e.preventDefault();
    const current=location.hash;
    if(a.classList.contains('skip')){$('#content').focus();return;}
    if(!a.closest('#project'))returnPosition=a.closest('#directory')?scrollY:0;
    if(a.hash!==location.hash){
      history.replaceState({y:scrollY},'',location.href);
      history.pushState({},'',a.hash);
    }
    if(a.hash.startsWith('#project/')){
      carry(a.id==='feature'?null:$('picture,img',a),()=>$('#frames picture'),()=>route());
    }else if(a.matches('.back')){
      const opened='#directory a[href="'+current+'"]';
      carry($('#frames picture'),()=>{
        const target=$(opened);
        const box=target?.getBoundingClientRect();
        // Follow the last project viewed when it sits beyond the restored position.
        if(box&&returnPosition&&(box.bottom<header.offsetHeight||box.top>innerHeight))target.scrollIntoView({block:'center',behavior:'instant'});
        return $(opened+' :is(picture,img)');
      },()=>route());
    }else route();
  });
  addEventListener('scroll',syncHeader,{passive:true});
  addEventListener('resize',syncHeader);
  addEventListener('popstate',()=>route(true));
  $('#top').onclick=()=>window.scrollTo({top:0,behavior:isReduced()?'instant':'smooth'});
  // A reload, or a tab the phone has discarded, returns to the same place.
  const placeKey='ac-v8-place';
  addEventListener('pagehide',()=>{
    try {sessionStorage.setItem(placeKey,JSON.stringify({hash:location.hash,y:scrollY}));} catch {}
  });
  let resume=false;
  try {
    const place=JSON.parse(sessionStorage.getItem(placeKey));
    const type=performance.getEntriesByType('navigation')[0]?.type;
    resume=place?.y>0&&place.hash===location.hash&&['reload','back_forward'].includes(type);
    if(resume)history.replaceState({y:place.y},'');
  } catch {}
  route(resume);
  // Furnish below the cover once it has loaded, or at the first scroll.
  const later=()=>setTimeout(furnish,0);
  if(document.readyState==='complete')later();else addEventListener('load',later,{once:true});
  addEventListener('scroll',furnish,{once:true,passive:true});
  // The dock steps aside for the engraving at the end of each page.
  new IntersectionObserver(([e])=>dock.classList.toggle('away',e.isIntersecting),{threshold:.35}).observe($('.foot-monument'));
  if(!isReduced()&&previous==='home'){
    $('.scene h1').animate([{transform:'translateY(12%)',opacity:.5},{transform:'none',opacity:1}],{duration:650,easing:'cubic-bezier(.22,1,.36,1)'});
  }
})();
