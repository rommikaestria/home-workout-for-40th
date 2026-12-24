const shoulder = {
  key: 'shoulder',
  title: 'Putar bahu',
  seconds: 35,
  reps: '4 kali tiap arah',
  instruction: 'Duduk atau berdiri tegak dengan lengan rileks. Putar kedua bahu ke belakang perlahan, lalu ganti arah. Buat putaran kecil jika lebih nyaman.'
};

const plans = {
  light: {
    rest: 30,
    moves: [
      { key: 'march', title: 'Jalan di tempat', seconds: 45, instruction: 'Berdiri tegak dan angkat kaki bergantian setinggi yang nyaman. Ayunkan lengan pelan dan jaga tempo agar kamu masih bisa berbicara.' },
      { key: 'wall', title: 'Push-up dinding', seconds: 45, reps: '5 kali', instruction: 'Hadap dinding sejauh satu lengan. Tempelkan telapak tangan setinggi dada. Tekuk siku perlahan dengan badan lurus, lalu dorong kembali.' },
      { key: 'chair', title: 'Duduk dan berdiri', seconds: 45, reps: '5 kali', instruction: 'Duduk di kursi kokoh tanpa roda, dengan telapak kaki menapak. Condong sedikit ke depan, berdiri pelan, lalu duduk kembali dengan terkendali.' },
      { key: 'calf', title: 'Angkat tumit', seconds: 45, reps: '6 kali', instruction: 'Pegang sandaran kursi yang stabil. Angkat kedua tumit perlahan, lalu turunkan kembali dengan terkendali.' },
      shoulder
    ]
  },
  recovery: {
    rest: 20,
    moves: [
      { ...shoulder, seconds: 30, reps: '3 kali tiap arah' },
      { key: 'march', title: 'Jalan di tempat', seconds: 30, instruction: 'Langkahkan kaki bergantian dengan pelan. Angkat kaki sedikit saja dan biarkan lengan rileks.' },
      { key: 'breathe', title: 'Napas tenang', seconds: 45, instruction: 'Duduk nyaman dengan kaki menapak dan bahu rileks. Bernapas perlahan dengan ritme alami, tanpa menahan napas.' }
    ]
  }
};

const icon = paths => `<svg viewBox="0 0 24 24" aria-hidden="true">${paths}</svg>`;
const playIcon = icon('<path d="m9 5 11 7-11 7z"/>');
const pauseIcon = icon('<path d="M8 5v14M16 5v14"/>');
const skipIcon = icon('<path d="m5 5 10 7-10 7zM19 5v14"/>');
const speaker = '<path d="M4 9v6h4l5 4V5L8 9z"/>';
const soundOnIcon = icon(speaker + '<path d="M16 9a4 4 0 0 1 0 6m2-9a8 8 0 0 1 0 12"/>');
const soundOffIcon = icon(speaker + '<path d="m16 10 4 4m0-4-4 4"/>');
const countdownSeconds = 5;
const soundPreferenceKey = 'home-workout-timer-sound';
const byId = id => document.getElementById(id);
const modeButtons = [...document.querySelectorAll('[data-mode]')];
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const stackedLayout = matchMedia('(max-width: 880px)');
const ui = Object.fromEntries([
  'stage-label', 'stage-title', 'timer-state', 'exercise-body', 'exercise-art', 'demo-button', 'demo-step', 'demo-phase', 'demo-controls', 'dose',
  'instruction', 'next-move', 'timer-row', 'time', 'timer-caption', 'sound-toggle', 'primary', 'early-rest', 'skip',
  'ending', 'ending-note', 'restart', 'moves', 'rest-summary', 'below-stage', 'stop', 'announcer', 'guide',
  'open-guide', 'close-guide'
].map(id => [id, byId(id)]));

let mode = 'light';
let index = 0;
let phase = 'move';
let status = 'ready';
let remaining = plans.light.moves[0].seconds * 1000;
let deadline = 0;
let interval = 0;
let demoFrame = 0;
let demoPose = 0;
let demoElapsed = 0;
let stopped = false;
let lastTimerSecond = 0;
let soundEnabled = true;
let audioContext;
let audioVolume;

try {
  soundEnabled = localStorage.getItem(soundPreferenceKey) !== 'off';
} catch {
  // The control still works when the browser blocks storage.
}

const currentPlan = () => plans[mode];
const currentMove = () => currentPlan().moves[index];
const hasNext = () => index + 1 < currentPlan().moves.length;
const dose = move => move.reps || `${move.seconds} detik`;
const demoTiming = demo => {
  const hold = demo.travel ? 80 : 480;
  const travel = demo.travel ?? 720;
  return { hold, travel, stepLength: hold + travel };
};

function buttonLabel(button, label, mark = '') {
  button.innerHTML = `${mark}${label}`;
}

function announce(message) {
  ui.announcer.textContent = message;
}

function renderSoundControl() {
  ui['sound-toggle'].setAttribute('aria-pressed', String(soundEnabled));
  buttonLabel(ui['sound-toggle'], soundEnabled ? 'Suara aktif' : 'Suara mati', soundEnabled ? soundOnIcon : soundOffIcon);
}

function enableAudio() {
  if (!soundEnabled) return;
  if (!audioContext) {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;
    try {
      audioContext = new AudioContextClass();
    } catch {
      return;
    }
    audioVolume = audioContext.createGain();
    audioVolume.connect(audioContext.destination);
  }
  audioVolume.gain.value = 1;
  if (audioContext.state !== 'running') audioContext.resume().catch(() => {});
}

function playTimerSound(kind) {
  if (!soundEnabled || audioContext?.state !== 'running') return;
  const sounds = {
    beat: { pitch: 520, length: .055, level: .08 },
    warning: { pitch: 830, length: .15, level: .18 },
    finish: { pitch: 620, endPitch: 970, length: .28, level: .16 }
  };
  const { pitch, endPitch = pitch, length, level } = sounds[kind];
  const now = audioContext.currentTime;
  const tone = audioContext.createOscillator();
  const envelope = audioContext.createGain();
  tone.frequency.setValueAtTime(pitch, now);
  tone.frequency.exponentialRampToValueAtTime(endPitch, now + length);
  envelope.gain.setValueAtTime(.001, now);
  envelope.gain.linearRampToValueAtTime(level, now + .01);
  envelope.gain.exponentialRampToValueAtTime(.001, now + length);
  tone.connect(envelope);
  envelope.connect(audioVolume);
  tone.start(now);
  tone.stop(now + length);
}

const stage = document.querySelector('.stage');
const auto = byId('auto');
const focusBtn = byId('focus');
const historyKey = 'hw-log-v1';
let records = [], completed = new Set(), skipped = new Set(), sessionId = 0;
let canSave = true;
try {
  records = JSON.parse(localStorage.getItem(historyKey) || '[]');
  auto.checked = localStorage.getItem('hw-auto') !== 'off';
} catch { canSave = false; }
if (!Array.isArray(records)) records = [];
function historyView() {
  const today = records.filter(r => new Date(r.id).toDateString() === new Date().toDateString());
  byId('today').textContent = 'Hari ini · ' + today.reduce((n,r)=>n+r.count,0) + ' gerakan selesai';
  byId('storage').textContent = canSave ? 'Tersimpan di browser ini. Hanya timer gerakan yang tuntas dihitung selesai.' : 'Penyimpanan tidak tersedia. Riwayat baru hanya tampil sampai halaman ditutup.';
  byId('log').replaceChildren(...records.map(r=>{
    const li = document.createElement('li');
    li.textContent = new Date(r.id).toLocaleString('id-ID',{day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'}) + ' · ' + r.name + ' · ' + r.count + '/' + r.total + ' selesai · ' + r.skips + ' dilewati';
    return li;
  }));
}
function record(done) {
  if (done) { completed.add(index); skipped.delete(index); }
  else if (!completed.has(index)) skipped.add(index);
  sessionId ||= Date.now();
  const row = {id:sessionId,name:document.querySelector('.mode-active strong').textContent,count:completed.size,total:currentPlan().moves.length,skips:skipped.size};
  records = [row,...records.filter(r=>r.id!==sessionId)];
  try { localStorage.setItem(historyKey,JSON.stringify(records)); } catch { canSave=false; }
  historyView();
}
function resetLog(){ completed.clear(); skipped.clear(); sessionId=0; }
historyView();
auto.onchange = () => {
  try { localStorage.setItem('hw-auto',auto.checked?'on':'off'); } catch {}
  if(auto.checked && status==='done') advance();
};
let synth;
try { synth=window.speechSynthesis; } catch {}
function speak(text) {
  if (!soundEnabled || !synth || !window.SpeechSynthesisUtterance) return;
  try {
    synth.cancel();
    const msg = new SpeechSynthesisUtterance(text);
    msg.lang = 'id-ID';
    const voice = synth.getVoices().find(v=>/^id([-_]|$)/i.test(v.lang));
    if(voice) msg.voice=voice;
    else if(synth.getVoices().length) return;
    synth.speak(msg);
  } catch {}
}
let lock, requesting=false;
async function keepAwake() {
  if(status!=='running'||document.hidden) {
    const old=lock; lock=null;
    if(old) await old.release().catch(()=>{});
    return;
  }
  if(lock || requesting || !navigator.wakeLock) return;
  requesting=true;
  try {
    const held=await navigator.wakeLock.request('screen');
    lock=held;
    held.onrelease=()=>{if(lock===held)lock=null;};
    if(status!=='running'||document.hidden) keepAwake();
  } catch {} finally { requesting=false; }
}
document.addEventListener('visibilitychange',()=>{
  if(document.hidden && status==='running') pauseTimer();
  keepAwake();
});
function focusMode(on) {
  document.body.classList.toggle('focused',on);
  focusBtn.setAttribute('aria-pressed',String(on));
  focusBtn.querySelector('span').textContent=on?'Keluar fokus':'Mode fokus';
  if(on) {
    if(document.documentElement.requestFullscreen && !document.fullscreenElement)
      document.documentElement.requestFullscreen().catch(()=>{});
    stage.scrollTop=0;
    ui.primary.focus({preventScroll:true});
  } else {
    if(document.fullscreenElement) document.exitFullscreen().catch(()=>{});
    stage.scrollIntoView({block:'center'});
  }
}
focusBtn.onclick=()=>focusMode(!document.body.classList.contains('focused'));
document.addEventListener('fullscreenchange',()=>{
  if(!document.fullscreenElement && document.body.classList.contains('focused')) focusMode(false);
});
document.addEventListener('keydown',e=>{
  if(e.key==='Escape' && document.body.classList.contains('focused')) focusMode(false);
});
function prepare() {
  phase='prep'; remaining=5000;
  resetDemo();
  startTimer(); playTimerSound('warning');
  speak('Bersiap. '+currentMove().title);
  announce('Bersiap lima detik. '+currentMove().title);
}
function advance(){
  openMove(index+1,false);
  prepare();
}
function repInfo(elapsed) {
  const m=currentMove();
  if(!m.reps) return null;
  const n=parseInt(m.reps,10), shoulder=m.key==='shoulder';
  const cycles=n*(shoulder?2:1);
  const pos=Math.min(cycles-0.000001,Math.max(0,elapsed/(m.seconds*1000)*cycles));
  const rep=Math.floor(pos);
  const path=shoulder?(rep<n?[0,1,2,3]:[3,4,5,6]):demos[m.key].poses.map((_,i)=>i);
  const step=(pos-rep)*(path.length-1), i=Math.floor(step);
  return {a:path[i],b:path[i+1],t:step-i,label:'Ulangan '+(rep%n+1)+' dari '+n+(shoulder?(rep<n?' · ke belakang':' · ke depan'):'')};
}

function displayTime() {
  const duration = phase==='prep'?5000:phase==='rest'?currentPlan().rest*1000:currentMove().seconds*1000;
  stage.style.setProperty('--arc',Math.max(0,remaining/duration*360)+'deg');
  const info = phase==='move' && status!=='ready' && repInfo(duration-remaining);
  if(info && ui.dose.textContent!==info.label) ui.dose.textContent=info.label;
  const seconds = Math.ceil(remaining / 1000);
  const minutes = String(Math.floor(seconds / 60)).padStart(2, '0');
  const formatted = `${minutes}:${String(seconds % 60).padStart(2, '0')}`;
  if (ui.time.textContent !== formatted) ui.time.textContent = formatted;

  const countdown = seconds > 0 && seconds <= countdownSeconds && (status === 'running' || status === 'paused');
  ui['timer-row'].toggleAttribute('data-countdown', countdown);
  const caption = phase==='prep'?'Bersiap':status==='done'?'Siap lanjut':countdown ? 'Detik terakhir' : phase === 'rest' ? 'Waktu istirahat'
    : currentMove().reps ? 'Batas waktu' : 'Waktu gerakan';
  if (ui['timer-caption'].textContent !== caption) ui['timer-caption'].textContent = caption;
}

function updateSequence() {
  ui['rest-summary'].textContent = `${currentPlan().rest} detik istirahat antargerakan`;
  ui.moves.replaceChildren(...currentPlan().moves.map((move, position) => {
    const item = document.createElement('li');
    const button = document.createElement('button');
    button.className = 'move-item';
    button.type = 'button';
    button.dataset.index = position;
    for (const [className, value] of [
      ['position', position + 1], ['move-name', move.title], ['move-dose', dose(move)]
    ]) {
      const span = document.createElement('span');
      span.className = className;
      span.textContent = value;
      button.append(span);
    }
    item.append(button);
    return item;
  }));
}

function updateDemoButton() {
  ui['demo-button'].hidden = false;
  const label = demoFrame ? 'Jeda contoh' : demoElapsed ? 'Lanjutkan contoh' : 'Putar contoh';
  buttonLabel(ui['demo-button'], label, demoFrame ? pauseIcon : playIcon);
}

function pauseDemo() {
  cancelAnimationFrame(demoFrame);
  demoFrame = 0;
  updateDemoButton();
}

function showDemoPose(index, next = index, progress = 0) {
  const key = currentMove().key;
  const label = demos[key].labels[progress > 0 ? next : index];
  drawExercise(key, index, next, progress);
  if (ui['demo-phase'].textContent !== label) ui['demo-phase'].textContent = label;
}

let motionOptIn=false;
function playDemo() {
  if (phase !== 'move' || (reducedMotion.matches && !motionOptIn) || demoFrame) return;

  const demo = demos[currentMove().key];
  const { hold, travel, stepLength } = demoTiming(demo);
  const start = performance.now() - demoElapsed;
  const animate = now => {
    if(status==='running' && currentMove().reps) {
      const r=repInfo(currentMove().seconds*1000-(deadline-now));
      showDemoPose(r.a,r.b,r.t*r.t*(3-2*r.t));
      demoFrame=requestAnimationFrame(animate);
      return;
    }
    demoElapsed = Math.max(0, now - start) % (demo.poses.length * stepLength);
    const pose = Math.floor(demoElapsed / stepLength);
    const next = (pose + 1) % demo.poses.length;
    const t = Math.max(0, (demoElapsed % stepLength - hold) / travel);
    const eased = t * t * (3 - 2 * t);
    demoPose = eased > 0 ? next : pose;
    showDemoPose(pose, next, eased);
    demoFrame = requestAnimationFrame(animate);
  };
  demoFrame = requestAnimationFrame(animate);
  updateDemoButton();
}

function resetDemo() {
  demoPose = 0;
  demoElapsed = 0;
  pauseDemo();
  if (phase === 'rest') drawExercise('rest');
  if (phase === 'move' || phase==='prep') showDemoPose(0);
}

function render() {
  keepAwake();
  stage.dataset.phase=phase;
  const preparing=phase==='prep';
  const resting = phase === 'rest';
  byId('track').replaceChildren(...currentPlan().moves.map((_,i)=>{
    const part=document.createElement('span');
    part.className=completed.has(i)?'complete':skipped.has(i)?'passed':i===index?'active':'';
    return part;
  }));
  const ended = phase === 'end';
  const move = currentMove();
  ui['stage-label'].textContent = ended ? 'SESI' : resting ? 'JEDA ANTARGERAKAN' : `GERAKAN ${index + 1} DARI ${currentPlan().moves.length}`;
  ui['stage-title'].textContent = ended ? (stopped ? 'Sesi diakhiri' : 'Sesi berakhir') : resting ? 'Waktu istirahat' : move.title;
  const state = { ready: 'Siap mulai', running: 'Berjalan', paused: 'Dijeda', done: 'Siap lanjut' };
  ui['timer-state'].hidden = ended;
  ui['timer-state'].dataset.state = status;
  ui['timer-state'].textContent = state[status];
  ui['exercise-body'].hidden = ended;
  ui['timer-row'].hidden = ended;
  ui['below-stage'].hidden = ended;
  ui.ending.hidden = !ended;
  if (ended) ui['ending-note'].textContent = stopped ? 'Kamu bisa kembali kapan saja.' : 'Ambil waktu untuk beristirahat sesuai kebutuhanmu.';
  ui.moves.querySelectorAll('button').forEach((button, position) => {
    if (position === index && phase === 'move') button.setAttribute('aria-current', 'step');
    else button.removeAttribute('aria-current');
  });
  if (ended) {
    ui['ending-note'].textContent=completed.size+' dari '+currentPlan().moves.length+' gerakan selesai · '+skipped.size+' dilewati';
    return;
  }
  ui['exercise-art'].setAttribute('aria-label', resting ? 'Ilustrasi istirahat' : `Animasi instruktur laki-laki: ${move.title.toLowerCase()}`);
  ui['demo-controls'].hidden = resting || status!=='ready';
  ui['demo-phase'].hidden = resting || preparing;
  ui.dose.textContent = resting ? `${currentPlan().rest} detik` : move.reps ? `${move.reps} · Sesuai kemampuan` : dose(move);
  ui.instruction.textContent = resting ? 'Atur napas dan rileks. Ambil waktu tambahan bila perlu.' : move.instruction;
  ui['next-move'].hidden = false;
  ui['next-move'].textContent=hasNext()?'Berikutnya · '+currentPlan().moves[index+1].title:'Gerakan terakhir';
  if (resting) ui['next-move'].textContent = `Berikutnya · ${currentPlan().moves[index + 1].title}`;
  const primaryLabels = { ready: 'Mulai timer', running: 'Jeda timer', paused: 'Lanjutkan timer', done: 'Mulai gerakan berikutnya' };
  buttonLabel(ui.primary, primaryLabels[status], status === 'running' ? pauseIcon : status === 'done' ? '' : playIcon);
  ui['early-rest'].hidden = preparing || resting || !hasNext() || status === 'ready';
  ui.skip.hidden = resting && status === 'done';
  if (!ui.skip.hidden) buttonLabel(ui.skip, resting ? 'Lewati istirahat' : 'Lewati gerakan', skipIcon);
  displayTime();
}

function clearTimer() {
  synth?.cancel();
  clearInterval(interval);
  interval = 0;
}

function openMove(position, message = true) {
  const focusWillHide = document.activeElement === ui['early-rest'] || ui['demo-controls'].contains(document.activeElement);
  clearTimer();
  index = position;
  phase = 'move';
  status = 'ready';
  remaining = currentMove().seconds * 1000;
  resetDemo();
  render();
  if (focusWillHide) ui.primary.focus();
  if (message) announce(`${currentMove().title}. Siap mulai.`);
}

function endSession(byChoice) {
  const shouldFocus = ui['timer-row'].contains(document.activeElement) || ui['below-stage'].contains(document.activeElement);
  clearTimer();
  if(document.body.classList.contains('focused')) focusMode(false);
  phase = 'end';
  stopped = byChoice;
  resetDemo();
  render();
  announce(ui['stage-title'].textContent);
  speak('Sesi berakhir');
  if (shouldFocus) ui['stage-title'].focus();
}

function startTimer() {
  clearTimer();
  status = 'running';
  lastTimerSecond = Math.ceil(remaining / 1000);
  deadline = performance.now() + remaining;
  interval = setInterval(tick, 100);
  playDemo();
  render();
}

function startRest() {
  const focusWillHide = document.activeElement === ui['early-rest'] || ui['demo-controls'].contains(document.activeElement);
  phase = 'rest';
  remaining = currentPlan().rest * 1000;
  resetDemo();
  startTimer();
  speak('Istirahat. Berikutnya, '+currentPlan().moves[index+1].title);
  announce(`Waktu istirahat. ${currentPlan().rest} detik.`);
  if (focusWillHide) ui.primary.focus();
}

function tick() {
  remaining = Math.max(0, deadline - performance.now());
  displayTime();
  const seconds = Math.ceil(remaining / 1000);
  if (seconds === lastTimerSecond) return;
  const previousSecond = lastTimerSecond;
  lastTimerSecond = seconds;

  if (seconds > 0) {
    if (seconds <= countdownSeconds) {
      playTimerSound('warning');
      if(previousSecond>countdownSeconds) speak('Lima detik lagi');
      if (previousSecond > countdownSeconds) announce(`Sisa ${seconds} detik.`);
    } else if (phase === 'move') {
      playTimerSound('beat');
    }
    return;
  }

  playTimerSound('finish');
  clearTimer();
  if(phase==='prep'){
    phase='move'; remaining=currentMove().seconds*1000;
    resetDemo(); startTimer(); speak('Mulai'); announce(currentMove().title+' dimulai.');
    return;
  }
  if(phase==='move') record(true);
  if (phase === 'rest') {
    if(auto.checked) return advance();
    speak('Tekan mulai jika sudah siap');
    const focusWillHide = document.activeElement === ui.skip;
    status = 'done';
    render();
    if (focusWillHide) ui.primary.focus();
    announce('Waktu istirahat habis. Gerakan berikutnya siap dipilih.');
  } else if (hasNext()) {
    startRest();
  } else {
    endSession(false);
  }
}

function pauseTimer() {
  remaining = Math.max(0, deadline - performance.now());
  if (remaining === 0) {
    tick();
    return;
  }
  clearTimer();
  status = 'paused';
  pauseDemo();
  render();
  announce('Timer dijeda.');
}

ui.primary.addEventListener('click', () => {
  if (status === 'running') {
    pauseTimer();
  } else if (status === 'done') {
    advance();
  } else {
    const wasPaused = status === 'paused';
    enableAudio();
    if(!wasPaused) {
      if(!document.body.classList.contains('focused')) focusMode(true);
      prepare();
      return;
    }
    startTimer();
    announce(wasPaused ? 'Timer dilanjutkan.' : 'Timer dimulai.');
  }
});

ui['sound-toggle'].addEventListener('click', () => {
  soundEnabled = !soundEnabled;
  try {
    localStorage.setItem(soundPreferenceKey, soundEnabled ? 'on' : 'off');
  } catch {
    // The preference still applies until this page closes.
  }
  if (soundEnabled) enableAudio();
  else { synth?.cancel(); if(audioVolume) audioVolume.gain.value=0; }
  renderSoundControl();
});

ui.skip.addEventListener('click', () => {
  const proceed=status==='running' && auto.checked;
  if(phase!=='rest') record(false);
  if (hasNext()) {
    openMove(index + 1);
    if(proceed) prepare();
  }
  else endSession(false);
});
ui['early-rest'].addEventListener('click', ()=>{record(false);startRest();});
ui.stop.addEventListener('click', () => endSession(true));
ui.restart.addEventListener('click', () => {
  resetLog(); openMove(0);
  ui['stage-title'].focus();
});
ui.moves.addEventListener('click', event => {
  const button = event.target.closest('button[data-index]');
  if (!button) return;
  if(phase==='end') resetLog();
  if (!button.hasAttribute('aria-current')) openMove(Number(button.dataset.index));
  if (stackedLayout.matches) {
    ui['stage-title'].focus({ preventScroll: true });
    ui['stage-title'].scrollIntoView({ block: 'start' });
  }
});

for (const button of modeButtons) {
  button.addEventListener('click', () => {
    if (button.dataset.mode === mode) return;
    resetLog(); mode = button.dataset.mode;
    modeButtons.forEach(option => {
      const selected = option === button;
      option.classList.toggle('mode-active', selected);
      option.setAttribute('aria-pressed', selected);
    });
    updateSequence();
    openMove(0, false);
    announce(`${button.querySelector('strong').textContent} dipilih. ${currentMove().title} siap dimulai.`);
  });
}

ui['demo-button'].addEventListener('click', () => {
  if (demoFrame) pauseDemo();
  else { motionOptIn=true; playDemo(); }
});
ui['demo-step'].addEventListener('click', () => {
  const demo = demos[currentMove().key];
  pauseDemo();
  demoPose = (demoPose + 1) % demo.poses.length;
  demoElapsed = demoPose * demoTiming(demo).stepLength;
  showDemoPose(demoPose);
  updateDemoButton();
  announce(demo.labels[demoPose]);
});
reducedMotion.addEventListener?.('change', () => {
  motionOptIn=false;
  resetDemo();

  if (status === 'running') playDemo();
});
ui['open-guide'].addEventListener('click', () => {
  if (status === 'running') pauseTimer();
  else pauseDemo();
  ui.guide.showModal();
});
ui['close-guide'].addEventListener('click', () => ui.guide.close());

renderSoundControl();
updateSequence();
openMove(0, false);
