/* ---- hero detector ----
   The portrait opens with boxes recorded from a real COCO-SSD run on that
   photo. Running it again loads the model and repeats it live. */
(function(){
  var $=function(id){return document.getElementById(id);};
  var cv=$('dmCanvas'); if(!cv) return;
  var ctx=cv.getContext('2d'), stage=$('dmStage'), vid=$('dmVideo'), portrait=$('heroImg'),
      elRun=$('dmRun'), elCam=$('dmCam'), elPick=$('dmPick'), elFile=$('dmFile'),
      elStatus=$('dmStatus'), elRead=$('dmRead');
  var FOUND='#f4511e', INK='#16130e';
  var SAVED=[{bbox:[19.3,131.8,500.5,511.6],class:'person',score:.708},
             {bbox:[6.7,1.5,141.7,201.8],class:'person',score:.504}];
  var img=null, model=null, busy=false, live=false, stream=null, lastT=0, fps=0;

  function status(t,err){ elStatus.textContent=t; elStatus.className='status'+(err?' err':''); }
  function drawBase(){
    var src=live&&vid.videoWidth?vid:img; if(!src) return;
    cv.width=live?vid.videoWidth:img.naturalWidth; cv.height=live?vid.videoHeight:img.naturalHeight;
    ctx.drawImage(src,0,0,cv.width,cv.height);
  }
  function drawBox(b,label,grow){
    var s=Math.max(1,cv.width/520), lw=3*s, x=Math.max(lw/2,b[0]), y=Math.max(lw/2,b[1]),
        w=Math.min(cv.width-lw/2-x,b[2]), h=Math.min(cv.height-lw/2-y,b[3]), per=2*(w+h);
    ctx.lineWidth=lw; ctx.strokeStyle=FOUND;
    ctx.setLineDash(grow<1?[per*grow,per]:[]);
    ctx.strokeRect(x,y,w,h); ctx.setLineDash([]);
    if(grow<1) return;
    ctx.font='600 '+17*s+'px "IBM Plex Sans",system-ui,sans-serif';
    var tw=ctx.measureText(label).width+16*s, th=27*s, ty=y-th<0?y-lw/2:y-th;
    ctx.fillStyle=FOUND; ctx.fillRect(x-lw/2,ty,tw,th);
    ctx.fillStyle=INK; ctx.fillText(label,x-lw/2+8*s,ty+19*s);
  }
  function drawPreds(ps,grow){
    drawBase(); ps.forEach(function(p){ drawBox(p.bbox,p.class+' '+p.score.toFixed(2),grow==null?1:grow); });
  }
  function summary(ps){
    if(!ps.length) return 'nothing above the 0.50 threshold';
    return ps.slice(0,6).map(function(p){return p.class+' '+p.score.toFixed(2);}).join(', ');
  }

  /* --- small IoU tracker: greedy matching, short memory through occlusion --- */
  var tracks=[], nextId=1, MAX_AGE=14, IOU_MIN=.24, TRAIL=30;
  function mid(b){ return [b[0]+b[2]/2,b[1]+b[3]/2]; }
  function iou(a,b){
    var w=Math.max(0,Math.min(a[0]+a[2],b[0]+b[2])-Math.max(a[0],b[0])),
        h=Math.max(0,Math.min(a[1]+a[3],b[1]+b[3])-Math.max(a[1],b[1])), i=w*h, u=a[2]*a[3]+b[2]*b[3]-i;
    return u>0?i/u:0;
  }
  function track(ps){
    tracks.forEach(function(t){t.matched=false;});
    ps.forEach(function(p){
      var best=null, bs=IOU_MIN;
      tracks.forEach(function(t){
        if(t.matched||t.cls!==p.class) return;
        var s=iou(t.bbox,p.bbox); if(s>bs){bs=s;best=t;}
      });
      if(best){
        best.bbox=p.bbox; best.score=p.score; best.matched=true; best.age=0; best.hits++;
        best.trail.push(mid(p.bbox)); if(best.trail.length>TRAIL) best.trail.shift();
      } else tracks.push({id:nextId++,cls:p.class,bbox:p.bbox,score:p.score,matched:true,age:0,hits:1,trail:[mid(p.bbox)]});
    });
    tracks=tracks.filter(function(t){ if(!t.matched) t.age++; return t.age<=MAX_AGE; });
    return tracks.filter(function(t){ return t.hits>2&&t.age<=2; });
  }
  function drawTracks(ts){
    var s=Math.max(1,cv.width/520);
    ts.forEach(function(t){
      ctx.strokeStyle=FOUND;
      for(var i=1;i<t.trail.length;i++){
        ctx.globalAlpha=.08+.6*i/t.trail.length; ctx.lineWidth=Math.max(1,3*s*i/t.trail.length);
        ctx.beginPath(); ctx.moveTo(t.trail[i-1][0],t.trail[i-1][1]); ctx.lineTo(t.trail[i][0],t.trail[i][1]); ctx.stroke();
      }
      ctx.globalAlpha=t.age>0?.45:1;
      drawBox(t.bbox,'#'+t.id+' '+t.cls+' '+t.score.toFixed(2),1);
      ctx.globalAlpha=1;
    });
  }

  /* --- model --- */
  var libs=null;
  /* the default COCO-SSD model, fetched through a counter so a slow
     connection shows progress instead of looking frozen */
  var COCO='https://storage.googleapis.com/tfjs-models/savedmodel/ssdlite_mobilenet_v2/model.json', SIZE=18034528, got=0;
  function counted(u,o){
    return fetch(u,o).then(function(r){
      if(!r.ok||!r.body||!/shard/.test(u)) return r;
      var rd=r.body.getReader();
      return new Response(new ReadableStream({pull:function(c){ return rd.read().then(function(x){
        if(x.done){ c.close(); return; }
        got+=x.value.length; c.enqueue(x.value);
        elRead.textContent=got<SIZE?Math.floor(got/1e6)+' of 18 MB':'starting';
      }); }}),{status:r.status,headers:r.headers});
    });
  }
  function getModel(){
    if(model) return Promise.resolve(model);
    status('Loading the detector, 18 MB the first time.');
    libs=libs||loadOnce(TFJS).then(function(){
      return loadOnce('https://cdn.jsdelivr.net/npm/@tensorflow-models/coco-ssd@2.2.3/dist/coco-ssd.min.js'); });
    return libs.then(function(){ return cocoSsd.load({modelUrl:tf.io.http(COCO,{fetchFunc:counted})}); }).then(function(m){ model=m; return m; });
  }
  function backend(){ try{ return tf.getBackend(); }catch(e){ return ''; } }
  function fail(){ libs=null; got=0; status('The model could not load. It comes from a public CDN, so a blocked network will stop it.'+(img&&img.src===portrait.src?' The boxes shown are from a saved run.':''),true); }

  function useImage(src,name){
    stopCam();
    var n=new Image();
    n.onload=function(){ img=n; elRead.textContent=''; drawBase(); runStill(name); };
    n.onerror=function(){ status('That file could not be read as an image.',true); };
    n.src=src;
  }
  function runStill(name){
    if(busy||live||!img) return; busy=true; elRun.disabled=true;
    getModel().then(function(m){
      status('Looking…');
      var t0=performance.now();
      return m.detect(img).then(function(ps){
        var ms=Math.round(performance.now()-t0);
        drawPreds(ps);
        status((ps.length===1?'1 object':ps.length+' objects')+' found, just now, on your device.');
        elRead.textContent=summary(ps)+' | '+ms+' ms, '+backend();
      });
    }).catch(fail).then(function(){ busy=false; elRun.disabled=false; });
  }

  /* --- camera --- */
  function loop(){
    if(!live) return;
    var t0=performance.now();
    model.detect(vid).then(function(ps){
      if(!live) return;
      var now=performance.now(), ms=Math.round(now-t0);
      if(lastT) fps=fps?fps*.8+200/(now-lastT):1000/(now-lastT);
      lastT=now;
      var ts=track(ps); drawBase(); drawTracks(ts);
      elRead.textContent=ts.length+' tracked | '+ms+' ms, '+(fps?fps.toFixed(1):'0')+' fps, '+backend();
      requestAnimationFrame(loop);
    }).catch(function(){ stopCam(); fail(); });
  }
  function stopCam(){
    var was=live; live=false; fps=0; lastT=0; tracks=[]; nextId=1;
    if(stream){ stream.getTracks().forEach(function(t){t.stop();}); stream=null; }
    elCam.textContent='Use camera'; elRun.disabled=false;
    return was;
  }
  function startCam(){
    if(live){ stopCam(); elRead.textContent=''; drawBase(); status('Camera off.'); return; }
    if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia){ status('This browser has no camera access.',true); return; }
    getModel().then(function(){
      status('Waiting for camera permission.');
      return navigator.mediaDevices.getUserMedia({video:{facingMode:'user',width:{ideal:640}},audio:false});
    }).then(function(s){
      stream=s; vid.srcObject=s;
      vid.onloadedmetadata=function(){
        vid.play(); live=true; elCam.textContent='Stop camera'; elRun.disabled=true;
        status('Live. Each object keeps its number between frames. Nothing leaves your device.');
        loop();
      };
    }).catch(function(e){
      if(e&&(e.name==='NotAllowedError'||e.name==='SecurityError')) status('Camera permission was not given.',true);
      else if(e&&e.name==='NotFoundError') status('No camera was found on this device.',true);
      else fail();
    });
  }
  function readFile(f){
    if(!f||!/^image\//.test(f.type)) return;
    if(f.size>12*1024*1024){ status('That image is over 12 MB. Try a smaller one.',true); return; }
    var r=new FileReader(); r.onload=function(e){ useImage(e.target.result); }; r.readAsDataURL(f);
  }
  elRun.addEventListener('click',runStill);
  elCam.addEventListener('click',startCam);
  elPick.addEventListener('click',function(){ elFile.click(); });
  elFile.addEventListener('change',function(){ readFile(elFile.files[0]); elFile.value=''; });
  ['dragenter','dragover'].forEach(function(t){ stage.addEventListener(t,function(e){ e.preventDefault(); stage.classList.add('over'); }); });
  ['dragleave','drop'].forEach(function(t){ stage.addEventListener(t,function(e){ e.preventDefault(); stage.classList.remove('over'); }); });
  stage.addEventListener('drop',function(e){ readFile(e.dataTransfer&&e.dataTransfer.files[0]); });
  window.addEventListener('pagehide',stopCam);

  function open(){
    img=new Image();
    img.onload=function(){
      drawPreds(SAVED);
      var still=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if(still||document.hidden) return;
      var t0=null;
      requestAnimationFrame(function step(t){
        if(busy||live) return;
        t0=t0||t; var k=Math.min(1,(t-t0)/900);
        drawPreds(SAVED,1-Math.pow(1-k,3)); if(k<1) requestAnimationFrame(step);
      });
    };
    img.src=portrait.src;
  }
  if(document.fonts&&document.fonts.load) document.fonts.load('600 17px "IBM Plex Sans"').then(open,open); else open();
})();

/* ---- i-Brick wall test ----
   Recorded controlled wetting test, one instrumented wall, 4 April 2026,
   4,054 readings, downsampled as published on the i-Brick page.
   [minute, room humidity (measured), wall-surface humidity (modelled)] */
(function(){
  var svg=document.getElementById('wall'); if(!svg) return;
  var D=/*DATA*/[[0,51.8,58.5],[3,49.3,55.6],[6,49,55.3],[9,49.3,55.6],[11,49.4,55.7],[14,49.7,56.1],[17,49.9,56.3],[20,50,56.4],[23,50.1,56.5],[26,50.1,56.5],[28,50.2,56.6],[31,50.2,56.7],[34,50.2,56.7],[37,50.2,56.6],[40,50.2,56.6],[43,50.2,56.6],[45,50.3,56.8],[48,50.2,56.6],[51,50.2,56.6],[54,50.2,56.7],[57,50.3,56.8],[60,50.3,56.8],[62,50.3,56.8],[65,50.4,56.9],[68,50.4,56.9],[71,50.3,56.8],[74,50.4,56.9],[77,50.3,56.8],[79,50.3,56.8],[82,50.3,56.8],[85,50.3,56.8],[88,50.4,56.9],[91,50.5,57],[94,50.5,57],[96,50.5,57],[99,50.6,57.1],[102,50.7,57.2],[105,50.8,57.3],[108,50.9,57.4],[111,51,57.6],[113,51.1,57.7],[116,51.1,57.7],[119,51.2,57.8],[120,71.8,81],[122,99.9,100],[125,100,100],[128,100,100],[130,100,100],[133,100,100],[136,100,100],[139,100,100],[142,100,100],[145,100,100],[147,100,100],[150,100,100],[153,100,100],[156,100,100],[159,100,100],[162,100,100],[164,100,100],[167,100,100],[170,100,100],[173,100,100],[176,100,100],[179,100,100],[181,100,100],[184,100,100],[187,100,100],[190,100,100],[193,100,100],[196,100,100],[198,100,100],[201,100,100],[204,100,100],[207,100,100],[210,100,100],[213,99.2,100],[215,98.3,100],[218,97,100],[221,95.8,100],[224,93.6,100],[227,90.5,100],[230,89,100],[232,89.2,100],[235,88.6,100],[238,84.4,95.2],[241,78.3,88.4],[244,76.6,86.4],[247,80.3,90.6],[249,78.1,88.2],[252,79.7,90],[255,80.4,90.7],[258,76.5,86.3],[261,77,86.9],[264,77.2,87.1],[266,76.8,86.7],[269,77,86.9],[272,74.9,84.5],[275,71.8,81],[278,73.2,82.6],[281,72.3,81.6],[283,70.7,79.8],[286,69.2,78.1],[289,67.6,76.3],[292,66.2,74.7],[295,65.1,73.5],[298,63.8,72],[300,63.2,71.3],[303,62.2,70.2],[306,61.6,69.5],[309,61.8,69.7],[312,61.1,69],[315,60.4,68.2],[317,60.1,67.8],[320,59,66.6],[323,59.9,67.6],[326,59.1,66.7],[329,58.3,65.8],[332,58,65.4],[334,56.9,64.2],[337,56.6,63.9]];
  var now=document.getElementById('wallNow'), at=document.getElementById('wallAt'), playB=document.getElementById('wallPlay'), KEY=D.findIndex(function(d){return d[0]===120;}), shown=KEY, raf=0, clip, NS='http://www.w3.org/2000/svg', LIMIT=80, geo=null;
  function el(n,a,t,into){ var e=document.createElementNS(NS,n); for(var k in a) e.setAttribute(k,a[k]); if(t!=null) e.textContent=t; (into||svg).appendChild(e); return e; }
  function path(i){ return D.map(function(d,j){ return (j?'L':'M')+geo.x(d[0]).toFixed(1)+' '+geo.y(d[i]).toFixed(1); }).join(''); }
  function hm(m){ return Math.floor(m/60)+' h '+('0'+m%60).slice(-2)+' min'; }
  function draw(){
    var W=svg.clientWidth, H=svg.clientHeight; if(!W) return;
    var small=W<520, L=44, R=small?10:16, T=22, B=30, max=D[D.length-1][0];
    geo={x:function(m){return L+(W-L-R)*m/max;}, y:function(v){return T+(H-T-B)*(100-v)/55;}, L:L, R:R, W:W, max:max};
    svg.textContent=''; svg.setAttribute('viewBox','0 0 '+W+' '+H);
    [60,80,100].forEach(function(v){
      el('line',{x1:L,x2:W-R,y1:geo.y(v),y2:geo.y(v),style:'stroke:var(--line)'});
      el('text',{x:L-8,y:geo.y(v)+5,'text-anchor':'end'},v+'%');
    });
    for(var h=0;h<=5;h++) el('text',{x:geo.x(h*60),y:H-6,'text-anchor':h?'middle':'start'},h?h+' h':'Start');
    /* everything that was measured sits in one group, so a replay can uncover it */
    clip=el('rect',{x:0,y:0,width:W,height:H},null,el('clipPath',{id:'wallClip'}));
    var data=el('g',{'clip-path':'url(#wallClip)'});
    /* the part of the wall curve above the limit */
    var over=D.filter(function(d){return d[2]>=LIMIT;});
    el('path',{d:'M'+geo.x(over[0][0])+' '+geo.y(LIMIT)+over.map(function(d){return 'L'+geo.x(d[0]).toFixed(1)+' '+geo.y(d[2]).toFixed(1);}).join('')+'L'+geo.x(over[over.length-1][0])+' '+geo.y(LIMIT)+'Z',style:'fill:var(--found);opacity:.9'},null,data);
    el('line',{x1:L,x2:W-R,y1:geo.y(LIMIT),y2:geo.y(LIMIT),'stroke-dasharray':'6 5',style:'stroke:var(--ink);stroke-width:1.5'});
    el('path',{d:path(1),fill:'none',style:'stroke:var(--muted);stroke-width:2'},null,data);
    el('path',{d:path(2),fill:'none',style:'stroke:var(--link);stroke-width:3.5;stroke-linejoin:round'},null,data);
    el('text',{x:geo.x(4),y:geo.y(80)-9,style:'fill:var(--ink)'},small?'Mould limit':'Mould limit, 80% at the surface');
    el('text',{x:geo.x(20),y:geo.y(57)-9,'class':'lab',style:'fill:var(--link)'},'Wall surface');
    el('text',{x:geo.x(20),y:geo.y(50)+22,'class':'lab'},'Room air');
    var mx=geo.x(168);
    el('text',{x:mx,y:geo.y(90)+5,'text-anchor':'middle','class':'lab',style:'fill:var(--on-found)'},small?'Over limit':'Wall over the limit',data);
    mark(shown);
  }
  var cur=[];
  function mark(i){
    shown=i; cur.forEach(function(e){e.remove();}); var d=D[i], x=geo.x(d[0]);
    cur=[el('line',{x1:x,x2:x,y1:geo.y(100),y2:geo.y(45),style:'stroke:var(--ink);stroke-width:1'}),
         el('circle',{cx:x,cy:geo.y(d[1]),r:5,style:'fill:var(--bg);stroke:var(--muted);stroke-width:2.5'}),
         el('circle',{cx:x,cy:geo.y(d[2]),r:6,style:'fill:var(--link);stroke:var(--bg);stroke-width:2'})];
    now.textContent='At '+hm(d[0])+': room '+Math.round(d[1])+'%, wall surface '+Math.round(d[2])+'%'+(d[2]>=LIMIT?', over the limit.':'.');
    at.value=i; at.setAttribute('aria-valuetext',now.textContent);
  }
  /* five and a half hours in five seconds, then back to the moment that matters */
  function stop(){ cancelAnimationFrame(raf); raf=0; clip.setAttribute('width',geo.W); playB.textContent='Replay the test'; }
  function play(){
    var t0=null; playB.textContent='Stop';
    raf=requestAnimationFrame(function f(t){
      t0=t0||t; var m=(t-t0)/5000*geo.max, i=0;
      if(m>=geo.max){ stop(); mark(KEY); return; }
      while(i<D.length-1&&D[i+1][0]<=m) i++;
      mark(i); clip.setAttribute('width',geo.x(m)); raf=requestAnimationFrame(f);
    });
  }
  at.max=D.length-1; at.closest('.scrub').hidden=false;
  at.addEventListener('input',function(){ var v=+at.value; if(raf) stop(); mark(v); });
  playB.addEventListener('click',function(){ if(raf) stop(); else play(); });
  svg.addEventListener('pointermove',function(e){
    if(raf) return;
    var m=(e.clientX-svg.getBoundingClientRect().left-geo.L)/(geo.W-geo.L-geo.R)*geo.max, b=0;
    D.forEach(function(d,i){ if(Math.abs(d[0]-m)<Math.abs(D[b][0]-m)) b=i; });
    mark(b);
  });
  if(window.ResizeObserver) new ResizeObserver(draw).observe(svg); else window.addEventListener('resize',draw);
  draw(); onSeen(svg,function(){ if(!calm()&&!raf) play(); });
})();

/* ---- navigation, citations, print ---- */
(function(){
  var menu=document.querySelector('.menu');
  if(menu){
    menu.addEventListener('click',function(e){ if(e.target.closest('nav a')) menu.open=false; });
    document.addEventListener('click',function(e){ if(!menu.contains(e.target)) menu.open=false; });
    document.addEventListener('keydown',function(e){ if(e.key==='Escape'&&menu.open){ menu.open=false; menu.querySelector('summary').focus(); } });
  }
  var links=[].slice.call(document.querySelectorAll('.links a')), raf=0;
  var secs=links.map(function(a){ return document.querySelector(a.getAttribute('href')); });
  function here(){
    raf=0; var on=-1;
    secs.forEach(function(s,i){ if(s&&s.getBoundingClientRect().top<=140) on=i; });
    if(innerHeight+scrollY>=document.documentElement.scrollHeight-4) on=secs.length-1;
    links.forEach(function(a,i){ if(i===on) a.setAttribute('aria-current','location'); else a.removeAttribute('aria-current'); });
  }
  addEventListener('scroll',function(){ if(!raf) raf=requestAnimationFrame(here); },{passive:true}); here();
  addEventListener('beforeprint',function(){ [].forEach.call(document.querySelectorAll('details.pilot'),function(d){ d.open=true; }); });

  var BIB={
    p2025:'@inproceedings{athilakshmi2025densenet,\n  author    = {R. Athilakshmi and Lakshmi Gnaneswara Prasadu Indugapalli and Anusuri Bhuvan Sai and M. Chandra Kiran Teja},\n  title     = {DenseNet-Transformer Model: A Hybrid Architecture for Improved Human Action Recognition in Videos},\n  booktitle = {IEEE International Conference on Advances in Electrical, Computing, Communications and Sustainable Technologies (ICAECT)},\n  year      = {2025},\n  doi       = {10.1109/ICAECT63952.2025.10958937}\n}',
    p2024:'@inproceedings{athilakshmi2024lrcn,\n  author    = {R. Athilakshmi and Chandra Kiran Teja Muddangula and Venkatesh Tummala and Pulavarthi Sri Chandan Sainagakrishna and Sri Chaitanya Kota and V. Jothi Prasad},\n  title     = {Action Recognition for Intelligent Surveillance System using LRCN with attention mechanisms},\n  booktitle = {IEEE International Conference on Advances in Electrical, Computing, Communications and Sustainable Technologies (ICAECT)},\n  year      = {2024},\n  doi       = {10.1109/ICAECT60202.2024.10469119}\n}',
    p2023:'@inproceedings{athilakshmi2023yolonas,\n  author    = {R. Athilakshmi and Pulavarthi Sri Chandan Sainagakrishna and Srinath Kota and M. Chandra Kiran Teja and Tummala Venkatesh and V. Jothi Prasad},\n  title     = {Enhancing Real-Time Human Tracking using YOLONAS-DeepSort Fusion Models},\n  booktitle = {IEEE International Conference on Electronics, Communication and Aerospace Technology (ICECA)},\n  year      = {2023},\n  doi       = {10.1109/ICECA58529.2023.10394864}\n}'
  };
  function copy(b,t,done){
    var old=b.textContent;
    function say(m){ b.textContent=m; setTimeout(function(){ b.textContent=old; },1800); }
    if(b.textContent===done) return;
    if(navigator.clipboard&&navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(function(){ say(done); },function(){ say('Copy failed'); });
    else say('Copy failed');
  }
  [].forEach.call(document.querySelectorAll('.cite'),function(b){ b.addEventListener('click',function(){ copy(b,BIB[b.dataset.bib],'Copied'); }); });
  var cm=document.getElementById('copyMail'); if(cm) cm.addEventListener('click',function(){ copy(cm,'chandrakiranteja@gmail.com','Copied'); });

  /* "What are you hiring for?" is a plain list of sections until this makes it tabs */
  var box=document.querySelector('.fit-tabs');
  if(box){
    var tabs=[].slice.call(box.children), panels=tabs.map(function(t){ return document.querySelector(t.getAttribute('href')); });
    box.setAttribute('role','tablist'); box.setAttribute('aria-label','Type of role'); document.querySelector('.fit-in').classList.add('on');
    var pick=function(i,focus){
      tabs.forEach(function(t,j){ t.setAttribute('aria-selected',j===i); t.tabIndex=j===i?0:-1; panels[j].hidden=j!==i; });
      if(focus) tabs[i].focus();
    };
    tabs.forEach(function(t,i){
      t.setAttribute('role','tab'); t.setAttribute('aria-controls',panels[i].id); panels[i].setAttribute('role','tabpanel');
      t.addEventListener('click',function(e){ e.preventDefault(); pick(i); });
      t.addEventListener('keydown',function(e){
        var n={ArrowDown:i+1,ArrowRight:i+1,ArrowUp:i-1,ArrowLeft:i-1,Home:0,End:tabs.length-1}[e.key];
        if(n!=null){ e.preventDefault(); pick((n+tabs.length)%tabs.length,true); }
        else if(e.key===' '||e.key==='Enter'){ e.preventDefault(); pick(i); }
      });
    });
    pick(0);
  }
})();
