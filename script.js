(function(){
  // ========== 사운드 ==========
  let audioCtx = null;
  let soundOn = true;

  function ensureAudio(){
    if (!audioCtx){
      try { audioCtx = new (window.AudioContext || window.webkitAudioContext)(); }
      catch(e){ audioCtx = null; }
    }
    if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume();
  }

  function playTone(freq, dur, type, vol, delay){
    if (!soundOn || !audioCtx) return;
    const t0 = audioCtx.currentTime + (delay || 0);
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t0);
    gain.gain.setValueAtTime(0, t0);
    gain.gain.linearRampToValueAtTime(vol || 0.15, t0 + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain).connect(audioCtx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  function playClick(){
    ensureAudio();
    playTone(880, 0.08, 'sine', 0.18, 0);
    playTone(1320, 0.08, 'sine', 0.12, 0.04);
  }
  function playTick(){
    ensureAudio();
    playTone(1500, 0.04, 'square', 0.06, 0);
  }
  function playError(){
    ensureAudio();
    playTone(220, 0.15, 'triangle', 0.12, 0);
  }
  function playMelody(){
    ensureAudio();
    const notes = [
      [523.25, 0.0,  0.18],   // 도
      [659.25, 0.18, 0.18],   // 미
      [783.99, 0.36, 0.18],   // 솔
      [1046.5, 0.54, 0.45]    // 높은 도
    ];
    notes.forEach(n => playTone(n[0], n[2], 'sine', 0.22, n[1]));
    playTone(392.0, 0.45, 'triangle', 0.08, 0.54); // 받침음
  }

  // ========== DOM 참조 ==========
  const svg = document.getElementById('clock-svg');
  const slotG = document.getElementById('slot-numbers');
  const placedG = document.getElementById('placed-numbers');
  const tickG = document.getElementById('tick-marks');
  const numTray = document.getElementById('number-tray');
  const handTray = document.getElementById('hand-tray');
  const status = document.getElementById('status-msg');
  const timeOut = document.getElementById('current-time');
  const handButtons = document.getElementById('hand-buttons');
  const sparkles = document.getElementById('sparkles');
  const hourGroup = document.getElementById('hour-hand-group');
  const minuteGroup = document.getElementById('minute-hand-group');

  const CX = 210, CY = 210, R_NUM = 148;

  // ========== 시각 상태 ==========
  // totalMinutes 하나로 시·분 모두 관리 (0 ~ 719)
  let totalMinutes = 10 * 60 + 10; // 기본 10:10
  let hourPlaced = false, minutePlaced = false;
  let melodyPlayed = false;

  // 시침은 시간 단위로만 점프 (학습용 — 항상 숫자 위에 위치)
  function hourAngle(){ return (Math.floor(totalMinutes / 60) * 30) % 360; }
  function minuteAngle(){ return ((totalMinutes % 60) * 6) % 360; }

  function applyRotations(){
    if (hourPlaced){
      hourGroup.setAttribute('transform', 'rotate(' + hourAngle() + ' ' + CX + ' ' + CY + ')');
    }
    if (minutePlaced){
      minuteGroup.setAttribute('transform', 'rotate(' + minuteAngle() + ' ' + CX + ' ' + CY + ')');
    }
    updateTimeDisplay();
  }

  function updateTimeDisplay(){
    if (!hourPlaced || !minutePlaced){
      timeOut.textContent = '--:--';
      return;
    }
    let h = Math.floor(totalMinutes / 60);
    let m = totalMinutes % 60;
    if (h === 0) h = 12;
    timeOut.textContent = String(h).padStart(2,'0') + ':' + String(m).padStart(2,'0');
  }

  function isComplete(){
    return Object.values(slots).every(s => s.filled) && hourPlaced && minutePlaced;
  }

  // ========== 눈금 ==========
  for (let i = 0; i < 60; i++) {
    const ang = (i * 6 - 90) * Math.PI / 180;
    const isHour = i % 5 === 0;
    if (isHour) {
      const r = 174;
      const x = CX + r * Math.cos(ang), y = CY + r * Math.sin(ang);
      const dot = document.createElementNS('http://www.w3.org/2000/svg','circle');
      dot.setAttribute('cx',x); dot.setAttribute('cy',y); dot.setAttribute('r',3);
      dot.setAttribute('fill','#FF9EBA');
      tickG.appendChild(dot);
    } else {
      const r1 = 175, r2 = 178;
      const x1 = CX + r1 * Math.cos(ang), y1 = CY + r1 * Math.sin(ang);
      const x2 = CX + r2 * Math.cos(ang), y2 = CY + r2 * Math.sin(ang);
      const line = document.createElementNS('http://www.w3.org/2000/svg','line');
      line.setAttribute('x1',x1); line.setAttribute('y1',y1);
      line.setAttribute('x2',x2); line.setAttribute('y2',y2);
      line.setAttribute('stroke','#F5B8CC');
      line.setAttribute('stroke-width', 1);
      tickG.appendChild(line);
    }
  }

  // ========== 숫자 슬롯 ==========
  const slots = {};
  for (let h = 1; h <= 12; h++) {
    const ang = (h * 30 - 90) * Math.PI / 180;
    const x = CX + R_NUM * Math.cos(ang);
    const y = CY + R_NUM * Math.sin(ang);
    const c = document.createElementNS('http://www.w3.org/2000/svg','circle');
    c.setAttribute('cx',x); c.setAttribute('cy',y); c.setAttribute('r',18);
    c.setAttribute('class','slot'); c.dataset.hour = h;
    slotG.appendChild(c);
    slots[h] = { el: c, x: x, y: y, filled: false };
  }

  // ========== 조각 만들기 ==========
  function shuffle(arr){
    for (let i = arr.length - 1; i > 0; i--){
      const j = Math.floor(Math.random()*(i+1));
      const tmp = arr[i]; arr[i] = arr[j]; arr[j] = tmp;
    }
    return arr;
  }

  shuffle([1,2,3,4,5,6,7,8,9,10,11,12]).forEach(function(n){
    const d = document.createElement('div');
    d.className = 'piece';
    d.textContent = n;
    d.dataset.type = 'number';
    d.dataset.value = n;
    numTray.appendChild(d);
    makeDraggable(d);
  });

  [
    {type:'hour', label:'시침', len:70, w:9, color:'#FF6B95'},
    {type:'minute', label:'분침', len:115, w:6, color:'#9B7BC9'}
  ].forEach(function(h){
    const d = document.createElement('div');
    d.className = 'piece hand-piece';
    d.dataset.type = 'hand';
    d.dataset.hand = h.type;
    d.innerHTML = '<span class="bar" style="width:' + (h.len*0.45) + 'px;height:' + h.w + 'px;background:' + h.color + ';"></span><span>' + h.label + '</span>';
    handTray.appendChild(d);
    makeDraggable(d);
  });

  // ========== 바늘 붙이기 ==========
  function placeHand(type){
    if (type === 'hour' && !hourPlaced){
      hourPlaced = true;
      hourGroup.style.display = '';
      hourGroup.setAttribute('transform', 'rotate(' + hourAngle() + ' ' + CX + ' ' + CY + ')');
      playClick();
    } else if (type === 'minute' && !minutePlaced){
      minutePlaced = true;
      minuteGroup.style.display = '';
      minuteGroup.setAttribute('transform', 'rotate(' + minuteAngle() + ' ' + CX + ' ' + CY + ')');
      playClick();
    }
    updateTimeDisplay();
    maybeCelebrate();
  }

  function maybeCelebrate(){
    if (isComplete() && !melodyPlayed){
      melodyPlayed = true;
      setTimeout(function(){
        playMelody();
        sparkles.style.display = '';
        handButtons.classList.add('show');
        status.textContent = '🎉 완성! 이제 바늘을 손가락으로 돌리거나 ↓아래 버튼으로 움직여봐요!';
      }, 200);
    }
  }

  // ========== 좌표 유틸 ==========
  function clientToSvg(cx, cy){
    const pt = svg.createSVGPoint();
    pt.x = cx; pt.y = cy;
    const ctm = svg.getScreenCTM();
    if (!ctm) return {x:0,y:0};
    return pt.matrixTransform(ctm.inverse());
  }

  function findNearestSlot(sx, sy){
    let best = null, bestD = Infinity;
    for (let h = 1; h <= 12; h++){
      const s = slots[h];
      if (s.filled) continue;
      const d = Math.hypot(sx - s.x, sy - s.y);
      if (d < bestD){ bestD = d; best = h; }
    }
    return bestD < 40 ? best : null;
  }
  function highlightSlot(h){
    for (let i = 1; i <= 12; i++) slots[i].el.classList.toggle('over', i === h);
  }
  function clearHighlights(){
    for (let i = 1; i <= 12; i++) slots[i].el.classList.remove('over');
  }

  function placeNumber(value, hourSlot, pieceEl){
    const s = slots[hourSlot];
    const t = document.createElementNS('http://www.w3.org/2000/svg','text');
    t.setAttribute('x', s.x); t.setAttribute('y', s.y);
    t.setAttribute('class','placed-num');
    t.textContent = value;
    placedG.appendChild(t);
    s.filled = true;
    s.el.classList.add('filled');
    pieceEl.classList.add('placed');
    playClick();
    maybeCelebrate();
  }

  // ========== 손가락으로 바늘 돌리기 ==========
  function pointerAngle(sx, sy){
    const dx = sx - CX, dy = sy - CY;
    let a = Math.atan2(dx, -dy) * 180 / Math.PI;
    if (a < 0) a += 360;
    return a;
  }

  let spinning = null;
  let spinHitEl = null;
  let lastSpinAngle = null;

  function onHandPointerDown(e){
    if (!isComplete()) return;
    const target = e.target.closest('.hand-hit');
    if (!target) return;
    e.preventDefault(); e.stopPropagation();
    spinning = target.dataset.hand;
    spinHitEl = target;
    target.classList.add('spinning');
    moveSpinningTo(e);
    document.addEventListener('mousemove', onSpinMove);
    document.addEventListener('mouseup', onSpinUp);
    document.addEventListener('touchmove', onSpinMove, {passive:false});
    document.addEventListener('touchend', onSpinUp);
    document.addEventListener('touchcancel', onSpinUp);
  }

  function moveSpinningTo(e){
    const pt = e.touches ? e.touches[0] : (e.changedTouches ? e.changedTouches[0] : e);
    const sp = clientToSvg(pt.clientX, pt.clientY);
    const a = pointerAngle(sp.x, sp.y);

    if (spinning === 'minute'){
      let newMin = Math.round(a / 6) % 60;
      const curHour = Math.floor(totalMinutes / 60);
      const oldMin = totalMinutes % 60;
      // 분침이 12를 넘으면 시침이 한 칸 따라감 (진짜 시계처럼)
      let dh = 0;
      const diff = newMin - oldMin;
      if (diff > 30) dh = -1;
      else if (diff < -30) dh = 1;
      let newHour = (curHour + dh + 12) % 12;
      const newTotal = newHour * 60 + newMin;
      if (newTotal !== totalMinutes){
        totalMinutes = newTotal;
        applyRotations();
        if (lastSpinAngle !== a){ playTick(); lastSpinAngle = a; }
      }
    } else if (spinning === 'hour'){
      let newHour = Math.round(a / 30) % 12;
      const curMin = totalMinutes % 60;
      const newTotal = newHour * 60 + curMin;
      if (newTotal !== totalMinutes){
        totalMinutes = newTotal;
        applyRotations();
        if (lastSpinAngle !== a){ playTick(); lastSpinAngle = a; }
      }
    }
  }

  function onSpinMove(e){
    if (!spinning) return;
    e.preventDefault();
    moveSpinningTo(e);
  }
  function onSpinUp(){
    if (spinHitEl) spinHitEl.classList.remove('spinning');
    spinning = null;
    spinHitEl = null;
    lastSpinAngle = null;
    document.removeEventListener('mousemove', onSpinMove);
    document.removeEventListener('mouseup', onSpinUp);
    document.removeEventListener('touchmove', onSpinMove);
    document.removeEventListener('touchend', onSpinUp);
    document.removeEventListener('touchcancel', onSpinUp);
  }

  svg.addEventListener('mousedown', onHandPointerDown);
  svg.addEventListener('touchstart', onHandPointerDown, {passive:false});

  // ========== 조각 드래그 ==========
  function makeDraggable(el){
    let ghost = null, startX=0, startY=0;
    function onDown(e){
      if (el.classList.contains('placed')) return;
      ensureAudio();
      e.preventDefault();
      const pt = e.touches ? e.touches[0] : e;
      startX = pt.clientX; startY = pt.clientY;
      const rect = el.getBoundingClientRect();
      ghost = el.cloneNode(true);
      ghost.style.position = 'fixed';
      ghost.style.left = rect.left + 'px';
      ghost.style.top = rect.top + 'px';
      ghost.style.width = rect.width + 'px';
      ghost.style.pointerEvents = 'none';
      ghost.style.opacity = '0.9';
      ghost.style.zIndex = '9999';
      ghost.style.transform = 'scale(1.1)';
      document.body.appendChild(ghost);
      el.style.opacity = '0.4';
      document.addEventListener('mousemove', onMove);
      document.addEventListener('mouseup', onUp);
      document.addEventListener('touchmove', onMove, {passive:false});
      document.addEventListener('touchend', onUp);
    }
    function onMove(e){
      if (!ghost) return;
      e.preventDefault();
      const pt = e.touches ? e.touches[0] : e;
      const dx = pt.clientX - startX, dy = pt.clientY - startY;
      ghost.style.transform = 'translate(' + dx + 'px,' + dy + 'px) scale(1.1)';
      if (el.dataset.type === 'number'){
        const sp = clientToSvg(pt.clientX, pt.clientY);
        highlightSlot(findNearestSlot(sp.x, sp.y));
      }
    }
    function onUp(e){
      if (!ghost) return;
      const pt = e.changedTouches ? e.changedTouches[0] : e;
      const sp = clientToSvg(pt.clientX, pt.clientY);
      const svgRect = svg.getBoundingClientRect();
      const inSvg = pt.clientX >= svgRect.left && pt.clientX <= svgRect.right
                 && pt.clientY >= svgRect.top && pt.clientY <= svgRect.bottom;

      if (el.dataset.type === 'number'){
        const near = findNearestSlot(sp.x, sp.y);
        if (near && inSvg){
          if (parseInt(el.dataset.value) === near){
            placeNumber(el.dataset.value, near, el);
            status.textContent = '🌷 ' + near + '이(가) 제자리에 쏙!';
          } else {
            playError();
            status.textContent = '음… ' + el.dataset.value + '은(는) ' + near + ' 자리가 아니에요 🤔';
          }
        }
      } else if (el.dataset.type === 'hand'){
        const dist = Math.hypot(sp.x - CX, sp.y - CY);
        if (inSvg && dist < 190){
          placeHand(el.dataset.hand);
          el.classList.add('placed');
          status.textContent = (el.dataset.hand === 'hour' ? '시침' : '분침') + '을 붙였어요! 💕';
        }
      }
      clearHighlights();
      el.style.opacity = '';
      ghost.remove(); ghost = null;
      document.removeEventListener('mousemove', onMove);
      document.removeEventListener('mouseup', onUp);
      document.removeEventListener('touchmove', onMove);
      document.removeEventListener('touchend', onUp);
    }
    el.addEventListener('mousedown', onDown);
    el.addEventListener('touchstart', onDown, {passive:false});
  }

  // ========== +/- 버튼 ==========
  document.querySelectorAll('.hand-btn').forEach(function(btn){
    btn.addEventListener('click', function(){
      const type = btn.dataset.type;
      const step = parseInt(btn.dataset.step);
      if (type === 'hour' && hourPlaced){
        totalMinutes = (totalMinutes + step * 60 + 720) % 720;
        applyRotations();
        playTick();
      } else if (type === 'minute' && minutePlaced){
        totalMinutes = (totalMinutes + step + 720) % 720;
        applyRotations();
        playTick();
      }
    });
  });

  // ========== 초기화 / 완성 확인 / 소리 ==========
  document.getElementById('btn-reset').addEventListener('click', function(){
    placedG.innerHTML = '';
    hourPlaced = false; minutePlaced = false;
    hourGroup.style.display = 'none';
    minuteGroup.style.display = 'none';
    hourGroup.removeAttribute('transform');
    minuteGroup.removeAttribute('transform');
    totalMinutes = 10*60 + 10;
    melodyPlayed = false;
    sparkles.style.display = 'none';
    handButtons.classList.remove('show');
    for (let i = 1; i <= 12; i++){
      slots[i].filled = false;
      slots[i].el.classList.remove('filled','over');
    }
    document.querySelectorAll('.piece').forEach(function(p){
      p.classList.remove('placed');
      p.style.opacity = '';
    });
    timeOut.textContent = '--:--';
    status.textContent = '바늘과 숫자를 시계로 끌어다 놓아요!';
  });

  document.getElementById('btn-check').addEventListener('click', function(){
    if (isComplete()){
      playMelody();
      status.textContent = '';
    } else {
      const missing = [];
      const miss = Object.entries(slots).filter(function(kv){ return !kv[1].filled; }).map(function(kv){ return kv[0]; });
      if (miss.length) missing.push('숫자 ' + miss.join(', '));
      if (!hourPlaced) missing.push('시침');
      if (!minutePlaced) missing.push('분침');
      playError();
      status.textContent = '아직 ' + missing.join(', ') + '이(가) 필요해요 🥺';
    }
  });

  const soundBtn = document.getElementById('btn-sound');
  soundBtn.addEventListener('click', function(){
    soundOn = !soundOn;
    soundBtn.textContent = soundOn ? '🔊 소리 켜기' : '🔇 소리 끄기';
    if (soundOn){ ensureAudio(); playClick(); }
  });

  // iOS Safari 오디오 잠금 해제
  document.addEventListener('touchstart', ensureAudio, {once:true, passive:true});
  document.addEventListener('mousedown', ensureAudio, {once:true});

})();
