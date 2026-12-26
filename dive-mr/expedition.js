/* Local files only. No analytics, location request or headset connection. */
(() => {
  "use strict";
  const one = selector => document.querySelector(selector);
  const many = selector => Array.from(document.querySelectorAll(selector));
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const compact = matchMedia("(max-width:850px)");
  const mast = one(".mast");
  const toggle = one(".nav-toggle");
  const sections = many("main > section[id]");
  const links = many("#navigation a");
  const number = n => String(n).padStart(2, "0");

  function menu(open) {
    mast.classList.toggle("open", open);
    toggle.setAttribute("aria-expanded", String(open));
    toggle.setAttribute("aria-label",open ? "メニューを閉じる":"メニュー");
    toggle.querySelector("span").textContent = open ? "閉じる" : "メニュー";
  }
  toggle.hidden = false;
  toggle.addEventListener("click", () => menu(!mast.classList.contains("open")));
  mast.addEventListener("click", e => { if (e.target.closest("a")) menu(false); });
  document.addEventListener("keydown", e => {
    if (e.key === "Escape" && mast.classList.contains("open")) {
      menu(false);
      toggle.focus();
    }
  });
  function leaveMenu(e) {
    if (!mast.contains(e.target) && mast.classList.contains("open")) menu(false);
  }
  document.addEventListener("pointerdown", leaveMenu);
  document.addEventListener("focusin", leaveMenu);
  compact.addEventListener("change", () => menu(false));
  let queued = false;
  function track() {
    queued = false;
    mast.classList.toggle("solid", scrollY > 68);
    const active = sections.find(section => {
      const bounds = section.getBoundingClientRect();
      const cut = innerHeight * .37;
      return bounds.top <= cut && bounds.bottom > cut;
    });
    for (const link of links) {
      if (active && link.hash === "#" + (active.dataset.journey || active.id)) link.setAttribute("aria-current","location");
      else link.removeAttribute("aria-current");
    }
  }
  function requestTrack() {
    if (!queued) requestAnimationFrame(track);
    queued = true;
  }
  track();
  addEventListener("scroll",requestTrack,{passive:true});
  addEventListener("resize",requestTrack);
  if (!motion.matches && "IntersectionObserver" in window) {
    const observe = new IntersectionObserver(events => {
      for (const e of events) {
        if (e.isIntersecting) {
          e.target.classList.remove("waiting");
          observe.unobserve(e.target);
        }
      }
    }, {rootMargin:"40px"});
    for (const item of many(".reveal")) {
      if (item.getBoundingClientRect().top > innerHeight) {
        item.classList.add("waiting");
        observe.observe(item);
      }
    }
  }
  if (!motion.matches) {
    const dust = one(".water-dust");
    for (let n=1;n<38;n++) {
      const spot = document.createElement("i");
      const size = n%6 === 0 ? 6+n%8 : 1+n%3;
      if (size>4) spot.classList.add("lens");
      spot.style.cssText = "left:"+((n*79.32)%99)+"%;top:"+((n*52.3)%105+7)+"%;width:"+size+"px;height:"+size+"px;animation-duration:"+(11+n%13)+"s;animation-delay:-"+(n*1.61)+"s";
      dust.appendChild(spot);
    }
  }

  // A visitor can explore twenty-two pre-rendered stills without downloading
  // the video. Prefetch adjacent frames only once the visitor interacts.
  const level = one("#level");
  const still = one("#tide-image");
  const label = one("#moment");
  const cycle = one("[data-cycle]");
  const seconds = one("#seconds");
  const pool = new Map();
  const moments = [
    [0,"いつもの教室","机と椅子が並ぶ、窓の明るい教室"],
    [1,"足もとの波紋","教室の床に小さな波紋が広がる"],
    [4,"椅子を洗う波","床が水で覆われ、机の脚に光が差す"],
    [8,"机を越える水面","机の高さまで水位が上がる"],
    [10,"机の上を泳ぐ魚","机の間をメジナが泳いでいく"],
    [13,"目の前に迫る波","波の光が目の前に迫る"],
    [14,"銀色の群れ","水中の教室でキビナゴが横切る"],
    [16,"光の中へ","青い光と泡の中に教室が消える"],
    [18,"海底が見えてくる","光の向こうにサンゴや岩が見え始める"],
    [20,"坊津の浅瀬","教室が南さつまの浅瀬に変わる"]
  ];
  let timer = 0;
  function file(t) { return "./media/tide/" + t + ".jpg"; }
  function prepare(t) {
    if (pool.has(t) || t < 0 || t > 21) return;
    const img = new Image();
    img.src = file(t);
    pool.set(t,img);
  }
  function show(t, preload = true) {
    level.value = t;
    level.style.setProperty("--position", (100*t/21)+"%");
    const scene = moments.filter(row => t>=row[0]).pop();
    seconds.textContent = number(t);
    label.textContent = scene[1];
    level.setAttribute("aria-valuetext",t + "秒、" + scene[1]);
    still.alt = scene[2];
    if (preload) {
      still.src = file(t);
      prepare(t+1);
      prepare(t-1);
    }
  }
  function stop() {
    if (timer) clearInterval(timer);
    timer = 0;
    cycle.classList.remove("on");
    cycle.setAttribute("aria-label","水位を自動で動かす");
  }
  cycle.addEventListener("click", () => {
    if (timer) { stop(); return; }
    show(0);
    cycle.classList.add("on");
    cycle.setAttribute("aria-label","水位の自動再生を止める");
    timer = setInterval(() => {
      const t = Number(level.value)+1;
      show(Math.min(21,t));
      if (t>=21) stop();
    }, 470);
  });
  level.addEventListener("input", () => {stop();show(Number(level.value));});
  level.addEventListener("pointerdown",stop);
  one(".scrub").hidden = false;
  cycle.hidden = false;
  show(Number(level.value),false);

  // Shots from the same instant in the game, taken 10 degrees apart.
  // Keep the current view until the next image is ready. A slow request
  // cannot replace a more recent drag or a close-up selected in between.
  function setupBuddy() {
    const suit = one(".suit-frame");
    if (!suit) return;
    const picture = one("#diver-photo");
    const orbitAlt = picture.alt;
    const bearing = one("#azimuth");
    const degree = one(".angle");
    const kit = many(".choices a");
    const gearNote = one("#gear-note");
    const turnBar = one(".turn");
    const reset = one(".resume-turn");
    const shots = new Map();
    const wrap = n => (n % 36 + 36) % 36;
    let azimuth = 0, choice = 0, token = 0;
    let drag = null;

    function loadPhoto(src) {
      if (!shots.has(src)) {
        const frame = new Image();
        frame.src = src;
        // The browser already caches compressed responses. Keep only a few
        // decoded frames alive on small phones, even after a complete turn.
        if (shots.size >= 7) shots.delete(shots.keys().next().value);
        shots.set(src,frame);
      }
      return shots.get(src);
    }
    const orbit = n => "./media/diver/" + number(wrap(n)) + ".webp";
    function turnTo(n, warm = true) {
      azimuth = wrap(n);
      const current = ++token;
      const src = choice ? kit[choice].getAttribute("href") : orbit(azimuth);
      const name = kit[choice].dataset.label;
      const alt = choice ? kit[choice].querySelector("img").alt : orbitAlt;
      const angle = azimuth * 10;
      bearing.value = String(azimuth);
      bearing.style.setProperty("--position", (100*azimuth/35)+"%");
      bearing.setAttribute("aria-valuetext",angle+"度");
      suit.setAttribute("aria-busy","true");
      const frame = loadPhoto(src);
      frame.decode().then(() => {
        if (current !== token) return;
        picture.src = src;
        picture.alt = choice ? alt : alt + "。回転角度" + angle + "度";
        degree.textContent = angle+"°";
        degree.hidden = choice !== 0;
        one(".view-label").textContent = choice ? name : "全身　360°";
        suit.setAttribute("aria-busy","false");
        if (warm && !choice) {
          loadPhoto(orbit(azimuth-1));
          loadPhoto(orbit(azimuth+1));
        }
      }).catch(() => {
        shots.delete(src);
        if (current !== token) return;
        suit.setAttribute("aria-busy","false");
        degree.hidden = true;
        one(".view-label").textContent = "もう一度選んでください";
      });
    }
    function pick(i) {
      choice = i;
      kit.forEach((entry,j) => entry.setAttribute("aria-pressed", String(i===j)));
      turnBar.hidden = i!==0;
      reset.hidden = i===0;
      suit.classList.toggle("rotatable",i===0);
      gearNote.textContent = kit[i].dataset.note;
      turnTo(azimuth,false);
      // A short phone screen can hide the photo above the thumbnail strip.
      if (suit.getBoundingClientRect().top < mast.getBoundingClientRect().bottom - 12)
        suit.scrollIntoView({block:"start",behavior:motion.matches?"instant":"smooth"});
    }
    kit.forEach((entry,i) => {
      entry.setAttribute("role","button");
      entry.setAttribute("aria-controls","diver-photo gear-note");
      entry.setAttribute("aria-pressed",String(i===0));
      entry.addEventListener("click",e=>{
        if(e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return;
        e.preventDefault();
        pick(i);
      });
      entry.addEventListener("keydown",e=>{
        if(e.key===" "){e.preventDefault();entry.click();}
      });
    });
    reset.addEventListener("click",()=>{
      pick(0);
      bearing.focus({preventScroll:true});
    });
    one("[data-left]").addEventListener("click",()=>turnTo(azimuth-1));
    one("[data-right]").addEventListener("click",()=>turnTo(azimuth+1));
    bearing.addEventListener("input",()=>turnTo(Number(bearing.value)));
    suit.addEventListener("pointerdown",e=>{
      if (choice || !e.isPrimary || e.button!==0) return;
      drag = {id:e.pointerId,x:e.clientX,start:azimuth,width:suit.clientWidth};
      suit.setPointerCapture(e.pointerId);
    });
    suit.addEventListener("pointermove",e=>{
      if (choice || !drag || drag.id!==e.pointerId) return;
      const next = wrap(drag.start + Math.round((e.clientX-drag.x)*36/drag.width));
      if (next!==azimuth) turnTo(next);
    });
    for (const event of ["lostpointercapture","pointercancel","pointerup"]) {
      suit.addEventListener(event,e=>{if(drag?.id===e.pointerId) drag=null;});
    }
    // The starting shot uses native lazy-loading. No orbit prefetch on load.
    one(".suit-tools").hidden = false;
    suit.classList.add("rotatable");
    degree.hidden = false;
    one(".view-label").textContent = "全身　360°";
  }
  setupBuddy();

  const route=one("#route");
  const markers=many(".sounder a");
  const cards=many(".stops article");
  const places=["坊津","笠沙沖","大浦沖","薩摩半島沖","野間池沖"];
  let station=0;
  function select(n) {
    station=(n+cards.length)%cards.length;
    cards.forEach((panel,i) => {
      panel.hidden = i!==station;
      if (!panel.hidden) markers[i].setAttribute("aria-current","step");
      else markers[i].removeAttribute("aria-current");
    });
    one("#current").textContent=number(station+1)+" / 05　"+places[station];
  }
  function byHash() {
    const item=markers.findIndex(a => a.hash===location.hash);
    if (item!==-1) {
      select(item);
      one(".station-layout").scrollIntoView({block:"start"});
    }
  }
  markers.forEach((a,i) => {
    a.setAttribute("aria-controls",cards[i].id);
    a.addEventListener("click",e => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      select(i);
    });
  });
  one(".sounder").addEventListener("keydown", e => {
    if (!["ArrowDown","ArrowUp","ArrowLeft","ArrowRight","Home","End"].includes(e.key)) return;
    e.preventDefault();
    const i=markers.indexOf(document.activeElement);
    select(e.key==="Home"?0:e.key==="End"?4:i+(["ArrowDown","ArrowRight"].includes(e.key)?1:-1));
    markers[station].focus();
  });
  one("[data-next]").addEventListener("click",()=>select(station+1));
  one("[data-prev]").addEventListener("click",()=>select(station-1));
  let start = null;
  const stops = one(".stops");
  stops.addEventListener("touchstart",e=>{start=e.touches.length===1 ? e.touches[0] : null;},{passive:true});
  stops.addEventListener("touchend",e=>{
    if(!start || !e.changedTouches.length) return;
    const dx=e.changedTouches[0].clientX-start.clientX;
    const dy=e.changedTouches[0].clientY-start.clientY;
    if(Math.abs(dx)>54 && Math.abs(dx)>Math.abs(dy)*1.7) select(station+(dx<0?1:-1));
    start=null;
  },{passive:true});
  stops.addEventListener("touchcancel",()=>{start=null;});
  route.classList.add("ready");
  one(".steps").hidden=false;
  select(0);
  byHash();
  addEventListener("hashchange",byHash);

  // The dim pane is applied by script. Without it, the still and description
  // work on their own. No camera, microphone, tracking or network required.
  const pane=one("#night-window");
  const light=one("#light-position");
  const clue=one("#light-clue");
  const relight=one(".relight");
  const dots=one(".plankton");
  const blue=35;
  let finger=null;
  let matched=false;
  let delayed=0;
  if(!motion.matches){
    for(let k=0;k<37;k++){
      const bit=document.createElement("i");
      const rad=.33+((k*29)%37)/52;
      bit.style.setProperty("--x",Math.round(4300*rad*Math.cos(k*2.4)+740)+"%");
      bit.style.setProperty("--y",Math.round(2160*rad*Math.sin(k*2.4))+"%");
      bit.style.setProperty("--lag",((43*k)%78)/100+"s");
      dots.appendChild(bit);
    }
  }
  function guideBeam(){
    const n=light.valueAsNumber;
    pane.style.setProperty("--beam",n+"%");
    light.setAttribute("aria-valuetext",n+"パーセント。相棒の光は35パーセント");
    if(matched)return;
    const close=Math.abs(n-blue)<=7;
    const hint=close?"そのまま、ふたつの光を重ねよう。":
      n>blue?"左に動かして、青い光に重ねよう。":"右に動かして、青い光に重ねよう。";
    if(clue.textContent!==hint)clue.textContent=hint;
    if(!close){
      clearTimeout(delayed);
      delayed=0;
    }else if(!delayed){
      delayed=window.setTimeout(()=>{
        delayed=0;
        matched=true;
        pane.classList.add("matched");
        relight.hidden=false;
        clue.textContent="光が重なった！　大きな目のダイオウイカだ。";
      },300);
    }
  }
  function seekBeam(e){
    const box=pane.getBoundingClientRect();
    const percent=Math.round((e.clientX-box.left)/box.width*100);
    light.value=String(Math.max(0,Math.min(100,percent)));
    guideBeam();
  }
  pane.addEventListener("pointerdown",e=>{
    if(matched || !e.isPrimary || e.button!==0)return;
    finger=e.pointerId;
    pane.setPointerCapture(finger);
    seekBeam(e);
  });
  pane.addEventListener("pointermove",e=>{
    if(finger===e.pointerId && !matched)seekBeam(e);
  });
  pane.addEventListener("lostpointercapture",e=>{
    if(finger===e.pointerId)finger=null;
  });
  relight.addEventListener("click",()=>{
    matched=false;
    light.value="84";
    pane.classList.remove("matched");
    relight.hidden=true;
    guideBeam();
    light.focus({preventScroll:true});
  });
  light.addEventListener("input",guideBeam);
  pane.classList.add("is-active");
  one(".light-controls").hidden=false;
  guideBeam();

  // The video is never requested by the still viewer and never autoplays.
  // Ordinary links continue to work without JS, even from a local folder.
  const call=one("#clicks");
  const listen=one(".listen");
  const peaks=[5,5,5,5,5,5,24,4,5,5,4,4,5,4,4,5,4,5,4,27,4,5,4,4,5,4,4,4,4,4,4,5,28,5,4,4,4,5,4,4,4,4,4,4,28,9,4,4,4,5,5,4,4,5,5,4,31,22,5,5,5,5,5,5,5,5,5,29,12,5,5,5];
  const bars = peaks.map(peak => {
    const bar=document.createElement("i");
    bar.style.height=peak+"px";
    one("#waveform").appendChild(bar);
    return bar;
  });
  function callState(){
    const on=!call.paused && !call.ended;
    listen.classList.toggle("active",on);
    const title=on?"音を止める":"クリック音を聴く";
    listen.setAttribute("aria-label",title+"　7秒");
    listen.querySelector("b").textContent=title;
    bars.forEach((bar,i)=>bar.classList.toggle("lit",on && i/bars.length<call.currentTime/7));
  }
  listen.addEventListener("click",e=>{
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    if (!call.paused) {call.pause();return;}
    call.currentTime=0;
    call.play().catch(err=>{if(err.name!=="AbortError")listen.querySelector("b").textContent="もう一度再生";});
  });
  for(const event of ["play","pause","ended","timeupdate"]) call.addEventListener(event,callState);
  // Separate video elements keep each caption track and playhead independent.
  const movie=one("#movie");
  const films=many(".reel video");
  const whale=one("#whale-film");
  const notes=many("[data-note-at]");
  const panels=many("[data-reel]");

  function silence(){
    stop();
    call.pause();
    for(const video of films) video.pause();
  }
  function playAt(video,seconds){
    video.currentTime=seconds;
    video.play().catch(err=>{
      if(err.name!=="AbortError" && movie.open && !video.closest("[hidden]"))video.focus();
    });
  }
  function markNote(){
    for(const note of notes){
      const delta=whale.currentTime-Number(note.dataset.noteAt);
      if(delta>=0 && delta<3)note.setAttribute("aria-current","time");
      else note.removeAttribute("aria-current");
    }
  }
  for(const note of notes){
    note.addEventListener("click",()=>playAt(whale,Number(note.dataset.noteAt)));
  }
  for(const event of ["seeked","timeupdate","ended"])whale.addEventListener(event,markNote);

  if(typeof movie.showModal==="function"){
    let opener=null;
    for(const link of many("[data-play]")){
      link.setAttribute("aria-haspopup","dialog");
      link.addEventListener("click",e=>{
        if(e.metaKey || e.ctrlKey || e.shiftKey || e.altKey)return;
        e.preventDefault();
        silence();
        opener=link;
        const reel=link.dataset.play || "dive";
        for(const panel of panels)panel.hidden=panel.dataset.reel!==reel;
        for(const details of many("#movie details"))details.open=false;
        const video=one(".reel:not([hidden]) video");
        if(location.protocol!=="file:" && !video.querySelector("track")){
          const cc=document.createElement("track");
          cc.kind="captions";cc.label="日本語";cc.srclang="ja";cc.src=video.dataset.captions;
          video.append(cc);
        }
        movie.showModal();
        movie.scrollTop=0;
        playAt(video,Number(link.dataset.start || 0));
      });
    }
    movie.addEventListener("click",e=>{if(e.target===movie)movie.close();});
    one("[data-close]").addEventListener("click",()=>movie.close());
    movie.addEventListener("close",()=>{
      if(movie.open)return; // A queued close may follow a new play request.
      for(const video of films)video.pause();
      if(opener)opener.focus({preventScroll:true});
    });
  }
  document.addEventListener("visibilitychange",()=>{if(document.hidden)silence();});
  window.addEventListener("pagehide",silence);
})();
