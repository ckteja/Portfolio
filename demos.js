/* Interactive figures, shared by the homepage and the case studies. Each one
   starts only if its container is on the page. Nothing is downloaded until a
   visitor asks for it, and nothing they show the camera leaves the device. */

/* one <script> per address, however many figures ask for it */
window.loadOnce=(function(){
  var got={};
  return function(src){
    return got[src]=got[src]||new Promise(function(ok,no){
      var s=document.createElement('script'); s.src=src; s.onload=ok;
      s.onerror=function(){ delete got[src]; s.remove(); no(new Error('cdn')); };
      document.head.appendChild(s);
    });
  };
})();
window.TFJS='https://cdn.jsdelivr.net/npm/@tensorflow/tfjs@4.22.0/dist/tf.min.js';
window.calm=function(){ return matchMedia('(prefers-reduced-motion: reduce)').matches; };
/* run fn the first time el is properly in view */
window.onSeen=function(el,fn){
  if(!window.IntersectionObserver) return;
  var o=new IntersectionObserver(function(es){ if(es[0].isIntersecting){ o.disconnect(); fn(); } },{threshold:.6});
  o.observe(el);
};

/* ---- teach it a new object ----
   A frozen MobileNet turns every picture into 256 numbers. Five examples are
   averaged into one "what this looks like" vector, and each object on the
   shelf is scored by cosine similarity to it. That is the real calculation:
   the scores on screen are never scripted. The opening scores are a saved
   run of the same code. */
(function(){
  var root=document.querySelector('[data-demo="teach"]'); if(!root) return;
  var NET='https://storage.googleapis.com/tfjs-models/tfjs/mobilenet_v1_0.25_224/model.json', MATCH=.84;
  var NAMES={mug:['mug','mugs'],plant:['plant','plants'],bottle:['bottle','bottles']};

  /* --- drawings: each stands on (0,0) --- */
  function g(x,y,s,r,inner){ return '<g transform="translate('+x+' '+y+') rotate('+r+') scale('+s+')">'+inner+'</g>'; }
  var ART={
    mug:function(c,d){ return '<path d="M34 -62c30 -4 34 44 -1 44" fill="none" stroke="'+d+'" stroke-width="10"/><path d="M-38 -78V-10q0 10 10 10h56q10 0 10 -10V-78z" fill="'+c+'"/><path d="M12 -78V0h16q10 0 10 -10V-78z" fill="'+d+'"/><ellipse cy="-78" rx="38" ry="9" fill="#fff" stroke="'+d+'" stroke-width="3"/><ellipse cy="-77" rx="30" ry="5.5" fill="#5a3420"/>'; },
    plant:function(c,d){ return '<path d="M-30 0l-12 -62h84l-12 62z" fill="'+c+'"/><path d="M10 0l6 -62h26l-12 62z" fill="'+d+'"/><g fill="#2f7a55"><path d="M-2 -60c-44 -14 -58 -54 -48 -86 34 12 52 44 48 86z"/><path d="M0 -60c-6 -52 10 -92 34 -112 16 44 2 88 -34 112z" fill="#3c9468"/><path d="M2 -60c22 -34 50 -44 78 -40 -8 30 -38 46 -78 40z"/></g>'; },
    bottle:function(c,d){ return '<path d="M-28 0V-110q0 -22 16 -34V-176h24v32q16 12 16 34V0z" fill="'+c+'"/><path d="M6 0V-176h6v32q16 12 16 34V0z" fill="'+d+'"/><rect x="-28" y="-90" width="56" height="44" fill="#fff"/>'; }
  };
  /* body, shade, backdrop */
  var PAL=[['#5f6473','#474b58','#e4e6eb'],['#fff','#cdd0d8','#b9bcc6'],['#11131c','#000','#dfe1e6'],['#9a9fae','#7b8090','#f4f4f5'],['#e4e6eb','#cfd2da','#3b3f4d']];
  var POSE={mug:[[80,96,.92,0],[78,98,.8,-9],[78,100,1.02,0],[76,92,.68,7],[76,102,.98,0]],
            bottle:[[80,104,.54,0],[80,104,.48,-8],[80,107,.57,0],[80,102,.42,7],[80,106,.55,0]],
            plant:[[74,104,.54,0],[74,104,.46,-7],[72,107,.57,0],[76,100,.42,6],[73,106,.55,0]]};
  var SVG='<svg xmlns="http://www.w3.org/2000/svg" ';
  function tile(k,i){
    var p=PAL[i], q=POSE[k][i];
    return SVG+'viewBox="0 0 160 112" width="320" height="224" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="160" height="112" fill="'+p[2]+'"/><ellipse cx="'+q[0]+'" cy="'+q[1]+'" rx="42" ry="5" opacity=".16"/>'+g(q[0],q[1],q[2],q[3],ART[k](p[0],p[1]))+'</svg>';
  }
  /* kind, x, y, scale, palette; or kind, x, y, w, h for the two decoys */
  var OBJ=[['books',36,48,122,178],['bottle',205,222,.78,0],['mug',300,222,1.1,3],['plant',500,222,.95,1],
           ['bottle',80,446,1,2],['bowl',133,376,164,74],['plant',362,446,.62,4],['mug',500,446,1.45,2]];
  var EXT={mug:[-44,-93,113,96],bottle:[-34,-182,68,186],plant:[-54,-178,136,182]};
  function boxOf(o){ var e=EXT[o[0]], s=o[3]; return e?[o[1]+e[0]*s,o[2]+e[1]*s,e[2]*s,e[3]*s]:o.slice(1); }
  function scene(){
    var o=SVG+'viewBox="0 0 640 500" width="1280" height="1000" role="img" aria-label="Two kitchen shelves with books, a bowl, two mugs, two plants and two bottles."><rect width="640" height="500" fill="#f6f6f7"/><path d="M420 0h220v500H300z" fill="#ededf0"/><rect y="222" width="640" height="16" fill="#c9ccd4"/><rect y="238" width="640" height="10" fill="#aaaeb9"/><rect y="446" width="640" height="16" fill="#c9ccd4"/><rect y="462" width="640" height="38" fill="#aaaeb9"/>';
    [[40,30,150,'#3b3f4d'],[72,24,168,'#9a9fae'],[98,34,142,'#cfd2da'],[134,22,160,'#11131c']].forEach(function(b){
      o+='<rect x="'+b[0]+'" y="'+(222-b[2])+'" width="'+b[1]+'" height="'+b[2]+'" fill="'+b[3]+'"/><rect x="'+b[0]+'" y="'+(240-b[2])+'" width="'+b[1]+'" height="7" fill="#fff" opacity=".55"/>'; });
    o+='<path d="M141 384h148q-8 62 -48 62h-52q-40 0 -48 -62z" fill="#fff"/><path d="M229 446h12q40 0 48 -62h-34q0 44 -26 62z" fill="#d9dbe1"/>';
    OBJ.forEach(function(k){ if(ART[k[0]]) o+='<ellipse cx="'+k[1]+'" cy="'+(k[2]-1)+'" rx="'+44*k[3]+'" ry="5" opacity=".13"/>'+g(k[1],k[2],k[3],0,ART[k[0]](PAL[k[4]][0],PAL[k[4]][1])); });
    return o+'</svg>';
  }

  /* --- markup --- */
  root.innerHTML=
    '<div class="panel tint">'+
      '<div class="lab-bar"><fieldset class="seg"><legend class="sr-only">Object to teach the model</legend>'+
        ['mug','plant','bottle'].map(function(k,i){ return '<label><input type="radio" name="teach" value="'+k+'"'+(i?'':' checked')+'><span>'+k.charAt(0).toUpperCase()+k.slice(1)+'</span></label>'; }).join('')+
      '</fieldset><button class="btn solid" type="button" data-a="run">Teach it live</button><button class="btn" type="button" data-a="cam">Use my own object</button></div>'+
      '<div class="teach"><div class="given"></div><div class="scene"><div class="shelf"></div><video playsinline muted hidden></video><div class="marks" aria-hidden="true"></div></div></div>'+
      '<div class="cam-bar" hidden><label class="name">Name it <input type="text" maxlength="20" value="my object" autocomplete="off"></label><button class="btn solid" type="button" data-a="snap">Capture my object</button><button class="btn" type="button" data-a="stop">Back to the shelf</button></div>'+
      '<p class="lab-out" role="status"></p>'+
    '</div>';
  function q(s){ return root.querySelector(s); }
  var given=q('.given'), shelf=q('.shelf'), marks=q('.marks'), vid=q('video'), out=q('.lab-out'),
      runB=q('[data-a=run]'), camB=q('[data-a=cam]'), snapB=q('[data-a=snap]'), camBar=q('.cam-bar'), nameI=q('.name input'), seg=q('.seg');
  shelf.innerHTML=scene();
  function kind(){ return q('.seg input:checked').value; }
  function say(t){ out.textContent=t; }

  var SAVED={mug:[.72,.8,.97,.72,.72,.74,.74,.94],plant:[.61,.71,.69,.97,.71,.75,.97,.64],bottle:[.81,.92,.7,.76,.94,.72,.76,.66]};
  function tiles(k){ given.innerHTML=''; for(var i=0;i<5;i++) given.insertAdjacentHTML('beforeend','<div>'+tile(k,i)+'</div>'); }
  function mark(i,score,k){
    var b=boxOf(OBJ[i]), hit=score>=MATCH, d=document.createElement('div'), s=document.createElement('span');
    d.className='box'+(hit?'':' no'); d.style.cssText='left:'+b[0]/6.4+'%;top:'+b[1]/5+'%;width:'+b[2]/6.4+'%;height:'+b[3]/5+'%';
    s.textContent=(hit?k+' ':'')+score.toFixed(2); d.appendChild(s); marks.appendChild(d); return hit;
  }
  function saved(k){ tiles(k); marks.textContent=''; SAVED[k].forEach(function(s,i){ mark(i,s,k); }); }

  /* --- model --- */
  var net=null, pct=0, regions=null, busy=false;
  function getNet(){
    if(net) return Promise.resolve(net);
    say('Loading a small image model, about 3 MB.');
    return loadOnce(TFJS).then(function(){ return tf.loadLayersModel(NET,{onProgress:function(f){ var h=Math.floor(f*4)*25; if(h&&h!==pct){ pct=h; say('Loading a small image model, about 3 MB: '+h+'%.'); } }}); }).then(function(m){
      net=tf.model({inputs:m.inputs,outputs:m.getLayer('conv_pw_13_relu').output}); return net; });
  }
  function embed(src){
    var t=tf.tidy(function(){
      var v=net.predict(tf.browser.fromPixels(src).toFloat().div(127.5).sub(1).expandDims()).mean([1,2]).squeeze();
      return v.div(v.norm()); });
    return t.data().then(function(d){ t.dispose(); return d; });
  }
  function mean(vs){ var m=new Float32Array(vs[0].length), n=0; vs.forEach(function(v){ for(var i=0;i<v.length;i++) m[i]+=v[i]/vs.length; });
    m.forEach(function(x){ n+=x*x; }); n=Math.sqrt(n); return m.map(function(x){ return x/n; }); }
  function dot(a,b){ var s=0; for(var i=0;i<a.length;i++) s+=a[i]*b[i]; return s; }
  function pic(svg){ return new Promise(function(ok,no){ var i=new Image(); i.onload=function(){ok(i);}; i.onerror=no; i.src='data:image/svg+xml,'+encodeURIComponent(svg); }); }
  function crop(im,x,y,w,h,flip){
    var c=document.createElement('canvas'), k=c.getContext('2d'); c.width=c.height=224;
    if(flip){ k.translate(224,0); k.scale(-1,1); } k.drawImage(im,x,y,w,h,0,0,224,224); return c;
  }
  function getRegions(){
    if(regions) return Promise.resolve(regions);
    return pic(scene()).then(function(im){
      return regions=OBJ.map(function(o){ var b=boxOf(o), m=Math.max(b[2],b[3])*1.12,
        x=Math.max(0,Math.min(640-m,b[0]+b[2]/2-m/2)), y=Math.max(0,Math.min(500-m,b[1]+b[3]/2-m/2)); return crop(im,2*x,2*y,2*m,2*m); }); });
  }
  function pause(ms){ return new Promise(function(r){ setTimeout(r,calm()?0:ms); }); }
  function cannot(){ say('The model could not load. It comes from a public CDN, so a blocked network will stop it. The scores shown are from a saved run.'); }

  function teach(){
    if(busy) return; busy=true; runB.disabled=camB.disabled=seg.disabled=true;
    var k=kind(), work=0, t0, seen=[];
    tiles(k); marks.textContent='';
    getNet().then(getRegions).then(async function(rs){
      say('Studying five examples of a '+k+'.');
      for(var i=0;i<5;i++){
        var im=await pic(tile(k,i)), c=crop(im,48,0,224,224);
        t0=performance.now(); seen.push(await embed(c)); work+=performance.now()-t0;
        given.children[i].className='seen'; await pause(130);
      }
      var proto=mean(seen), n=0;
      say('Looking for it on the shelf.');
      for(i=0;i<rs.length;i++){
        t0=performance.now(); var v=await embed(rs[i]); work+=performance.now()-t0;
        if(mark(i,dot(v,proto),k)) n++; await pause(90);
      }
      say('Learned “'+k+'” from five pictures and found '+n+' '+NAMES[k][n===1?0:1]+', using '+Math.round(work)+' ms of model time on your device.');
      runB.textContent='Teach it again';
    }).catch(function(){ saved(k); cannot(); }).then(function(){ busy=false; runB.disabled=camB.disabled=seg.disabled=false; });
  }

  /* --- camera: the same frozen model, plus a small head trained on the spot --- */
  var stream=null, mirror=true, step=0, yes=[], not=[], head=null, avg=0, N=10;
  function shot(){ var w=vid.videoWidth, h=vid.videoHeight, m=Math.min(w,h); return crop(vid,(w-m)/2,(h-m)/2,m,m,mirror); }
  var STEPS=[['Capture my object','Hold it up so it fills the square, then capture. Turn it a little while it counts.'],
             ['Capture without it','Good. Now move the object out of view, stay where you are, and capture again.'],
             ['Start over','']];
  function setStep(n){ step=n; snapB.textContent=STEPS[n][0]; if(STEPS[n][1]) say(STEPS[n][1]); }
  function reset(){ yes=[]; not=[]; head=null; avg=0; given.innerHTML='<div></div><div></div><div></div><div></div><div></div>'; marks.textContent=''; setStep(0); }
  function camOn(){
    if(busy) return;
    if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia){ say('This browser has no camera access.'); return; }
    busy=true; runB.disabled=camB.disabled=seg.disabled=true;
    getNet().then(function(){ say('Waiting for camera permission.'); return navigator.mediaDevices.getUserMedia({video:{facingMode:'environment',width:{ideal:640}},audio:false}); })
      .then(function(s){ stream=s; vid.srcObject=s; mirror=s.getVideoTracks()[0].getSettings().facingMode!=='environment'; vid.style.transform=mirror?'':'none'; return new Promise(function(r){ vid.onloadedmetadata=r; }); })
      .then(function(){ vid.play(); root.classList.add('cam'); vid.hidden=false; camBar.hidden=false; shelf.hidden=true; reset(); snapB.focus(); watch(); })
      .catch(function(e){
        var n=e&&e.name;
        if(n==='NotAllowedError'||n==='SecurityError') say('Camera permission was not given. You can still teach it with the drawings.');
        else if(n==='NotFoundError') say('No camera was found on this device. You can still teach it with the drawings.');
        else cannot();
        camOff(true);
      }).then(function(){ busy=false; });
  }
  function camOff(quiet){
    if(stream) stream.getTracks().forEach(function(t){ t.stop(); }); stream=null; vid.srcObject=null; head=null;
    var was=root.classList.contains('cam');
    root.classList.remove('cam'); vid.hidden=true; camBar.hidden=true; shelf.hidden=false;
    runB.disabled=camB.disabled=seg.disabled=false;
    if(was){ saved(kind()); camB.focus(); } if(!quiet) say('Camera off. Nothing was saved or sent.');
  }
  async function snap(){
    if(step===2){ reset(); return; }
    var into=step?not:yes; snapB.disabled=true;
    for(var i=0;i<N&&stream;i++){
      var c=shot(); into.push(await embed(c));
      if(!step&&i%2===0){ c.setAttribute('aria-hidden','true'); given.children[i/2].replaceChildren(c); given.children[i/2].className='seen'; }
      say((step?'Learning the empty scene, ':'Learning your object, ')+(i+1)+' of '+N+'.');
      await new Promise(function(r){ setTimeout(r,170); });
    }
    snapB.disabled=false; if(!stream) return;
    if(!step) setStep(1);
    else { head=train(yes,not); avg=0; setStep(2); say('Trained. Bring the object back.'); }
  }
  /* logistic regression on the embeddings: the only part that learns */
  function train(a,b){
    var X=a.concat(b), mu=new Float32Array(X[0].length), w=new Float32Array(mu.length), bias=0, i, j;
    X.forEach(function(v){ for(j=0;j<mu.length;j++) mu[j]+=v[j]/X.length; });
    X=X.map(function(v){ return v.map(function(x,j){ return x-mu[j]; }); });
    var sd=Math.sqrt(X.reduce(function(s,v){ return s+dot(v,v); },0)/X.length)||1;
    X.forEach(function(v){ for(j=0;j<v.length;j++) v[j]/=sd; });
    for(var e=0;e<400;e++) for(i=0;i<X.length;i++){
      var err=1/(1+Math.exp(-dot(w,X[i])-bias))-(i<a.length?1:0);
      for(j=0;j<w.length;j++) w[j]-=.08*(err*X[i][j]+.004*w[j]); bias-=.08*err;
    }
    return function(v){ var s=bias; for(j=0;j<w.length;j++) s+=w[j]*(v[j]-mu[j])/sd; return 1/(1+Math.exp(-s)); };
  }
  async function watch(){
    var mine=stream, had=null;
    while(stream===mine&&mine){
      if(head&&vid.videoWidth){
        var p=head(await embed(shot())); if(!head||stream!==mine) break;
        avg=avg?avg*.6+p*.4:p; var hit=avg>.6;
        if(!marks.firstChild){ marks.innerHTML='<div class="box full"><span></span></div>'; }
        marks.firstChild.className='box full'+(hit?'':' no');
        marks.firstChild.firstChild.textContent=(hit?(nameI.value.trim()||'my object')+' ':'not in view ')+(hit?avg:1-avg).toFixed(2);
        if(hit!==had){ had=hit; say(hit?'It recognises your object.':'Your object is not in view.'); }
      }
      await new Promise(function(r){ setTimeout(r,60); });
    }
  }

  runB.addEventListener('click',teach);
  seg.addEventListener('change',function(){ if(net) teach(); else { saved(kind()); say('Saved scores. Press “Teach it live” to run it yourself.'); } });
  camB.addEventListener('click',camOn);
  snapB.addEventListener('click',snap);
  q('[data-a=stop]').addEventListener('click',function(){ camOff(); });
  addEventListener('pagehide',function(){ if(stream) camOff(); });
  saved('mug'); say('A real result: '+MATCH+' or higher counts as a match. Pick an object and teach it yourself.');
})();

/* ---- the order of frames ----
   A drawing, not model output: six poses played forwards, backwards or
   shuffled, to show what a frame-by-frame model cannot see. */
(function(){
  var root=document.querySelector('[data-demo="order"]'); if(!root) return;
  var J={ankle:[[0,0],[0,0],[0,0]],knee:[[2,-36],[8,-36],[1,-39]],hip:[[-38,-39],[-26,-56],[-3,-79]],sh:[[-32,-92],[2,-100],[-2,-131]],
         head:[[-27,-114],[16,-118],[2,-153]],elb:[[-20,-68],[16,-72],[-5,-104]],hand:[[2,-50],[18,-46],[0,-78]]};
  function at(k,u){ return [0,1].map(function(i){ var a=J[k][0][i],b=J[k][1][i],c=J[k][2][i]; return (2*(u-.5)*(u-1)*a-4*u*(u-1)*b+2*u*(u-.5)*c).toFixed(1); }).join(' '); }
  function seg(a,b,w,c){ return '<path d="M'+a+'L'+b+'" stroke="'+c+'" stroke-width="'+w+'"/>'; }
  function body(u){
    var f='#fff', m='#a9adba', p={}; for(var k in J) p[k]=at(k,u);
    var h=p.head.split(' ');
    return '<g stroke-linecap="round" fill="none">'+seg(p.hip,p.sh,19,f)+seg(p.hip,p.knee,14,f)+seg(p.knee,p.ankle,11,f)+seg(p.ankle,'14 2',8,f)+seg(p.sh,p.elb,8,m)+seg(p.elb,p.hand,7,m)+'</g><circle cx="'+h[0]+'" cy="'+h[1]+'" r="12.5" fill="'+f+'"/>';
  }
  var CHAIR='<g stroke="#7f8494" stroke-width="5" fill="none"><path d="M-66 4V-28H-20V4M-66 -28V-84"/></g>';
  var MODES={fwd:{us:[0,.2,.4,.6,.8,1],say:'Standing up'},back:{us:[1,.8,.6,.4,.2,0],say:'Sitting down'},mix:{us:[.6,0,1,.2,.8,.4],say:'No action at all'}};
  root.innerHTML='<div class="panel dark order">'+
    '<div class="lab-bar"><fieldset class="seg"><legend class="sr-only">Order of the frames</legend>'+
      [['fwd','Forwards'],['back','Backwards'],['mix','Shuffled']].map(function(m,i){ return '<label><input type="radio" name="order" value="'+m[0]+'"'+(i?'':' checked')+'><span>'+m[1]+'</span></label>'; }).join('')+
    '</fieldset><button class="btn" type="button">Play</button></div>'+
    '<div class="play"><svg viewBox="-110 -178 220 190" role="img" aria-label="A figure moving between sitting on a chair and standing."><path d="M-110 6H110" stroke="#3b3f4d" stroke-width="3"/>'+CHAIR+'<g class="who"></g></svg>'+
      '<dl><div><dt>Each frame alone</dt><dd>Someone near a chair</dd></div><div><dt>In this order</dt><dd class="ans" role="status"></dd></div></dl></div>'+
    '<div class="film" aria-hidden="true"></div></div>';
  var who=root.querySelector('.who'), film=root.querySelector('.film'), ans=root.querySelector('.ans'), btn=root.querySelector('.btn'), us, raf=0;
  function show(u,i){ who.innerHTML=body(u); [].forEach.call(film.children,function(c,j){ c.className=j===i?'on':''; }); }
  function set(){
    var m=MODES[root.querySelector('.seg input:checked').value]; us=m.us; ans.textContent=m.say;
    film.innerHTML=us.map(function(u){ return '<div><svg viewBox="-80 -172 140 188">'+CHAIR+body(u)+'</svg></div>'; }).join('');
    show(us[0],0);
  }
  function stop(){ cancelAnimationFrame(raf); raf=0; btn.textContent='Play again'; }
  function play(){
    cancelAnimationFrame(raf); btn.textContent='Stop';
    var t0=null, PASS=1900, HOLD=450, mix=us===MODES.mix.us;
    raf=requestAnimationFrame(function f(t){
      t0=t0||t; var n=Math.floor((t-t0)/(PASS+HOLD)), k=Math.min(1,((t-t0)%(PASS+HOLD))/PASS);
      if(n>=2){ show(us[5],5); stop(); return; }
      var i=Math.min(5,Math.floor(k*6)), e=k<.5?2*k*k:1-Math.pow(2-2*k,2)/2;
      show(mix?us[i]:us[0]+(us[5]-us[0])*e,mix?i:Math.min(5,Math.round(e*5)));
      raf=requestAnimationFrame(f);
    });
  }
  root.querySelector('.seg').addEventListener('change',function(){ set(); if(calm()) stop(); else play(); });
  btn.addEventListener('click',function(){ if(raf) stop(); else play(); });
  set(); onSeen(root,function(){ if(!calm()&&!raf) play(); });
})();
