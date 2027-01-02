// ===================== DATA =====================
const COSTUMES = [
  'assets/characters/1798592615044.png',
  'assets/characters/1798592618115.png',
  'assets/characters/1798592621126.png',
  'assets/characters/1798592623410.png',
  'assets/characters/1798592626682.png',
  'assets/characters/1798592629833.png',
  'assets/characters/1798592632707.png',
  'assets/characters/1798592635249.png',
  'assets/characters/1798592637391.png',
  'assets/characters/1798592641220.png'
];
const OUTFITS = ['Steampunk brown', 'Black gothic coat', 'Blue star gown + wand', 'Red royal cape', 'Green nature dress', 'Blue patterned coat', 'Harlequin jester', 'Pharaoh black gold', 'Ice white gown + crown', 'Phoenix black red'];
const MAX_PEOPLE = 100;
const CHARACTERS = Array.from({ length: MAX_PEOPLE }, (_, i) => ({
  id: i,
  gender: 'M',
  outfit: OUTFITS[i % OUTFITS.length],
  name: null,
  avatar: null,
  crown: false,
  occupied: false,
  likes: 0,
  lastActive: 0,
  customPos: null,
  customScale: 1,
  bodyImg: COSTUMES[i % COSTUMES.length]
}));

let totalPoints = 0;
let currentDJ = null;
let ws = null;
let wsManualClose = false;
let scale = 100;
let totalLikesSession = parseInt(localStorage.getItem('ballroomTotalLikes') || '0') || 0;
let goldenTimer = null;
let djEffectMode = parseInt(localStorage.getItem('ballroomDjEffect') || '1') || 0;
function setDjEffectAnimating(on) {
  const img = document.getElementById('dj-png-img');
  if (!img) return;
  let cls = '';
  if (on) {
    if (djEffectMode === 1) cls = 'dj-effect-salt';
    else if (djEffectMode === 2) cls = 'dj-effect-tilt';
    else if (djEffectMode === 3) cls = 'dj-effect-energetic';
  }
  const all = ['dj-effect-salt', 'dj-effect-tilt', 'dj-effect-energetic'];
  const current = all.find(c => img.classList.contains(c)) || '';
  if (current === cls) return;
  all.forEach(c => img.classList.remove(c));
  if (cls) img.classList.add(cls);
}

let profilePhotosFolder = [];

const RANDOM_NICKS = [
  'luna_star', 'darkprince', 'queen_rose', 'neon_wolf', 'ice_fairy',
  'golden_king', 'shadow_dancer', 'crystal_moon', 'fire_phoenix', 'velvet_night',
  'royal_ace', 'mystic_bloom', 'storm_rider', 'silver_fox', 'night_angel'
];

const PRESET_SCENES = {
  1: 'assets/scenes/scene1.jpeg',
  2: 'assets/scenes/scene2.jpeg',
  3: 'assets/scenes/scene3.jpeg'
};

// ===================== INIT =====================
function init() {
  document.getElementById('dj-name').textContent = 'CIOKO';
  clearAllDancers();
  renderCharacters();
  bindEvents();
  updateInfo();
  showFallback();
  loadCustomPositions();
  startPlaceRotation();
  startInactivityCleanup();
  preloadSounds();
  if (localStorage.getItem('autoConnect') !== 'false') {
    document.getElementById('auto-connect').checked = true;
    localStorage.setItem('autoConnect', 'true');
    setTimeout(connectWS, 600);
  }
}

function renderCharacters() {
  const container = document.getElementById('characters');
  container.innerHTML = '';
  CHARACTERS.forEach(c => {
    if (!c.occupied) return;
    const el = document.createElement('div');
    el.className = `character char-${c.id}` +
      (c.crown ? ' has-crown' : '') +
      (currentDJ === c.id ? ' dj-mode' : '');
    el.id = `char-${c.id}`;
    let bodyContent = '';
    if (c.bodyImg) {
      bodyContent = `<img class="body-img" src="${c.bodyImg}" alt="body">`;
    }
    const faceContent = c.avatar
      ? `<img src="${c.avatar}" alt="face">`
      : '😑';
    el.innerHTML = `
      <button class="remove-btn" data-remove-id="${c.id}" title="Scoate de pe ring">✕</button>
      <div class="crown">👑</div>
      <div class="likes">❤️ ${c.likes || 0}</div>
      <div class="name">${c.name || 'Invitat'}</div>
      <div class="body">
        ${bodyContent}
        <div class="face ${c.avatar ? 'has-avatar' : ''}">${faceContent}</div>
      </div>
    `;
    const col = c.id % 10;
    const row = Math.floor(c.id / 10);
    if (c.customPos) {
      el.style.left = c.customPos.left + '%';
      el.style.bottom = c.customPos.bottom + '%';
    } else {
      el.style.left = ((col + 0.5) * 10) + '%';
      el.style.bottom = (8 + row * 6.2) + '%';
    }
    el.style.zIndex = String(100 - row);
    el.style.transform = `translateX(-50%) scale(${(1 - row * 0.045) * (c.customScale || 1)})`;
    el.style.transformOrigin = 'bottom center';
    const bodyEl = el.querySelector('.body');
    if (bodyEl) {
      bodyEl.style.animationDelay = ((c.id % 10) * 0.09) + 's';
      bodyEl.style.animationDuration = (0.8 + (c.id % 5) * 0.07) + 's';
    }
    container.appendChild(el);
  });
}

function clearAllDancers() {
  CHARACTERS.forEach(c => {
    c.name = null;
    c.avatar = null;
    c.crown = false;
    c.occupied = false;
    c.likes = 0;
    c.lastActive = 0;
  });
  currentDJ = null;
  document.getElementById('dj-name').textContent = 'CIOKO';
}

function updateInfo() {
  const occupied = CHARACTERS.filter(c => c.occupied).length;
  const free = CHARACTERS.length - occupied;
  document.getElementById('scene-info').textContent = `Invitați pe scenă: ${occupied} / ${CHARACTERS.length}`;
  document.getElementById('points-info').textContent = `Puncte totale: ${totalPoints}`;
  document.getElementById('dj-info').textContent = `DJ actual: ${currentDJ !== null ? CHARACTERS[currentDJ].name : 'CIOKO'}`;
  document.getElementById('free-info').textContent = `Locuri libere: ${free}`;
  const totalEl = document.getElementById('total-likes-value');
  if (totalEl) totalEl.textContent = totalLikesSession.toLocaleString('ro-RO');
  const topEl = document.getElementById('top-fan-info');
  if (topEl) {
    const top = CHARACTERS.filter(x => x.occupied).sort((a, b) => (b.likes || 0) - (a.likes || 0))[0];
    if (top) {
      const next = [30, 50, 100, 500].find(t => (top.likes || 0) < t);
      topEl.textContent = `🏆 Top fan: ${top.name} • ❤️ ${top.likes || 0}` + (next ? ` • următorul prag: ${next} tap-uri` : ' • prag maxim atins 🏆');
    } else {
      topEl.textContent = '🏆 Top fan: —';
    }
  }
}

function addLikesTo(target, amt) {
  if (!target) return 0;
  const before = target.likes || 0;
  target.likes = before + amt;
  target.lastActive = Date.now();
  totalLikesSession += amt;
  try { localStorage.setItem('ballroomTotalLikes', String(totalLikesSession)); } catch (e) {}
  return before;
}

function dancersJump(big) {
  document.querySelectorAll('.character').forEach((el, i) => {
    setTimeout(() => {
      el.classList.remove('jump');
      void el.offsetWidth;
      el.classList.add('jump');
      setTimeout(() => el.classList.remove('jump'), 900);
    }, i * 70);
  });
}

function showGoldenTitle(ms) {
  const el = document.getElementById('golden-title');
  if (!el) return;
  el.style.display = 'block';
  const btn = document.getElementById('btn-golden');
  if (btn) btn.textContent = '✨ LA MULȚI ANI 2027: ON';
  if (goldenTimer) { clearTimeout(goldenTimer); goldenTimer = null; }
  if (ms) {
    goldenTimer = setTimeout(() => {
      el.style.display = 'none';
      const b = document.getElementById('btn-golden');
      if (b) b.textContent = '✨ LA MULȚI ANI 2027: OFF';
    }, ms);
  }
}

function launchBigFireworks() {
  const scene = document.getElementById('scene');
  if (!scene) return;
  const colors = ['#ff2d95', '#00f0ff', '#a855f7', '#f59e0b', '#4ade80', '#ffffff', '#fbbf24'];
  [12, 30, 50, 70, 88].forEach((xPct, burstIdx) => {
    setTimeout(() => {
      for (let i = 0; i < 30; i++) {
        const p = document.createElement('span');
        p.className = 'firework-big';
        const ang = (Math.PI * 2 * i) / 30 + Math.random() * 0.3;
        const dist = 70 + Math.random() * 90;
        p.style.setProperty('--dx', Math.cos(ang) * dist + 'px');
        p.style.setProperty('--dy', (Math.sin(ang) * dist - 30) + 'px');
        p.style.background = colors[(i + burstIdx) % colors.length];
        p.style.left = xPct + '%';
        p.style.top = (18 + (burstIdx % 3) * 12) + '%';
        scene.appendChild(p);
        setTimeout(() => p.remove(), 1250);
      }
    }, burstIdx * 180);
  });
}

function loadCustomPositions() {
  try {
    const saved = JSON.parse(localStorage.getItem('ballroomCustomPos') || '{}');
    CHARACTERS.forEach(c => { if (saved[c.id]) { c.customPos = saved[c.id].p || null; c.customScale = saved[c.id].s || 1; } });
  } catch (e) {}
}
function saveCustomPositions() {
  try {
    const obj = {};
    CHARACTERS.forEach(c => { if (c.customPos || (c.customScale && c.customScale !== 1)) obj[c.id] = { p: c.customPos, s: c.customScale }; });
    localStorage.setItem('ballroomCustomPos', JSON.stringify(obj));
  } catch (e) {}
}

function cleanupInactive() {
  const now = Date.now();
  const idle = CHARACTERS.filter(c => c.occupied && c.lastActive && (now - c.lastActive > 10 * 60 * 1000));
  if (!idle.length) return;
  idle.forEach(c => {
    if (currentDJ === c.id) { currentDJ = null; document.getElementById('dj-name').textContent = 'CIOKO'; }
    c.name = null; c.avatar = null; c.crown = false; c.occupied = false; c.likes = 0; c.lastActive = 0;
  });
  renderCharacters();
  updateInfo();
  showToast(`⏰ ${idle.length} persoană(i) inactivă(e) au fost scoase de pe ring`);
}
function startInactivityCleanup() {
  setInterval(cleanupInactive, 30000);
}

// ===================== BACKGROUND =====================
function showFallback() {
  document.getElementById('bg-image').style.display = 'none';
  document.getElementById('bg-video').style.display = 'none';
  document.getElementById('bg-fallback').style.display = 'block';
}

function setImageBackground(url) {
  const img = document.getElementById('bg-image');
  const video = document.getElementById('bg-video');
  const fallback = document.getElementById('bg-fallback');
  video.pause();
  video.style.display = 'none';
  video.src = '';
  img.onload = () => {
    img.style.display = 'block';
    fallback.style.display = 'none';
  };
  img.onerror = () => {
    showFallback();
    showToast('Nu s-a putut încărca imaginea');
  };
  img.src = url;
}

function setVideoBackground(url) {
  const img = document.getElementById('bg-image');
  const video = document.getElementById('bg-video');
  const fallback = document.getElementById('bg-fallback');
  img.style.display = 'none';
  img.src = '';
  video.onloadeddata = () => {
    video.style.display = 'block';
    fallback.style.display = 'none';
    video.play().catch(() => {});
  };
  video.onerror = () => {
    showFallback();
    showToast('Nu s-a putut încărca video-ul');
  };
  video.src = url;
}

function applyPresetScene(num) {
  if (num === 0) {
    showFallback();
    return;
  }
  const path = PRESET_SCENES[num];
  if (!path) return;
  const testImg = new Image();
  testImg.onload = () => setImageBackground(path);
  testImg.onerror = () => {
    showFallback();
    showToast('Poza nu e încă urcată în assets/scenes/. Folosește Upload Fundal.');
  };
  testImg.src = path;
}

// ===================== CHAT JOIN =====================
function onChatJoin(nickname, avatar = null) {
  const nick = (nickname || 'Invitat').trim();
  const already = CHARACTERS.find(c => c.name === nick);
  if (already) {
    already.lastActive = Date.now();
    showToast(`${nick} e deja pe ring`);
    return false;
  }
  const freeChar = CHARACTERS.find(c => !c.occupied);
  if (freeChar) {
    freeChar.name = nick;
    freeChar.avatar = avatar || tryGetFaceFromFolder(nick);
    freeChar.occupied = true;
    freeChar.crown = false;
    freeChar.lastActive = Date.now();
    renderCharacters();
    updateInfo();
    setTimeout(() => {
      const el = document.getElementById(`char-${freeChar.id}`);
      if (el) {
        el.style.opacity = '0';
        el.style.transform += ' translateY(25px)';
        requestAnimationFrame(() => {
          el.style.transition = 'all 0.45s ease';
          el.style.opacity = '1';
          el.style.transform = el.style.transform.replace(' translateY(25px)', '');
        });
      }
    }, 30);
    showToast(`💃 ${nick} a intrat pe ring!`);
        setTimeout(() => botVisualComment(nick, freeChar.avatar), 7000);
    return true;
  } else {
    showToast(`⏳ ${nick} așteaptă – ring-ul e plin (${CHARACTERS.length}/${CHARACTERS.length})`);
    return false;
  }
}

function tryGetFaceFromFolder(nick) {
  if (profilePhotosFolder.length > 0) {
    const photo = profilePhotosFolder.shift();
    return photo.url || photo;
  }
  return null;
}

// ===================== SCOATERE MANUALA + ROTIRE LOCURI =====================
function removeCharacter(id) {
  const c = CHARACTERS[Number(id)];
  if (!c || !c.occupied) return;
  const nick = c.name || 'Invitat';
  if (currentDJ === c.id) {
    currentDJ = null;
    document.getElementById('dj-name').textContent = 'CIOKO';
  }
  c.name = null;
  c.avatar = null;
  c.crown = false;
  c.occupied = false;
  c.likes = 0;
  c.lastActive = 0;
  c.customPos = null;
  c.customScale = 1;
  saveCustomPositions();
  renderCharacters();
  updateInfo();
  showToast(`✕ ${nick} a fost scos de pe ring`);
}

function rotatePlaces() {
  const occupied = CHARACTERS.filter(c => c.occupied);
  if (occupied.length < 2) return;
  const people = occupied.map(c => ({ name: c.name, avatar: c.avatar, crown: c.crown, likes: c.likes || 0, lastActive: c.lastActive || Date.now(), wasDJ: currentDJ === c.id }));
  CHARACTERS.forEach(c => { c.name = null; c.avatar = null; c.crown = false; c.occupied = false; c.likes = 0; c.lastActive = 0; c.customPos = null; c.customScale = 1; });
  people.forEach((p, i) => {
    const target = occupied[(i + 1) % occupied.length];
    target.name = p.name;
    target.avatar = p.avatar;
    target.crown = p.crown;
    target.likes = p.likes;
    target.lastActive = p.lastActive;
    target.occupied = true;
    if (p.wasDJ) {
      currentDJ = target.id;
      document.getElementById('dj-name').textContent = p.name;
    }
  });
  renderCharacters();
  updateInfo();
  showToast('💃 Locurile s-au rotit pe ring!');
}

function startPlaceRotation() {
  setInterval(rotatePlaces, 5 * 60 * 1000);
}

// ===================== EVENTS =====================
function bindEvents() {
  document.getElementById('characters').addEventListener('click', (e) => {
    const btn = e.target.closest('.remove-btn');
    if (btn) removeCharacter(btn.dataset.removeId);
  });
  const panel = document.getElementById('panel');
  const showPanelBtn = document.getElementById('show-panel-btn');
  function setPanelVisible(visible) {
    panel.classList.toggle('hidden-panel', !visible);
    panel.classList.remove('collapsed');
    showPanelBtn.classList.toggle('visible', !visible);
  }
  document.getElementById('toggle-panel').addEventListener('click', () => setPanelVisible(false));
  document.getElementById('btn-panel-onoff').addEventListener('click', () => setPanelVisible(false));
  showPanelBtn.addEventListener('click', () => setPanelVisible(true));
  const sceneEl = document.getElementById('scene');
  async function toggleSceneFullscreen() {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else {
        await sceneEl.requestFullscreen();
      }
    } catch (e) {
      showToast('Nu s-a putut intra în fullscreen (permite în browser)');
    }
  }
  ['btn-fullscreen', 'btn-fullscreen-2', 'scene-fullscreen-btn'].forEach(id => {
    document.getElementById(id)?.addEventListener('click', toggleSceneFullscreen);
  });
  document.addEventListener('fullscreenchange', () => {
    const inFs = !!document.fullscreenElement;
    const label = inFs ? '⛶ Ieși din fullscreen' : '⛶ Fullscreen scenă';
    const b2 = document.getElementById('btn-fullscreen-2');
    if (b2) b2.textContent = label;
    const sb = document.getElementById('scene-fullscreen-btn');
    if (sb) sb.textContent = inFs ? '⛶ Ieși' : '⛶ Fullscreen';
  });
  document.addEventListener('keydown', (e) => {
    if (['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)) return;
    if (e.key.toLowerCase() === 'h') setPanelVisible(panel.classList.contains('hidden-panel'));
    if (e.key.toLowerCase() === 'f') toggleSceneFullscreen();
  });
  const slider = document.getElementById('scale-slider');
  slider.addEventListener('input', (e) => {
    scale = +e.target.value;
    document.getElementById('scale-value').textContent = scale;
    document.getElementById('scene').style.transform = `scale(${scale / 100})`;
  });
  document.getElementById('btn-reset-scale').addEventListener('click', () => {
    scale = 100;
    slider.value = 100;
    document.getElementById('scale-value').textContent = 100;
    document.getElementById('scene').style.transform = 'scale(1)';
  });
  document.getElementById('scene-select').addEventListener('change', (e) => {
    const val = e.target.value;
    if (val === 'custom') {
      showToast('Folosește butonul Upload Fundal');
    } else {
      applyPresetScene(+val);
    }
  });
  document.getElementById('bg-upload').addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    if (file.type.startsWith('video/')) {
      setVideoBackground(url);
      document.getElementById('scene-select').value = 'custom';
      showToast('Video fundal activat (loop)');
    } else if (file.type.startsWith('image/')) {
      setImageBackground(url);
      document.getElementById('scene-select').value = 'custom';
      showToast('Fundal foto activat');
    } else {
      showToast('Format nesuportat');
    }
  });
  document.getElementById('btn-gong').addEventListener('click', () => {
    playGong();
    document.getElementById('round-number').value = +document.getElementById('round-number').value + 1;
    showToast('🎶 Dansul a început!');
  });
  document.getElementById('btn-invite').addEventListener('click', () => {
    document.querySelectorAll('.character').forEach((el, i) => {
      el.style.transform += ' translateY(-16px)';
      setTimeout(() => {
        el.style.transform = el.style.transform.replace(' translateY(-16px)', '');
      }, 450 + i * 35);
    });
    showToast('💃 Dansatorii se mișcă!');
  });
  document.getElementById('btn-reset-round').addEventListener('click', () => {
    clearAllDancers();
    totalPoints = 0;
    renderCharacters();
    updateInfo();
    showToast('Ring golit complet');
  });
  document.getElementById('btn-clear-crowns').addEventListener('click', () => {
    CHARACTERS.forEach(c => c.crown = false);
    renderCharacters();
    showToast('Coroane resetate');
  });
  document.getElementById('btn-random-faces').addEventListener('click', () => {
    renderCharacters();
    showToast('Re-randat');
  });
  document.getElementById('btn-connect').addEventListener('click', connectWS);
  document.getElementById('btn-disconnect').addEventListener('click', disconnectWS);
  document.getElementById('btn-test-audio').addEventListener('click', () => {
    playGong();
    getAudioCtx();
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      botSpeak('Audio pornit. Botul vorbitor este gata!');
    }
  });
  document.getElementById('auto-connect').addEventListener('change', (e) => {
    localStorage.setItem('autoConnect', e.target.checked);
  });
  document.getElementById('btn-sim-join').addEventListener('click', () => {
    const nick = document.getElementById('sim-nick').value.trim() || 'Invitat';
    const avatar = document.getElementById('sim-avatar').value.trim() || null;
    onChatJoin(nick, avatar);
  });
  document.getElementById('btn-sim-50').addEventListener('click', () => simulateGift(50));
  document.getElementById('btn-sim-100').addEventListener('click', () => simulateGift(100));
  document.getElementById('btn-sim-share').addEventListener('click', () => {
    totalPoints += 500;
    updateInfo();
    playSoundFile('share', playCrownSound);
    showToast('+500 puncte (Share live)');
  });
  document.getElementById('btn-sim-multi').addEventListener('click', () => {
    let added = 0;
    for (let i = 0; i < 5; i++) {
      const nick = RANDOM_NICKS[Math.floor(Math.random() * RANDOM_NICKS.length)] + Math.floor(Math.random() * 90);
      if (onChatJoin(nick)) added++;
      else break;
    }
    if (added > 0) showToast(`✨ ${added} invitați au intrat pe ring`);
  });
  document.getElementById('sound-upload').addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    const audio = document.getElementById('custom-sound');
    audio.src = url;
    audio.style.display = 'block';
    audio.play();
  });
  document.getElementById('btn-orient-landscape').addEventListener('click', () => {
    document.body.classList.remove('portrait-mode');
    showToast('▭ Scenă orizontală');
  });
  document.getElementById('btn-orient-portrait').addEventListener('click', () => {
    document.body.classList.add('portrait-mode');
    showToast('▯ Scenă verticală 9:16');
  });
  document.getElementById('btn-host-mute').addEventListener('click', (e) => {
    botHostTalking = !botHostTalking;
    e.currentTarget.textContent = botHostTalking ? '🎤 Vorbesc eu acum: ON' : '🎤 Vorbesc eu acum: OFF';
    if (botHostTalking && 'speechSynthesis' in window) window.speechSynthesis.cancel();
    if (!botHostTalking) botSpeak('Am revenit! Scrieti-ne in comentarii!');
  });
  const webcamPopup = document.getElementById('webcam-popup');
  const webcamVideo = document.getElementById('webcam-video');
  const webcamBtn = document.getElementById('btn-webcam');
  let webcamStream = null;
  async function setWebcam(on) {
    if (on) {
      try {
        webcamStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
        webcamVideo.srcObject = webcamStream;
        webcamPopup.style.display = 'block';
        webcamBtn.textContent = '📷 Camera Web: ON';
        webcamBtn.classList.add('btn-primary');
      } catch (err) {
        showToast('Nu s-a putut porni camera (permite accesul în browser)');
      }
    } else {
      if (webcamStream) { webcamStream.getTracks().forEach(t => t.stop()); webcamStream = null; }
      webcamVideo.srcObject = null;
      webcamPopup.style.display = 'none';
      webcamBtn.textContent = '📷 Camera Web: OFF';
      webcamBtn.classList.remove('btn-primary');
    }
  }
  webcamBtn.addEventListener('click', () => setWebcam(!webcamStream));
  document.getElementById('webcam-close').addEventListener('click', () => setWebcam(false));
  const webcamHeader = document.getElementById('webcam-header');
  let camDrag = null;
  webcamHeader.addEventListener('pointerdown', (e) => {
    if (e.target.id === 'webcam-close') return;
    const r = webcamPopup.getBoundingClientRect();
    const sr = sceneEl.getBoundingClientRect();
    camDrag = { dx: e.clientX - r.left, dy: e.clientY - r.top, sw: sr.width, sh: sr.height };
    webcamHeader.setPointerCapture(e.pointerId);
  });
  webcamHeader.addEventListener('pointermove', (e) => {
    if (!camDrag) return;
    const sr = sceneEl.getBoundingClientRect();
    webcamPopup.style.left = ((e.clientX - sr.left - camDrag.dx) / camDrag.sw * 100) + '%';
    webcamPopup.style.top = ((e.clientY - sr.top - camDrag.dy) / camDrag.sh * 100) + '%';
    webcamPopup.style.right = 'auto';
    webcamPopup.style.bottom = 'auto';
  });
  webcamHeader.addEventListener('pointerup', () => camDrag = null);
  const webcamResize = document.getElementById('webcam-resize');
  let camResize = null;
  webcamResize.addEventListener('pointerdown', (e) => {
    const r = webcamPopup.getBoundingClientRect();
    camResize = { x: e.clientX, y: e.clientY, w: r.width, h: r.height };
    webcamResize.setPointerCapture(e.pointerId);
    e.stopPropagation();
  });
  webcamResize.addEventListener('pointermove', (e) => {
    if (!camResize) return;
    webcamPopup.style.width = Math.max(140, camResize.w + (e.clientX - camResize.x)) + 'px';
    webcamPopup.style.height = Math.max(100, camResize.h + (e.clientY - camResize.y)) + 'px';
  });
  webcamResize.addEventListener('pointerup', () => camResize = null);
    // v17: Webcam Online (telefon) — fereastra Viewer peste scena Ballroom
  const onlinePopup = document.getElementById('online-popup');
  const onlineVideo = document.getElementById('online-video');
  const onlineStatus = document.getElementById('online-status');
  const onlineSoundBtn = document.getElementById('online-sound');
  const onlineBtn = document.getElementById('btn-online-webcam');
  let onlineOpen = false;
  let onlinePeer = null, onlineCall = null, onlineData = null, onlineRetry = null;
  const ONLINE_ROOM = 'djcioko-onlinechat-live';
  function onlineSetStatus(t) { if (onlineStatus) onlineStatus.textContent = t; }
  function onlineAttach(stream) {
    if (!stream) return;
    onlineVideo.srcObject = stream;
    onlineVideo.play().catch(() => {});
    onlineSetStatus('🔴 LIVE de pe telefon');
  }
  function onlineDisconnect() {
    if (onlineRetry) { clearTimeout(onlineRetry); onlineRetry = null; }
    try { if (onlineCall) onlineCall.close(); } catch (_) {}
    try { if (onlineData) onlineData.close(); } catch (_) {}
    try { if (onlinePeer) onlinePeer.destroy(); } catch (_) {}
    onlineCall = null; onlineData = null; onlinePeer = null;
    try { onlineVideo.srcObject = null; } catch (_) {}
  }
   function onlineScheduleRetry(reason, delayMs, recreate) {
    if (!onlineOpen) return;
    if (reason) onlineSetStatus(reason);
    if (onlineRetry) return;
    onlineRetry = setTimeout(() => {
      onlineRetry = null;
      if (!onlineOpen) return;
      if (recreate) { onlineDisconnect(); onlineConnect(); }
      else onlineTryCall();
    }, delayMs || 4000);
  }
  function onlineTryCall() {
    if (!onlineOpen || !onlinePeer || onlinePeer.destroyed) return;
    if (onlineCall && onlineCall.open) return;
    let call = null;
    try {
      call = onlinePeer.call(ONLINE_ROOM, new MediaStream(), { offerToReceiveAudio: true, offerToReceiveVideo: true });
    } catch (_) { call = null; }
    if (!call) { onlineScheduleRetry('Nu s-a putut crea apelul. Reîncerc...', 4000, false); return; }
    onlineCall = call;
    if (call.peerConnection) {
      call.peerConnection.ontrack = (ev) => {
        if (ev.streams && ev.streams[0]) onlineAttach(ev.streams[0]);
        else if (ev.track) {
          if (!(onlineVideo.srcObject instanceof MediaStream)) onlineVideo.srcObject = new MediaStream();
          onlineVideo.srcObject.addTrack(ev.track);
          onlineAttach(onlineVideo.srcObject);
        }
      };
      call.peerConnection.oniceconnectionstatechange = () => {
        const st = call.peerConnection ? call.peerConnection.iceConnectionState : '';
        if (st === 'failed' || st === 'disconnected') {
          if (onlineCall === call) onlineCall = null;
          onlineScheduleRetry('Conexiune picată (' + st + '). Reîncerc...', 4000, false);
        }
      };
    }
    call.on('stream', onlineAttach);
    call.on('close', () => {
      if (onlineCall === call) onlineCall = null;
      onlineScheduleRetry('Transmisia s-a oprit. Reîncerc...', 4000, false);
    });
    call.on('error', (err) => {
      if (onlineCall === call) onlineCall = null;
      onlineScheduleRetry('Eroare apel: ' + ((err && err.message) || err), 4000, false);
    });
  }
  function onlineConnect() {
    if (!onlineOpen || typeof Peer === 'undefined') return;
    if (onlinePeer && !onlinePeer.destroyed) { onlineTryCall(); return; }
    onlineSetStatus('Se conectează la serverul LIVE...');
    const peer = new Peer(undefined, {
      debug: 0,
      host: '0.peerjs.com',
      port: 443,
      secure: true,
      path: '/',
      config: { iceServers: [
        { urls: 'stun:stun.l.google.com:19302' },
        { urls: 'stun:stun1.l.google.com:19302' }
      ]}
    });
    onlinePeer = peer;
    peer.on('open', () => {
      if (!onlineOpen || peer !== onlinePeer) return;
      onlineSetStatus('Așteptare LIVE de pe telefon...');
      try {
        onlineData = peer.connect(ONLINE_ROOM, { reliable: true });
        onlineData.on('open', () => { try { onlineData.send({ action: 'requestStream' }); } catch (_) {} });
      } catch (_) {}
      onlineTryCall();
    });
    peer.on('disconnected', () => {
      if (!onlineOpen || peer !== onlinePeer) return;
      onlineSetStatus('Reconectare la serverul LIVE...');
      try { peer.reconnect(); } catch (_) {}
    });
    peer.on('call', (incoming) => {
      try { incoming.answer(); } catch (_) {}
      incoming.on('stream', onlineAttach);
    });
    peer.on('error', (err) => {
      if (peer !== onlinePeer) return;
      const t = (err && err.type) || '';
      if (t === 'peer-unavailable') {
        onlineScheduleRetry('Telefonul nu este LIVE încă. Aștept...', 3000, false);
      } else if (t === 'network' || t === 'server-error' || t === 'socket-error' || t === 'socket-closed') {
        onlineScheduleRetry('Eroare rețea la serverul LIVE. Reîncerc...', 5000, true);
      } else {
        onlineSetStatus('Eroare conexiune: ' + ((err && (err.type || err.message)) || err));
      }
    });
  }
  function ensurePeerJs(done) {
    if (typeof Peer !== 'undefined') { done(); return; }
    const s = document.createElement('script');
    s.src = 'https://unpkg.com/peerjs@1.5.4/dist/peerjs.min.js';
    s.onload = done;
    s.onerror = () => onlineSetStatus('Nu s-a putut încărca PeerJS (verifică internetul).');
    document.head.appendChild(s);
  }
  function setOnline(on) {
    onlineOpen = on;
    if (on) {
      onlinePopup.style.display = 'block';
      onlineBtn.textContent = '📡 Webcam Online Telefon: ON';
      onlineBtn.classList.add('btn-primary');
      onlineSetStatus('Se încarcă conexiunea LIVE...');
      ensurePeerJs(onlineConnect);
    } else {
      onlinePopup.style.display = 'none';
      onlineBtn.textContent = '📡 Webcam Online Telefon: OFF';
      onlineBtn.classList.remove('btn-primary');
      onlineDisconnect();
    }
  }
  onlineSoundBtn.addEventListener('click', () => {
    onlineVideo.muted = !onlineVideo.muted;
    onlineSoundBtn.textContent = onlineVideo.muted ? '🔇 Sunet OFF' : '🔊 Sunet ON';
    if (onlineVideo.srcObject) onlineVideo.play().catch(() => {});
  });
 
  // Camera Online = VDO.Ninja live (vwYaCBSJ); PeerJS ramane in cod, nefolosit de buton
  onlineBtn.addEventListener('click', () => setVdoOnline(!vdoOnlineOpen));
  document.getElementById('online-close').addEventListener('click', () => setOnline(false));

  // VDO.Ninja LIVE — view fix comandat de utilizator
  const vdoPopup = document.getElementById('vdo-popup');
  const vdoFrame = document.getElementById('vdo-frame');
  const vdoStatusEl = document.getElementById('vdo-status');
  const VDO_VIEW_URL = 'https://vdo.ninja/?view=vwYaCBSJ&mutespeaker=0&volume=100';
  let vdoOnlineOpen = false;
  function vdoSetStatus(t) { if (vdoStatusEl) vdoStatusEl.textContent = t; }
  function setVdoOnline(on) {
    vdoOnlineOpen = !!on;
    if (vdoOnlineOpen) {
      vdoPopup.style.display = 'block';
      vdoPopup.style.left = '16px'; vdoPopup.style.right = 'auto'; vdoPopup.style.bottom = '90px'; vdoPopup.style.top = 'auto';
      try { vdoFrame.setAttribute('src', VDO_VIEW_URL); } catch (e) { vdoFrame.src = VDO_VIEW_URL; }
      onlineBtn.textContent = '📡 Camera Online (VDO.Ninja): ON';
      onlineBtn.classList.add('btn-primary');
      vdoSetStatus('🔴 Se încarcă VDO.Ninja (vwYaCBSJ)... Dacă rămâne negru: ești LIVE pe push? Apasă ⧉ din colțul ferestrei ca să-l deschizi în filă nouă.');
    } else {
      vdoPopup.style.display = 'none';
      try { vdoFrame.removeAttribute('src'); } catch (e) {}
      onlineBtn.textContent = '📡 Camera Online (VDO.Ninja): OFF';
      onlineBtn.classList.remove('btn-primary');
      vdoSetStatus('VDO.Ninja oprit.');
    }
  }
  document.getElementById('vdo-open')?.addEventListener('click', (e) => { e.stopPropagation(); try { window.open(VDO_VIEW_URL, '_blank', 'noopener'); } catch (err) {} });
  vdoFrame?.addEventListener('load', () => { if (vdoOnlineOpen) { vdoSetStatus(''); try { setVdoSound(vdoSoundOn); } catch (e) {} } });

  // v33: Mic + Sunet VDO.Ninja ON/OFF prin API oficial postMessage (docs.vdo.ninja iframe-api)
  let vdoMicOn = true;
  let vdoSoundOn = true;
  function vdoSend(msg) { try { if (vdoFrame && vdoFrame.contentWindow) { let _org = '*'; try { _org = new URL(vdoFrame.getAttribute('src') || VDO_VIEW_URL).origin; } catch (e) {} vdoFrame.contentWindow.postMessage(msg, _org); } } catch (e) {} }
  function vdoSyncMicSoundBtns() {
    const pm = document.getElementById('vdo-mic-btn'); if (pm) pm.textContent = vdoMicOn ? '🎤 ON' : '🎤 OFF';
    const ps = document.getElementById('vdo-sound-btn'); if (ps) ps.textContent = vdoSoundOn ? '🔊 ON' : '🔇 OFF';
    const bm = document.getElementById('btn-vdo-mic'); if (bm) { bm.textContent = vdoMicOn ? '🎤 Mic VDO.Ninja: ON' : '🎤 Mic VDO.Ninja: OFF'; bm.classList.toggle('btn-primary', vdoMicOn); }
    const bs = document.getElementById('btn-vdo-sound'); if (bs) { bs.textContent = vdoSoundOn ? '🔊 Sunet VDO.Ninja: ON' : '🔇 Sunet VDO.Ninja: OFF'; bs.classList.toggle('btn-primary', vdoSoundOn); }
  }
  function setVdoMic(on) { vdoMicOn = !!on; vdoSend({ action: 'mic', value: vdoMicOn ? 'true' : 'false' }); vdoSend({ mic: vdoMicOn }); vdoSyncMicSoundBtns(); showToast(vdoMicOn ? '🎤 Mic VDO.Ninja: ON' : '🎤 Mic VDO.Ninja: OFF'); }
  function setVdoSound(on) { vdoSoundOn = !!on; vdoSend({ action: 'volume', value: vdoSoundOn ? 100 : 0 }); vdoSend({ mute: !vdoSoundOn }); vdoSyncMicSoundBtns(); showToast(vdoSoundOn ? '🔊 Sunet VDO.Ninja: ON' : '🔇 Sunet VDO.Ninja: OFF'); }
  document.getElementById('vdo-mic-btn')?.addEventListener('click', (e) => { e.stopPropagation(); setVdoMic(!vdoMicOn); });
  document.getElementById('vdo-sound-btn')?.addEventListener('click', (e) => { e.stopPropagation(); setVdoSound(!vdoSoundOn); });
  document.getElementById('btn-vdo-mic')?.addEventListener('click', () => setVdoMic(!vdoMicOn));
  document.getElementById('btn-vdo-sound')?.addEventListener('click', () => setVdoSound(!vdoSoundOn));
  vdoSyncMicSoundBtns();


  document.getElementById('vdo-close')?.addEventListener('click', () => setVdoOnline(false));
  const vdoHeader = document.getElementById('vdo-header');
  let vdoDrag = null;
  vdoHeader?.addEventListener('pointerdown', (e) => {
    if (e.target.id === 'vdo-close' || e.target.id === 'vdo-open' || e.target.id === 'vdo-mic-btn' || e.target.id === 'vdo-sound-btn') return;
    const r = vdoPopup.getBoundingClientRect(); const sr = sceneEl.getBoundingClientRect();
    vdoDrag = { dx: e.clientX - r.left, dy: e.clientY - r.top, sw: sr.width, sh: sr.height };
    vdoHeader.setPointerCapture(e.pointerId);
  });
  vdoHeader?.addEventListener('pointermove', (e) => {
    if (!vdoDrag) return;
    const sr = sceneEl.getBoundingClientRect();
    vdoPopup.style.left = ((e.clientX - sr.left - vdoDrag.dx) / vdoDrag.sw * 100) + '%';
    vdoPopup.style.top = ((e.clientY - sr.top - vdoDrag.dy) / vdoDrag.sh * 100) + '%';
    vdoPopup.style.right = 'auto'; vdoPopup.style.bottom = 'auto';
  });
  vdoHeader?.addEventListener('pointerup', () => { vdoDrag = null; });
  const vdoResize = document.getElementById('vdo-resize');
  let vdoResizeDrag = null;
  vdoResize?.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    const r = vdoPopup.getBoundingClientRect();
    vdoResizeDrag = { x: e.clientX, y: e.clientY, w: r.width, h: r.height };
    vdoResize.setPointerCapture(e.pointerId);
  });
  vdoResize?.addEventListener('pointermove', (e) => {
    if (!vdoResizeDrag) return;
    vdoPopup.style.width = Math.max(220, vdoResizeDrag.w + (e.clientX - vdoResizeDrag.x)) + 'px';
    vdoPopup.style.height = Math.max(150, vdoResizeDrag.h + (e.clientY - vdoResizeDrag.y)) + 'px';
  });
  vdoResize?.addEventListener('pointerup', () => { vdoResizeDrag = null; });

  const onlineHeader = document.getElementById('online-header');
  let onlineDrag = null;
  onlineHeader.addEventListener('pointerdown', (e) => {
    if (e.target.id === 'online-close') return;
    const r = onlinePopup.getBoundingClientRect();
    const sr = sceneEl.getBoundingClientRect();
    onlineDrag = { dx: e.clientX - r.left, dy: e.clientY - r.top, sw: sr.width, sh: sr.height };
    onlineHeader.setPointerCapture(e.pointerId);
  });
  onlineHeader.addEventListener('pointermove', (e) => {
    if (!onlineDrag) return;
    const sr = sceneEl.getBoundingClientRect();
    onlinePopup.style.left = ((e.clientX - sr.left - onlineDrag.dx) / onlineDrag.sw * 100) + '%';
    onlinePopup.style.top = ((e.clientY - sr.top - onlineDrag.dy) / onlineDrag.sh * 100) + '%';
    onlinePopup.style.right = 'auto';
    onlinePopup.style.bottom = 'auto';
  });
  onlineHeader.addEventListener('pointerup', () => onlineDrag = null);
  const onlineResize = document.getElementById('online-resize');
  let onlineResizeDrag = null;
  onlineResize.addEventListener('pointerdown', (e) => {
    const r = onlinePopup.getBoundingClientRect();
    onlineResizeDrag = { x: e.clientX, y: e.clientY, w: r.width, h: r.height };
    onlineResize.setPointerCapture(e.pointerId);
    e.stopPropagation();
  });
  onlineResize.addEventListener('pointermove', (e) => {
    if (!onlineResizeDrag) return;
    onlinePopup.style.width = Math.max(200, onlineResizeDrag.w + (e.clientX - onlineResizeDrag.x)) + 'px';
    onlinePopup.style.height = Math.max(140, onlineResizeDrag.h + (e.clientY - onlineResizeDrag.y)) + 'px';
  });
  onlineResize.addEventListener('pointerup', () => onlineResizeDrag = null);
  const chatPopupEl = document.getElementById('chat-popup');
  const chatMessagesEl = document.getElementById('chat-messages');
  let chatFontPx = Math.max(10, Math.min(22, parseInt(localStorage.getItem('ballroomChatFont') || '14', 10) || 14));
  function applyChatFont() { if (chatMessagesEl) chatMessagesEl.style.fontSize = chatFontPx + 'px'; try { localStorage.setItem('ballroomChatFont', String(chatFontPx)); } catch (e) {} }
  applyChatFont();
  document.getElementById('chat-font-plus')?.addEventListener('click', () => { chatFontPx = Math.min(22, chatFontPx + 1); applyChatFont(); });
  document.getElementById('chat-font-minus')?.addEventListener('click', () => { chatFontPx = Math.max(10, chatFontPx - 1); applyChatFont(); });
  const chatBtn = document.getElementById('btn-chat-popup');
  let chatOpen = false;
  function chatEscape(s) { const d = document.createElement('div'); d.textContent = s || ''; return d.innerHTML; }
  window.chatPopupAdd = function(nick, text) {
    if (!chatPopupEl || !chatMessagesEl || !text) return;
    const row = document.createElement('div');
    row.className = 'chat-msg';
    row.innerHTML = '<b>' + chatEscape(nick || 'Invitat') + ':</b> ' + chatEscape(text);
    chatMessagesEl.appendChild(row);
    while (chatMessagesEl.children.length > 8) chatMessagesEl.removeChild(chatMessagesEl.firstChild);
  };
  function saveChatPopupPos() {
    try { localStorage.setItem('ballroomChatPopup', JSON.stringify({ left: chatPopupEl.style.left, bottom: chatPopupEl.style.bottom, width: chatPopupEl.style.width, height: chatPopupEl.style.height, open: chatOpen })); } catch (e) {}
  }
  function setChatPopup(on) {
    chatOpen = !!on;
    if (!chatPopupEl || !chatBtn) return;
    chatPopupEl.style.display = chatOpen ? 'flex' : 'none';
    chatBtn.textContent = chatOpen ? '💬 Chat Popup: ON' : '💬 Chat Popup: OFF';
    chatBtn.classList.toggle('btn-primary', chatOpen);
    saveChatPopupPos();
  }
  try {
    const savedChat = JSON.parse(localStorage.getItem('ballroomChatPopup') || 'null');
    if (savedChat) {
      if (savedChat.left) chatPopupEl.style.left = savedChat.left;
      if (savedChat.bottom) chatPopupEl.style.bottom = savedChat.bottom;
      if (savedChat.width) chatPopupEl.style.width = savedChat.width;
      if (savedChat.height) chatPopupEl.style.height = savedChat.height;
    }
  } catch (e) {}
  chatBtn?.addEventListener('click', () => setChatPopup(!chatOpen));
  document.getElementById('chat-close')?.addEventListener('click', () => setChatPopup(false));
  document.getElementById('chat-clear')?.addEventListener('click', () => { if (chatMessagesEl) chatMessagesEl.innerHTML = ''; });
  const chatHeader = document.getElementById('chat-header');
  let chatDrag = null;
  chatHeader?.addEventListener('pointerdown', (e) => {
    if (e.target.closest('button')) return;
    const r = chatPopupEl.getBoundingClientRect();
    const sr = sceneEl.getBoundingClientRect();
    chatDrag = { dx: e.clientX - r.left, dy: e.clientY - r.top, sw: sr.width, sh: sr.height };
    chatHeader.setPointerCapture(e.pointerId);
  });
  chatHeader?.addEventListener('pointermove', (e) => {
    if (!chatDrag) return;
    const sr = sceneEl.getBoundingClientRect();
    chatPopupEl.style.left = ((e.clientX - sr.left - chatDrag.dx) / sr.width * 100) + '%';
    chatPopupEl.style.bottom = ((sr.bottom - (e.clientY - sr.top + chatPopupEl.offsetHeight - chatDrag.dy)) / sr.height * 100) + '%';
  });
  chatHeader?.addEventListener('pointerup', () => { if (chatDrag) { chatDrag = null; saveChatPopupPos(); } });
  const chatResizeEl = document.getElementById('chat-resize');
  let chatResizeDrag = null;
  chatResizeEl?.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    const r = chatPopupEl.getBoundingClientRect();
    chatResizeDrag = { x: e.clientX, y: e.clientY, w: r.width, h: r.height };
    chatResizeEl.setPointerCapture(e.pointerId);
  });
  chatResizeEl?.addEventListener('pointermove', (e) => {
    if (!chatResizeDrag) return;
    chatPopupEl.style.width = Math.max(220, chatResizeDrag.w + (e.clientX - chatResizeDrag.x)) + 'px';
    chatPopupEl.style.height = Math.max(120, chatResizeDrag.h + (e.clientY - chatResizeDrag.y)) + 'px';
  });
  chatResizeEl?.addEventListener('pointerup', () => { if (chatResizeDrag) { chatResizeDrag = null; saveChatPopupPos(); } });
  const scene3dWrap = document.getElementById('scene3d-wrap');
  const scene3dCanvas = document.getElementById('scene3d-canvas');
  const scene3dHint = document.getElementById('scene3d-hint');
  const scene3dBtn = document.getElementById('btn-scene3d');
  let scene3dOn = false;
  let scene3dLoading = false;
  let scene3dRenderer = null;
  let scene3dScene = null;
  let scene3dCamera = null;
  let scene3dControls = null;
  function scene3dResize() {
    if (!scene3dRenderer || !scene3dWrap || !scene3dCamera) return;
    const w = scene3dWrap.clientWidth || innerWidth;
    const h = scene3dWrap.clientHeight || innerHeight;
    scene3dCamera.aspect = w / h;
    scene3dCamera.updateProjectionMatrix();
    scene3dRenderer.setSize(w, h, false);
  }
  function scene3dAnimate() {
    requestAnimationFrame(scene3dAnimate);
    if (!scene3dOn || !scene3dRenderer || !scene3dScene) return;
    if (scene3dControls) scene3dControls.update();
    scene3dRenderer.render(scene3dScene, scene3dCamera);
  }
  async function scene3dInit() {
    if (scene3dLoading || scene3dRenderer) return;
    scene3dLoading = true;
    try {
      const THREE = await import('three');
      const { OrbitControls } = await import('three/addons/controls/OrbitControls.js');
      const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
      const sc = new THREE.Scene();
      const cam = new THREE.PerspectiveCamera(58, 16/9, 0.1, 100);
      cam.position.set(0, 4.0, 11.5);
      const ren = new THREE.WebGLRenderer({ canvas: scene3dCanvas, antialias: true, alpha: true });
      ren.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
      const controls = new OrbitControls(cam, scene3dCanvas);
      controls.target.set(0, 1.3, -1);
      controls.enableDamping = true;
      controls.maxPolarAngle = Math.PI * 0.52;
      controls.minDistance = 3;
      controls.maxDistance = 20;
      scene3dScene = sc; scene3dCamera = cam; scene3dRenderer = ren; scene3dControls = controls;
      sc.add(new THREE.AmbientLight(0xffffff, 0.9));
      const dir = new THREE.DirectionalLight(0xffffff, 1.2); dir.position.set(6, 10, 7); sc.add(dir);
      const loader = new GLTFLoader();
      loader.load('scena-ballroom-3d.glb',
        (gltf) => { sc.add(gltf.scene); if (scene3dHint) scene3dHint.textContent = '🧊 Scenă 3D încărcată — trage cu mouse-ul = rotire, rotița = zoom'; scene3dResize(); },
        undefined,
        (err) => { if (scene3dHint) scene3dHint.textContent = 'Eroare la încărcarea scenei 3D'; console.log('Scene3D error', err); }
      );
      scene3dResize();
      scene3dAnimate();
    } catch (e) {
      if (scene3dHint) scene3dHint.textContent = 'Nu s-a putut încărca scena 3D (verifică internetul)';
      console.log('Scene3D init error', e);
    }
    scene3dLoading = false;
  }
  function setScene3d(on) {
    scene3dOn = !!on;
    if (!scene3dWrap || !scene3dBtn) return;
    scene3dWrap.style.display = scene3dOn ? 'block' : 'none';
    scene3dBtn.textContent = scene3dOn ? '🧊 Scenă 3D: ON' : '🧊 Scenă 3D: OFF';
    scene3dBtn.classList.toggle('btn-primary', scene3dOn);
    try { localStorage.setItem('ballroomScene3d', scene3dOn ? '1' : '0'); } catch (e) {}
    if (scene3dOn) {
      if (scene3dHint) scene3dHint.textContent = '🧊 Se încarcă scena 3D...';
      scene3dInit().then(() => scene3dResize());
    }
  }
  scene3dBtn?.addEventListener('click', () => setScene3d(!scene3dOn));
  addEventListener('resize', scene3dResize);
  try { if (localStorage.getItem('ballroomScene3d') === '1') setTimeout(() => setScene3d(true), 300); } catch (e) {}
  // OCR ecran/zona + Fish Audio (OPTIONAL, separat de TikFinity; implicit OFF)
  const ocrVideo = document.getElementById('ocr-video');
  const ocrWrap = document.getElementById('ocr-video-wrap');
  const ocrRoi = document.getElementById('ocr-roi');
  const ocrStatusEl = document.getElementById('ocr-status');
  const ocrResultsEl = document.getElementById('ocr-results');
  const ocrScreenBtn = document.getElementById('btn-ocr-screen');
  const ocrReadBtn = document.getElementById('btn-ocr-readscreen');
  const ocrZoneBtn = document.getElementById('btn-ocr-zone');
  const ocrZoneVoiceBtn = document.getElementById('btn-ocr-zone-voice');
  function ocrDesktopSync() { try { document.getElementById('section-desktop')?.classList.toggle('ocr-active', !!(ocrStream || ocrScreenReadOn)); } catch (e) {} }
  const ocrVoiceSelect = document.getElementById('ocr-voice-select');
  const fishKeyEl = document.getElementById('fish-key');
  let ocrStream = null;
  let ocrScreenReadOn = false;
  let ocrZoneOn = false;
  let ocrZoneVoiceOn = false;
  let ocrScreenTimer = null;
  let ocrZoneTimer = null;
  let ocrBusy = false;
  let ocrSpeakChain = Promise.resolve();
  const ocrSeenLines = new Set();
  const FISH_DEFAULT_VOICE_ID = '372cf0c61fb74fd8960f4c73af3c4cae';
  const FISH_REFS = { 'fish-custom': '372cf0c61fb74fd8960f4c73af3c4cae', 'fish-jarvis': '14129c3e320149449d6bada6862f7338', 'fish-sarah': '933563129e564b19a115bedd57b7406a' };
  const fishVoiceLinkEl = document.getElementById('fish-voice-link');
  function parseFishVoiceId(v) {
    const s = String(v || '').trim();
    if (!s) return '';
    // Link complet din Fish Studio: ia parametrul/segmentul cu ID, asa cum e scris (si cu cratime)
    try {
      if (/^https?:\/\//i.test(s)) {
        const u = new URL(s);
        const q = u.searchParams.get('reference_id') || u.searchParams.get('voice_id') || u.searchParams.get('id') || '';
        if (q) return q.trim();
        const parts = u.pathname.split('/').filter(Boolean);
        for (let i = parts.length - 1; i >= 0; i--) {
          const p = decodeURIComponent(parts[i]);
          if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(p)) return p;
          if (/^[0-9a-f]{32}$/i.test(p)) return p;
          if (p.length >= 12 && /^[A-Za-z0-9_-]+$/.test(p) && !/^(voice|voices|app|studio|fish|audio)$/i.test(p)) return p;
        }
        return '';
      }
    } catch (e) {}
    // ID lipit direct: trimite-l exact cum este (ca in Jarvis/Python — nu sterge cratimele)
    if (!/\s/.test(s) && s.length >= 8 && s.length <= 80) return s;
    return '';
  }
  function fishVoiceStatusText(idOrLink) {
    const id = parseFishVoiceId(idOrLink);
    return id ? ('🎙️ Vocea mea Fish: ID detectat — ' + id.slice(0, 10) + '… (salvat doar pe laptop)') : '🎙️ Vocea mea Fish: niciun ID detectat în link — lipește linkul complet din Fish Studio sau ID-ul direct.';
  }
  function ocrFishRef(mode) {
    if (mode === 'fish-mine') {
      const raw = (fishVoiceLinkEl?.value || '').trim() || (localStorage.getItem('ballroomFishVoiceLink') || '').trim();
      const fromLink = parseFishVoiceId(raw);
      if (fromLink) return fromLink;
      const savedId = (localStorage.getItem('ballroomFishVoiceId') || '').trim();
      if (savedId) return savedId;
      return FISH_DEFAULT_VOICE_ID;
    }
    return FISH_REFS[mode] || FISH_REFS['fish-custom'];
  }
  try {
    const savedLink = localStorage.getItem('ballroomFishVoiceLink') || '';
    const initialVoice = savedLink || FISH_DEFAULT_VOICE_ID;
    if (fishVoiceLinkEl) fishVoiceLinkEl.value = initialVoice;
    try { if (!savedLink) { localStorage.setItem('ballroomFishVoiceLink', initialVoice); localStorage.setItem('ballroomFishVoiceId', FISH_DEFAULT_VOICE_ID); } } catch (e) {}
    try { const fsEl = document.getElementById('fish-voice-status'); if (fsEl) fsEl.textContent = fishVoiceStatusText(initialVoice); } catch (e) {}
    const savedVoice = JSON.parse(localStorage.getItem('ballroomOcrSettings') || 'null')?.voice;
    if (savedVoice && ocrVoiceSelect && [...ocrVoiceSelect.options].some(o => o.value === savedVoice)) ocrVoiceSelect.value = savedVoice;
    else if (ocrVoiceSelect) ocrVoiceSelect.value = 'fish-mine';
  } catch (e) {}
  function saveFishVoiceLink() {
    if (!fishVoiceLinkEl) return '';
    const link = fishVoiceLinkEl.value.trim();
    const id = parseFishVoiceId(link);
    try { const fsEl2 = document.getElementById('fish-voice-status'); if (fsEl2) fsEl2.textContent = fishVoiceStatusText(link); } catch (e) {}
    try {
      localStorage.setItem('ballroomFishVoiceLink', link);
      localStorage.setItem('ballroomFishVoiceId', id);
      localStorage.setItem('fishVoiceLink', link);
      if (id) localStorage.setItem('fishVoiceId', id);
    } catch (e) {}
    return id;
  }
  fishVoiceLinkEl?.addEventListener('change', () => {
    const id = saveFishVoiceLink();
    if (ocrVoiceSelect) { ocrVoiceSelect.value = 'fish-mine'; ocrSaveSettings(); }
    showToast(id ? '🎙️ Vocea ta Fish salvată (ID detectat)' : 'Link salvat, dar nu am găsit ID-ul vocii în el');
  });

  function ocrLog(msg) {
    if (ocrStatusEl) ocrStatusEl.textContent = msg;
    if (ocrResultsEl) { ocrResultsEl.textContent = msg; }
  }
  function ocrSaveSettings() {
    try { localStorage.setItem('ballroomOcrSettings', JSON.stringify({ screenInt: document.getElementById('ocr-screen-int')?.value || '30000', zoneInt: document.getElementById('ocr-zone-int')?.value || '10000', voice: ocrVoiceSelect?.value || 'fish-mine', zoneVoice: ocrZoneVoiceOn, fishVoiceLink: localStorage.getItem('ballroomFishVoiceLink') || '', fishVoiceId: localStorage.getItem('ballroomFishVoiceId') || '' })); } catch (e) {}
  }
  try {
    const s = JSON.parse(localStorage.getItem('ballroomOcrSettings') || 'null');
    if (s) {
      if (s.screenInt) document.getElementById('ocr-screen-int').value = s.screenInt;
      if (s.zoneInt) document.getElementById('ocr-zone-int').value = s.zoneInt;
      if (s.voice && ocrVoiceSelect) ocrVoiceSelect.value = s.voice;
    }
    if (fishKeyEl) fishKeyEl.value = localStorage.getItem('ballroomFishKey') || localStorage.getItem('fishKey') || '';
  } catch (e) {}
  function fishSayErr(msg) { try { const el = document.getElementById('fish-last-error'); if (el) el.textContent = '🔊 Ultima voce Fish: ' + msg; } catch (e) {} }
  function ocrFishKey() {
    const v = (fishKeyEl?.value || localStorage.getItem('ballroomFishKey') || localStorage.getItem('fishKey') || '').trim().replace(/[\s"']/g, '');
    return v;
  }
  function ocrSpeakFish(text) {
    const run = async () => {
      const mode = ocrVoiceSelect?.value || 'browser';
      if (!String(mode).startsWith('fish')) { botSpeak(text, {}); return; }
      const key = ocrFishKey();
      if (!key || key.includes('****') || key.length < 20) { fishSayErr('cheia Fish lipsește sau e scurtată (cu ****). Lipește cheia COMPLETĂ și apasă Salvează.'); ocrLog('Cheia Fish lipsește/scurtată — vorbesc cu vocea Browser. Lipește cheia completă în câmp.'); botSpeak(text, {}); return; }
      const refId = ocrFishRef(mode);
      if (mode === 'fish-mine' && !refId) ocrLog('⚠️ Nu am găsit ID-ul vocii în link — Fish vorbește cu vocea implicită. Lipește linkul complet din Fish Studio pentru vocea ta.');
      try {
        const ctl = new AbortController();
        window.__ocrFishCtl = ctl;
        const to = setTimeout(() => { try { ctl.abort(new Error('timeout Fish 60s — Fish nu a răspuns la timp')); } catch (e) { ctl.abort(); } }, 60000);
        const payload = { text: String(text).slice(0, 800), format: 'mp3' };
        if (refId) payload.reference_id = refId;
        const resp = await fetch('https://api.fish.audio/v1/tts', { method: 'POST', signal: ctl.signal, headers: { 'Authorization': 'Bearer ' + key, 'Content-Type': 'application/json', 'model': 's3-pro-free' }, body: JSON.stringify(payload) });
        if (!resp.ok) throw new Error('Fish HTTP ' + resp.status);
        const blob = await resp.blob();
        clearTimeout(to);
        const au = new Audio(URL.createObjectURL(blob));
        window.__ocrFishAu = au;
        const btn = document.getElementById('btn-bot-voice-toggle');
        btn?.classList.add('bot-speaking');
        window.__botSpeakingUntil = Date.now() + 20000;
        au.onended = () => { btn?.classList.remove('bot-speaking'); window.__botSpeakingUntil = 0; };
        au.onerror = () => { btn?.classList.remove('bot-speaking'); window.__botSpeakingUntil = 0; };
        await au.play();
        fishSayErr('Fish A VORBIT acum ✅ (dacă nu s-a auzit, verifică volumul/sonorul laptopului).');
      } catch (e) {
        try { document.getElementById('btn-bot-voice-toggle')?.classList.remove('bot-speaking'); } catch (_) {}
        window.__botSpeakingUntil = 0;
        const _em = String(e?.message || e);
        if (_em.includes('oprit de tine')) fishSayErr('cererea Fish a fost oprită de tine (butonul ■). Nu e eroare Fish — apasă din nou Testează vocea.');
        else if (_em.includes('aborted') || _em.includes('timeout Fish') || e?.name === 'AbortError') fishSayErr('Fish nu a răspuns la timp (cerere anulată/timeout 60s: ' + _em + '). Apasă din nou Testează vocea — de obicei a doua oară răspunde. NU e 401/403, cheia e ok până aici.');
        else fishSayErr('Fish a refuzat: ' + _em + ' — 401=cheie greșită/trunchiată, 403=fără Text to Speech, Failed to fetch=CORS/conexiune blocată în browser.');
        ocrLog('Fish nu a vorbit acum (' + (e?.message || e) + ') — trec pe vocea Browser.');
        window.__inFishFallback = true;
        try { botSpeak(text, {}); } finally { window.__inFishFallback = false; }
      }
    };
    ocrSpeakChain = ocrSpeakChain.then(run, run);
    return ocrSpeakChain;
  }
  try { window.__fishSayErr = fishSayErr; window.__ballroomFishSpeak = ocrSpeakFish; window.__ballroomFishMode = () => ocrVoiceSelect?.value || 'browser'; } catch (e) {}
  function ocrStopSpeech() {
    try { if (window.__ocrFishCtl) { window.__ocrFishCtl.abort(new Error('oprit de tine')); window.__ocrFishCtl = null; } } catch (e) {}
    try { if (window.__ocrFishAu) { window.__ocrFishAu.pause(); window.__ocrFishAu = null; } } catch (e) {}
    try { if ('speechSynthesis' in window) window.speechSynthesis.cancel(); } catch (e) {}
    ocrSpeakChain = Promise.resolve();
    try { document.getElementById('btn-bot-voice-toggle')?.classList.remove('bot-speaking'); } catch (e) {}
  }
  function ocrCaptureCanvas(region) {
    if (!ocrVideo || ocrVideo.readyState < 2 || !ocrVideo.videoWidth) return null;
    const vw = ocrVideo.videoWidth, vh = ocrVideo.videoHeight;
    let sx = 0, sy = 0, sw = vw, sh = vh;
    if (region && ocrWrap) {
      const wr = ocrWrap.getBoundingClientRect();
      const rr = ocrRoi.getBoundingClientRect();
      sx = Math.max(0, (rr.left - wr.left) / Math.max(1, wr.width)) * vw;
      sy = Math.max(0, (rr.top - wr.top) / Math.max(1, wr.height)) * vh;
      sw = Math.max(40, rr.width / Math.max(1, wr.width) * vw);
      sh = Math.max(30, rr.height / Math.max(1, wr.height) * vh);
    }
    const c = document.createElement('canvas');
    const maxW = 1280;
    const scale = Math.min(1, maxW / sw);
    c.width = Math.round(sw * scale); c.height = Math.round(sh * scale);
    const ctx = c.getContext('2d');
    try { ctx.filter = 'grayscale(1) contrast(1.18)'; } catch (e) {}
    ctx.drawImage(ocrVideo, sx, sy, sw, sh, 0, 0, c.width, c.height);
    return c;
  }
  async function ocrReadCanvas(canvas) {
    if (window.Tesseract) return await window.Tesseract.recognize(canvas, 'ron+eng');
    await new Promise((res, rej) => {
      const sc = document.createElement('script');
      sc.src = 'https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js';
      sc.onload = res; sc.onerror = rej;
      document.head.appendChild(sc);
    });
    return await window.Tesseract.recognize(canvas, 'ron+eng');
  }
  async function ocrDescribeScreenGroq() {
    const key = (localStorage.getItem('ballroomGroqKey') || '').trim();
    if (!key) return null;
    const c = ocrCaptureCanvas(false);
    if (!c) return null;
    const model = (document.getElementById('bot-visual-model')?.value || '').trim() || 'qwen/qwen3.6-27b';
    const resp = await fetch('https://api.groq.com/openai/v1/chat/completions', { method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + key }, body: JSON.stringify({ model, temperature: 0.4, max_tokens: 140, messages: [{ role: 'user', content: [{ type: 'text', text: 'Descrie scurt, in romana (maxim 3 propozitii), ce se vede pe acest ecran de aplicatie LIVE: ce aplicatie/zone/text important se disting. Nu inventa detalii neclare.' }, { type: 'image_url', image_url: { url: c.toDataURL('image/jpeg', 0.72) } }] }] }) });
    if (!resp.ok) throw new Error('Groq HTTP ' + resp.status);
    const data = await resp.json();
    return ((data?.choices?.[0]?.message?.content || '') + '').trim();
  }
  async function ocrTickScreen() {
    if (!ocrScreenReadOn || !ocrStream || ocrBusy) return;
    ocrBusy = true;
    try {
      ocrLog('Citesc ecranul întreg...');
      let desc = null;
      try { desc = await ocrDescribeScreenGroq(); } catch (e) { desc = null; }
      if (desc) {
        ocrLog('👁️ Ecran: ' + desc);
        ocrSpeakFish(desc);
      } else {
        const c = ocrCaptureCanvas(false);
        const res = c ? await ocrReadCanvas(c) : null;
        const txt = ((res?.data?.text || '') + '').replace(/\s+/g, ' ').trim().slice(0, 700);
        ocrLog(txt ? ('👁️ Text ecran (OCR): ' + txt) : 'Nu am citit text pe ecran. Alege o zonă mai clară / mai mare.');
      }
    } catch (e) { ocrLog('Eroare citire ecran: ' + (e?.message || e)); }
    ocrBusy = false;
  }
  async function ocrTickZone() {
    if (!ocrZoneOn || !ocrStream || ocrBusy) return;
    ocrBusy = true;
    try {
      const c = ocrCaptureCanvas(true);
      const res = c ? await ocrReadCanvas(c) : null;
      const lines = ((res?.data?.text || '') + '').split(/\n+/).map(x => x.trim()).filter(x => x.length >= 3);
      const fresh = [];
      for (const line of lines) {
        const k = line.toLowerCase();
        if (!ocrSeenLines.has(k)) { ocrSeenLines.add(k); fresh.push(line); }
      }
      while (ocrSeenLines.size > 60) ocrSeenLines.delete(ocrSeenLines.values().next().value);
      if (!fresh.length) { ocrLog('💬 Zonă chat: niciun mesaj nou.'); return; }
      let spoke = false;
      for (const line of fresh.slice(-3)) {
        let nick = 'Invitat', msg = line;
        const ci = line.indexOf(':');
        if (ci > 1 && ci < 32) { nick = line.slice(0, ci).trim(); msg = line.slice(ci + 1).trim(); }
        if (window.chatPopupAdd) window.chatPopupAdd(nick, msg);
        if (ocrZoneVoiceOn && !spoke && msg) {
          let reply = '';
          try { reply = botLocalReply(nick, msg); } catch (e) {}
          if (reply) { ocrSpeakFish(reply); spoke = true; }
        }
      }
      ocrLog('💬 Zonă chat, nou: ' + fresh.slice(-2).join(' | ').slice(0, 300));
    } catch (e) { ocrLog('Eroare citire zonă: ' + (e?.message || e)); }
    ocrBusy = false;
  }
  function ocrRestartTimers() { try { ocrDesktopSync(); } catch (e) {}
    if (ocrScreenTimer) { clearInterval(ocrScreenTimer); ocrScreenTimer = null; }
    if (ocrZoneTimer) { clearInterval(ocrZoneTimer); ocrZoneTimer = null; }
    if (ocrScreenReadOn) { ocrScreenTimer = setInterval(ocrTickScreen, +document.getElementById('ocr-screen-int')?.value || 30000); setTimeout(ocrTickScreen, 700); }
    if (ocrZoneOn) { ocrZoneTimer = setInterval(ocrTickZone, +document.getElementById('ocr-zone-int')?.value || 10000); setTimeout(ocrTickZone, 900); }
  }
  async function ocrToggleScreenShare() {
    if (ocrStream) {
      ocrStream.getTracks().forEach(t => { try { t.stop(); } catch (e) {} });
      ocrStream = null;
      if (ocrVideo) ocrVideo.srcObject = null;
      if (ocrWrap) ocrWrap.style.display = 'none';
      ocrScreenReadOn = false; ocrZoneOn = false; ocrRestartTimers();
      if (ocrScreenBtn) ocrScreenBtn.textContent = '🖥️ Ecran/Desktop: OFF';
      ocrReadBtn.textContent = '👁️ Citire ecran întreg: OFF'; ocrReadBtn.classList.remove('btn-primary');
      if (ocrZoneBtn) ocrZoneBtn.textContent = '💬 Zonă chat: OFF'; ocrZoneBtn.classList.remove('btn-primary');
      ocrLog('Ecran oprit. Citirea e OFF.');
      return;
    }
    try {
      ocrStream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
      ocrVideo.srcObject = ocrStream;
      ocrWrap.style.display = 'block';
      if (ocrScreenBtn) ocrScreenBtn.textContent = '🖥️ Ecran/Desktop: ON';
      ocrScreenBtn.classList.add('btn-primary');
      try { ocrDesktopSync(); } catch (e) {}
      ocrLog('Ecran selectat. Dacă ai ales tot ecranul, se văd și bookmarks — mai bine alege WINDOW/Fereastră. Pornește „Citire ecran întreg” și/sau „Zonă chat”.');
      ocrStream.getVideoTracks().forEach(t => t.addEventListener('ended', () => ocrToggleScreenShare()));
    } catch (e) { ocrLog('Nu s-a putut partaja ecranul: ' + (e?.message || e)); }
  }
  ocrScreenBtn?.addEventListener('click', ocrToggleScreenShare);
  ocrReadBtn?.addEventListener('click', () => {
    if (!ocrStream) { ocrLog('Mai întâi apasă „Ecran/Desktop” și alege tot ecranul sau fereastra.'); return; }
    ocrScreenReadOn = !ocrScreenReadOn;
    ocrReadBtn.textContent = ocrScreenReadOn ? '👁️ Citire ecran întreg: ON' : '👁️ Citire ecran întreg: OFF';
    ocrReadBtn.classList.toggle('btn-primary', ocrScreenReadOn);
    ocrRestartTimers();
  });
  ocrZoneBtn?.addEventListener('click', () => {
    if (!ocrStream) { ocrLog('Mai întâi apasă „Ecran/Desktop”, apoi poziționează cadrul portocaliu peste chat.'); return; }
    ocrZoneOn = !ocrZoneOn;
    if (ocrZoneBtn) ocrZoneBtn.textContent = ocrZoneOn ? '💬 Zonă chat: ON' : '💬 Zonă chat: OFF';
    ocrZoneBtn.classList.toggle('btn-primary', ocrZoneOn);
    if (ocrZoneOn) ocrSeenLines.clear();
    ocrRestartTimers();
  });
  function ocrSyncZoneVoiceBtn() { if (ocrZoneVoiceBtn) { ocrZoneVoiceBtn.textContent = ocrZoneVoiceOn ? '🎙️ Răspuns vocal zonă: ON' : '🎙️ Răspuns vocal zonă: OFF'; ocrZoneVoiceBtn.classList.toggle('btn-primary', ocrZoneVoiceOn); } }
  ocrZoneVoiceBtn?.addEventListener('click', () => { ocrZoneVoiceOn = !ocrZoneVoiceOn; if (!ocrZoneVoiceOn) ocrStopSpeech(); ocrSyncZoneVoiceBtn(); ocrSaveSettings(); });
  ocrSyncZoneVoiceBtn();
  ocrVoiceSelect?.addEventListener('change', ocrSaveSettings);
  document.getElementById('ocr-screen-int')?.addEventListener('change', () => { ocrSaveSettings(); ocrRestartTimers(); });
  document.getElementById('ocr-zone-int')?.addEventListener('change', () => { ocrSaveSettings(); ocrRestartTimers(); });
  document.getElementById('btn-fish-save')?.addEventListener('click', () => {
    if (ocrVoiceSelect) ocrVoiceSelect.value = 'fish-mine';
    saveFishVoiceLink(); ocrSaveSettings();
    const v = (fishKeyEl?.value || '').trim();
    try { localStorage.setItem('ballroomFishKey', v); localStorage.setItem('fishKey', v); } catch (e) {}
    showToast(v ? '🔑 Cheie Fish salvată doar pe laptop' : 'Cheie Fish ștearsă');
  });
  fishKeyEl?.addEventListener('change', () => { try { const v = (fishKeyEl?.value || '').trim(); localStorage.setItem('ballroomFishKey', v); localStorage.setItem('fishKey', v); } catch (e) {} });
  document.getElementById('btn-fish-test')?.addEventListener('click', () => ocrSpeakFish('Test voce. Sunt botul de la Ballroom Party.'));
  document.getElementById('btn-ocr-stop')?.addEventListener('click', () => {
    ocrScreenReadOn = false; ocrZoneOn = false; ocrRestartTimers(); ocrStopSpeech();
    ocrReadBtn.textContent = '👁️ Citire ecran întreg: OFF'; ocrReadBtn.classList.remove('btn-primary');
    if (ocrZoneBtn) ocrZoneBtn.textContent = '💬 Zonă chat: OFF'; ocrZoneBtn.classList.remove('btn-primary');
    ocrLog('Citire oprită + voce oprită. Ecranul/Desktop rămâne selectat, dar nu mai citește.');
  });
  document.getElementById('ocr-photo')?.addEventListener('change', async (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    try {
      const img = new Image();
      img.src = URL.createObjectURL(f);
      await img.decode();
      const c = document.createElement('canvas');
      c.width = img.naturalWidth; c.height = img.naturalHeight;
      const ctx = c.getContext('2d');
      try { ctx.filter = 'grayscale(1) contrast(1.18)'; } catch (_) {}
      ctx.drawImage(img, 0, 0);
      const res = await ocrReadCanvas(c);
      const txt = ((res?.data?.text || '') + '').trim();
      ocrLog(txt ? ('📷 Poză OCR: ' + txt.slice(0, 700)) : 'Nu am citit text în poză.');
    } catch (err) { ocrLog('Eroare OCR poză: ' + (err?.message || err)); }
  });
  document.getElementById('btn-ocr-interface-zone')?.addEventListener('click', () => {
    if (!ocrRoi || !ocrWrap) return;
    // Linie albastră doar peste interfața paginii: exclude partea de sus (bookmarks / bara browserului, ~14%)
    ocrRoi.style.left = '3%'; ocrRoi.style.top = '14%'; ocrRoi.style.width = '94%'; ocrRoi.style.height = '82%';
    ocrLog('💙 Linia albastră e doar pe interfață, fără bara browserului. Pentru chat, mută/scază linia peste zona de chat, apoi pornește „Zonă chat”.');
  });
  // ROI drag + resize (procentaje via wrap)
  let ocrRoiDrag = null;
  ocrRoi?.addEventListener('pointerdown', (e) => {
    if (e.target.id === 'ocr-roi-handle') return;
    const wr = ocrWrap.getBoundingClientRect(), rr = ocrRoi.getBoundingClientRect();
    ocrRoiDrag = { mode: 'move', dx: e.clientX - rr.left, dy: e.clientY - rr.top, x: e.clientX, y: e.clientY, w: rr.width, h: rr.height };
    ocrRoi.setPointerCapture(e.pointerId);
  });
  ocrRoi?.addEventListener('pointermove', (e) => {
    if (!ocrRoiDrag) return;
    const wr = ocrWrap.getBoundingClientRect();
    if (ocrRoiDrag.mode === 'resize') {
      ocrRoi.style.width = Math.max(70, Math.min(wr.width - ocrRoi.offsetLeft, ocrRoiDrag.w + e.clientX - ocrRoiDrag.x)) + 'px';
      ocrRoi.style.height = Math.max(45, Math.min(wr.height - ocrRoi.offsetTop, ocrRoiDrag.h + e.clientY - ocrRoiDrag.y)) + 'px';
    } else {
      ocrRoi.style.left = Math.max(0, Math.min(wr.width - ocrRoi.offsetWidth, e.clientX - wr.left - ocrRoiDrag.dx)) + 'px';
      ocrRoi.style.top = Math.max(0, Math.min(wr.height - ocrRoi.offsetHeight, e.clientY - wr.top - ocrRoiDrag.dy)) + 'px';
    }
  });
  ocrRoi?.addEventListener('pointerup', () => { ocrRoiDrag = null; });
  document.getElementById('ocr-roi-handle')?.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    const rr = ocrRoi.getBoundingClientRect();
    ocrRoiDrag = { mode: 'resize', x: e.clientX, y: e.clientY, w: rr.width, h: rr.height };
    ocrRoi.setPointerCapture(e.pointerId);
  });
  botTimers();
  const charsLayer = document.getElementById('characters');
  let dragC = null;
  charsLayer.addEventListener('pointerdown', (e) => {
    if (e.target.closest('.remove-btn')) return;
    const el = e.target.closest('.character');
    if (!el) return;
    const c = CHARACTERS[Number(el.id.replace('char-', ''))];
    if (!c) return;
    const sr = sceneEl.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    dragC = { c, el, dx: e.clientX - r.left, dy: e.clientY - r.top, sw: sr.width, sh: sr.height };
    el.classList.add('dragging');
    el.setPointerCapture(e.pointerId);
  });
  charsLayer.addEventListener('pointermove', (e) => {
    if (!dragC) return;
    const sr = sceneEl.getBoundingClientRect();
    const x = Math.max(2, Math.min(96, (e.clientX - sr.left - dragC.dx + (dragC.el.offsetWidth / 2)) / sr.width * 100));
    const yBottom = Math.max(2, Math.min(86, (sr.bottom - (e.clientY - sr.top + dragC.el.offsetHeight - dragC.dy)) / sr.height * 100));
    dragC.c.customPos = { left: Math.round(x * 10) / 10, bottom: Math.round(yBottom * 10) / 10 };
    dragC.el.style.left = dragC.c.customPos.left + '%';
    dragC.el.style.bottom = dragC.c.customPos.bottom + '%';
  });
  const endDrag = () => { if (dragC) { dragC.el.classList.remove('dragging'); dragC.c.lastActive = Date.now(); saveCustomPositions(); dragC = null; } };
  charsLayer.addEventListener('pointerup', endDrag);
  charsLayer.addEventListener('pointercancel', endDrag);
  charsLayer.addEventListener('wheel', (e) => {
    const el = e.target.closest('.character');
    if (!el) return;
    e.preventDefault();
    const c = CHARACTERS[Number(el.id.replace('char-', ''))];
    if (!c) return;
    c.customScale = Math.max(0.5, Math.min(2.2, (c.customScale || 1) + (e.deltaY < 0 ? 0.08 : -0.08)));
    const row = Math.floor(c.id / 10);
    el.style.transform = `translateX(-50%) scale(${(1 - row * 0.045) * c.customScale})`;
    saveCustomPositions();
  }, { passive: false });
  charsLayer.addEventListener('dblclick', (e) => {
    const el = e.target.closest('.character');
    if (!el) return;
    const c = CHARACTERS[Number(el.id.replace('char-', ''))];
    if (!c) return;
    c.customPos = null; c.customScale = 1; saveCustomPositions(); renderCharacters();
    showToast('Poziție resetată');
  });
  const djWrap = document.getElementById('dj-png-wrap');
  const djImg = document.getElementById('dj-png-img');
  const djBtn = document.getElementById('btn-dj-png');
  let djHasImage = false;
  try {
    const savedDj = JSON.parse(localStorage.getItem('ballroomDjPng') || 'null');
    if (savedDj) { djWrap.style.left = savedDj.left; djWrap.style.bottom = savedDj.bottom; djWrap.style.width = savedDj.w; djWrap.style.transform = 'none'; }
  } catch (e) {}
  function saveDjPos() {
    try { localStorage.setItem('ballroomDjPng', JSON.stringify({ left: djWrap.style.left, bottom: djWrap.style.bottom, w: djWrap.style.width })); } catch (e) {}
  }
  document.getElementById('dj-png-upload').addEventListener('change', (e) => {
    const f = e.target.files[0];
    if (!f) return;
    djImg.src = URL.createObjectURL(f);
    djHasImage = true;
    djWrap.style.display = 'block';
    djBtn.textContent = '🧑‍🎤 DJ PNG: ON';
    djBtn.classList.add('btn-primary');
    showToast('🧑‍🎤 DJ PNG încărcat — trage-l la pupitru!');
  });
  djBtn.addEventListener('click', () => {
    if (!djHasImage) { showToast('Încarcă mai întâi poza DJ PNG'); return; }
    const on = djWrap.style.display === 'none';
    djWrap.style.display = on ? 'block' : 'none';
    djBtn.textContent = on ? '🧑‍🎤 DJ PNG: ON' : '🧑‍🎤 DJ PNG: OFF';
    djBtn.classList.toggle('btn-primary', on);
  });
  let djDrag = null;
  djWrap.addEventListener('pointerdown', (e) => {
    if (e.target.id === 'dj-png-resize') return;
    const sr = sceneEl.getBoundingClientRect();
    const r = djWrap.getBoundingClientRect();
    djDrag = { mode: 'move', dx: e.clientX - r.left, dy: e.clientY - r.top, x: e.clientX, y: e.clientY, w: r.width };
    djWrap.setPointerCapture(e.pointerId);
  });
  djWrap.addEventListener('pointermove', (e) => {
    if (!djDrag) return;
    const sr = sceneEl.getBoundingClientRect();
    if (djDrag.mode === 'resize') {
      djWrap.style.width = Math.max(80, Math.min(520, djDrag.w + (e.clientX - djDrag.x))) + 'px';
    } else {
      djWrap.style.left = ((e.clientX - sr.left - djDrag.dx) / sr.width * 100) + '%';
      djWrap.style.bottom = ((sr.bottom - (e.clientY - sr.top + djWrap.offsetHeight - djDrag.dy)) / sr.height * 100) + '%';
      djWrap.style.transform = 'none';
    }
  });
  djWrap.addEventListener('pointerup', () => { if (djDrag) { djDrag = null; saveDjPos(); } });
  document.getElementById('dj-png-resize').addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    const r = djWrap.getBoundingClientRect();
    djDrag = { mode: 'resize', x: e.clientX, y: e.clientY, w: r.width };
    djWrap.setPointerCapture(e.pointerId);
  });
    const DJ_EFFECT_NAMES = ['Oprit', 'Salt ritmic', 'Bounce + înclinare', 'Energic'];
  const djEffectBtn = document.getElementById('dj-effect-btn');
  function updateDjEffectBtn() {
    if (djEffectBtn) djEffectBtn.textContent = '🎧 Efect: ' + DJ_EFFECT_NAMES[djEffectMode];
  }
  updateDjEffectBtn();
  djEffectBtn?.addEventListener('pointerdown', (e) => e.stopPropagation());
  djEffectBtn?.addEventListener('click', () => {
    djEffectMode = (djEffectMode + 1) % 4;
    try { localStorage.setItem('ballroomDjEffect', String(djEffectMode)); } catch (e) {}
    updateDjEffectBtn();
    if (djEffectMode === 0) setDjEffectAnimating(false);
    showToast('🎧 Efect DJ PNG: ' + DJ_EFFECT_NAMES[djEffectMode]);
  });
  setInterval(() => {
    try {
      const tracked = window.__botSpeakingUntil && Date.now() < window.__botSpeakingUntil;
      const vorbeste = tracked || (window.speechSynthesis && window.speechSynthesis.speaking && !window.speechSynthesis.paused);
      setDjEffectAnimating(!!vorbeste);
      try {
        const vb = document.getElementById('btn-bot-voice-toggle');
        if (vb) vb.classList.toggle('bot-speaking', !!vorbeste);
      } catch (_) {}
      if (typeof scene3dWrap !== 'undefined' && scene3dWrap) {
        const tiltOn = !!(scene3dOn && vorbeste);
        if (tiltOn && !scene3dWrap.classList.contains('scene3d-speaking')) scene3dWrap.classList.add('scene3d-speaking');
        if (!tiltOn && scene3dWrap.classList.contains('scene3d-speaking')) scene3dWrap.classList.remove('scene3d-speaking');
      }
    } catch (e) {}
  }, 300);
  document.getElementById('btn-golden').addEventListener('click', (e) => {
    const el = document.getElementById('golden-title');
    const on = el.style.display === 'none';
    if (on) showGoldenTitle(0); else { el.style.display = 'none'; if (goldenTimer) { clearTimeout(goldenTimer); goldenTimer = null; } e.currentTarget.textContent = '✨ LA MULȚI ANI 2027: OFF'; }
  });
  document.getElementById('vol-sound').addEventListener('input', (e) => { document.getElementById('vol-sound-value').textContent = e.target.value; });
  document.getElementById('vol-voice').addEventListener('input', (e) => { document.getElementById('vol-voice-value').textContent = e.target.value; });
  document.querySelectorAll('.btn-test-sound').forEach(btn => {
    btn.addEventListener('click', () => {
      const s = btn.dataset.sound;
      const fb = s === 'coroana' || s === 'share' ? playCrownSound : (s === 'promo' ? () => botSpeak(botPick(PROMO_MESSAGES), {}) : playApplauseSound);
      playSoundFile(s, fb);
    });
  });
  const botVoiceBtn = document.getElementById('btn-bot-voice-toggle');
  const botVoiceBox = document.getElementById('bot-voice');
  function syncBotVoiceBtn() {
    if (!botVoiceBtn || !botVoiceBox) return;
    const on = !!botVoiceBox.checked;
    botVoiceBtn.textContent = on ? '🎙️ Vocea botului: ON' : '🔇 Vocea botului: OFF';
    botVoiceBtn.classList.toggle('btn-primary', on);
  }
  function setBotVoice(on) {
    if (!botVoiceBox) return;
    botVoiceBox.checked = !!on;
    if (!on && 'speechSynthesis' in window) { try { window.speechSynthesis.cancel(); } catch (_) {} }
    syncBotVoiceBtn();
  }
  botVoiceBtn?.addEventListener('click', () => { setBotVoice(!(botVoiceBox && botVoiceBox.checked)); showToast((botVoiceBox && botVoiceBox.checked) ? '🎙️ Vocea botului pornită' : '🔇 Vocea botului oprită'); });
  botVoiceBox?.addEventListener('change', () => { if (!botVoiceBox.checked && 'speechSynthesis' in window) { try { window.speechSynthesis.cancel(); } catch (_) {} } syncBotVoiceBtn(); });
  syncBotVoiceBtn();
  document.getElementById('btn-stop-audio').addEventListener('click', () => {
    Object.values(soundCache).forEach(a => { try { a.pause(); a.currentTime = 0; } catch (e) {} });
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    setBotVoice(false);
    const cs = document.getElementById('custom-sound'); if (cs) cs.pause();
    showToast('⛔ Sunetele și vocea botului au fost oprite');
  });
}

// ===================== GIFT =====================
function simulateGift(taps) {
  const nick = document.getElementById('sim-nick').value.trim() || 'Invitat';
  const avatar = document.getElementById('sim-avatar').value.trim() || null;
  const role = document.getElementById('sim-team').value;
  let target = CHARACTERS.find(c => c.name === nick);
  if (!target) {
    onChatJoin(nick, avatar);
    target = CHARACTERS.find(c => c.name === nick);
  }
  let simBefore = 0;
  if (target) {
    simBefore = addLikesTo(target, taps);
  }
  if (taps >= 100) {
    assignToDJ(nick, avatar);
    totalPoints += 1500;
    showToast(`🎧 ${nick} a preluat DJ Booth!`);
  } else if (taps >= 50) {
    if (target) {
      target.crown = true;
      if (avatar) target.avatar = avatar;
      totalPoints += 1000;
      renderCharacters();
      showToast(`👑 ${nick} a primit coroană (${role})`);
    }
  }
  if (target) checkMilestones(target, simBefore);
  updateInfo();
}

function assignToDJ(nick, avatar) {
  let target = CHARACTERS.find(c => c.name === nick) ||
              CHARACTERS.find(c => !c.occupied) ||
              CHARACTERS[Math.floor(Math.random() * CHARACTERS.length)];
  target.name = nick;
  if (avatar) target.avatar = avatar;
  target.crown = true;
  target.occupied = true;
  currentDJ = target.id;
  document.getElementById('dj-name').textContent = nick;
  renderCharacters();
  updateInfo();
}

// ===================== WEBSOCKET =====================
function connectWS() {
  const url = document.getElementById('ws-url').value.trim();
  if (!url) return;
  try {
    ws = new WebSocket(url);
    const status = document.getElementById('ws-status');
    ws.onopen = () => {
      wsManualClose = false;
      status.textContent = 'Status: Conectat ✓';
      status.classList.add('connected');
      showToast('WebSocket conectat');
    };
    ws.onclose = () => {
      status.textContent = 'Status: Deconectat';
      status.classList.remove('connected');
      if (!wsManualClose && document.getElementById('auto-connect').checked) {
        setTimeout(connectWS, 5000);
      }
    };
    ws.onerror = () => {
      status.textContent = 'Status: Eroare conexiune';
      status.classList.remove('connected');
    };
    ws.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        handleTikfinityEvent(data);
      } catch (e) {
        console.log('WS raw:', event.data);
      }
    };
  } catch (err) {
    showToast('Eroare la conectare WS');
  }
}

function disconnectWS() {
  wsManualClose = true;
  if (ws) { ws.close(); ws = null; }
  const status = document.getElementById('ws-status');
  status.textContent = 'Status: Deconectat';
  status.classList.remove('connected');
}

function handleTikfinityEvent(raw) {
  const data = raw.data || raw;
  const ev = (raw.event || raw.type || data.type || '').toString().toLowerCase();
  console.log('TikFinity event:', ev, data);
  const nick = data.nickname || data.uniqueId || data.userId || (data.user && data.user.nickname) || 'User';
  const avatar =
    data.profilePictureUrl || data.profilePicturUrl || data.avatar || data.avatarUrl ||
    (data.user && (data.user.profilePictureUrl || data.user.profilePicturUrl || data.user.avatar || data.user.avatarUrl)) ||
    null;
  const commentText = data.comment || data.content || data.text || data.message || '';
  if (['chat', 'member', 'join', 'viewer', 'follow', 'subscribe', 'gift', 'share', 'like', 'roomUser', ''].includes(ev)) {
    const wasOnRing = CHARACTERS.some(c => c.name === nick && c.occupied);
    onChatJoin(nick, avatar);
    if (!wasOnRing && !['chat', 'like'].includes(ev)) botGreeting(nick, botCityFromData(data));
  }
  if (ev === 'chat' && commentText) { botHandleChat(nick, commentText); if (window.chatPopupAdd) window.chatPopupAdd(nick, commentText); }
  if (ev === 'like') {
    const amt = Math.max(1, Math.min(10, parseInt(data.likeCount || data.count || 1) || 1));
    const target = CHARACTERS.find(c => c.name === nick);
    if (target) {
      const before = addLikesTo(target, amt);
      if (avatar) target.avatar = avatar;
      renderCharacters();
      checkMilestones(target, before);
      updateInfo();
    }
  }
  if (ev === 'gift' || data.giftName || data.giftType) {
    const taps = data.diamondCount || data.coins || data.repeatCount || data.giftCount || 0;
    const gTarget = CHARACTERS.find(c => c.name === nick);
    if (gTarget && taps > 0) {
      const gBefore = addLikesTo(gTarget, taps);
      if (avatar) gTarget.avatar = avatar;
      renderCharacters();
      checkMilestones(gTarget, gBefore);
    }
    totalPoints += Math.max(taps * 10, 0);
    updateInfo();
  }
  if (ev === 'share') {
    totalPoints += 500;
    updateInfo();
    playSoundFile('share', playCrownSound);
    showToast('+500 puncte (Share)');
  }
}

function launchFireworks(charId) {
  const el = document.getElementById(`char-${charId}`);
  if (!el) return;
  const colors = ['#ff2d95', '#00f0ff', '#a855f7', '#f59e0b', '#4ade80', '#ffffff'];
  for (let i = 0; i < 28; i++) {
    const p = document.createElement('span');
    p.className = 'firework-particle';
    const ang = (Math.PI * 2 * i) / 28 + Math.random() * 0.3;
    const dist = 55 + Math.random() * 60;
    p.style.setProperty('--dx', Math.cos(ang) * dist + 'px');
    p.style.setProperty('--dy', (Math.sin(ang) * dist - 40) + 'px');
    p.style.background = colors[i % colors.length];
    p.style.left = '50%';
    p.style.top = '12%';
    el.appendChild(p);
    setTimeout(() => p.remove(), 950);
  }
  const c = CHARACTERS[charId];
  showToast(`🎆 ${c ? c.name : ''} a ajuns la ${(c && c.likes) || 0} like-uri!`);
}

// ===================== BOT VORBITOR + SUNETE + WEBCAM HOST =====================
const BOT_PERSONALITIES = {
  'Kitty Elena': { rate: 0.98, pitch: 1.08, fem: true },
  'Prietenos & Cald': { rate: 1.0, pitch: 1.0, fem: true },
  'DJ / MC Party': { rate: 1.12, pitch: 0.92, fem: false },
  'Amuzant & Relaxat': { rate: 1.06, pitch: 1.05, fem: false },
  'Profesional & Concis': { rate: 1.0, pitch: 0.95, fem: false },
  'Ultra Caterincos - Miorita': { rate: 1.14, pitch: 1.1, fem: false }
};
const ROMANIAN_CITIES = ['Bucuresti', 'Oradea', 'Targu Jiu', 'Piatra Neamt', 'Cluj-Napoca', 'Timisoara', 'Iasi', 'Constanta', 'Craiova', 'Brasov', 'Sibiu', 'Galati', 'Ploiesti', 'Bacau', 'Arad'];
const PROMO_MESSAGES = [
  'Viziteaza djcioko.ro — gasesti toate informatiile daca vrei un party privat impreuna cu mine!',
  'Tine minte: djcioko.ro — toate informatiile pentru party-ul tau privat sunt acolo!'
];
const AUTO_QUESTIONS = [
  'Hei, de unde ne urmaresti? Scrie orasul tau in comentarii!',
  'Scrieti-ne ce piesa vreti sa auziti mai departe!',
  'Dati un tap-tap daca va place vibe-ul de acum!',
  'Ce gen vreti: party tare sau chill? Scrieti in comentarii!',
  'Aveti o dedicatie pentru cineva? Scrieti-o acum, o citim in LIVE!',
  'Urmariti profilul DJ CIOKO — apasati urmareste, ca la urmatorul LIVE sa fiti in prima linie!',
  'Distribuiti LIVE-ul mai departe — trimiteti-l prietenilor, sa vina si ei la caterinca!',
  'Hai cu inimioarele pe ecran! Tap-tap-tap, sa se vada ca suntem vii aici!'
];
let botHostTalking = false;
let botLastActivity = Date.now();
let botLastPromo = Date.now();
let botLastReply = 0;
const botSeenGreet = new Set();
const botVisualSeen = new Set();
let botVisualLastAt = 0;

async function botVisualComment(nick, avatar) {
  try {
    if (!document.getElementById('bot-visual')?.checked) return;
    const key = (localStorage.getItem('ballroomGroqKey') || '').trim();
    if (!key || !nick || !avatar || typeof avatar !== 'string' || !/^https?:\/\//.test(avatar)) return;
    const low = nick.toLowerCase();
    if (botVisualSeen.has(low)) return;
    const now = Date.now();
    if (now - botVisualLastAt < 45000) return;
    botVisualSeen.add(low);
    botVisualLastAt = now;
    const model = (document.getElementById('bot-visual-model')?.value || '').trim() || 'qwen/qwen3.6-27b';
        const prompt = 'Esti DJ CIOKO, in varianta Ultra Caterincos - Miorita, robotul de LIVE care face caterinca buna, nu rautacioasa. Scrie exact 2 propozitii scurte, in total maximum 35 de cuvinte, in romana vorbita, cu umor. Prima propozitie incepe exact: Bine ai venit, ' + nick + '! A doua propozitie este o caterinca usoara despre UN singur detaliu clar din poza: barba, mustata, lungimea parului, ochelari, palarie, casti, zambet, haine sau fundal. Exemplu de stil: nu doar descrie, compara haos: barba care cere shampoo separat, ochelari de parca a furat viitorul, parul pregatit de vant de petrecere. Nu inventa detalii care nu se vad. Nu mentiona sex, gen, varsta, etnie, sanatate, greutate, religie sau defecte personale. Nu jigni omul, glumeste doar de poza. Daca poza nu e clara, caterinca este ca poza s-a ascuns de camera, apoi invita persoana la dans.';
const stripped = avatar.replace(/^https?:\/\//, '');
const imageUrl = 'https://wsrv.nl/?url=' + encodeURIComponent(stripped) + '&output=jpg&w=512';
    const resp = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + key },
      body: JSON.stringify({
        model: model,
        messages: [{ role: 'user', content: [
          { type: 'text', text: prompt },
          { type: 'image_url', image_url: { url: imageUrl } }
        ]}],
       temperature: 0.95,
        max_tokens: 90
      })
    });
    if (!resp.ok) throw new Error('Groq HTTP ' + resp.status);
    const data = await resp.json();
    let text = (data && data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content || '').trim();
    if (text) {
      text = text.replace(/\s+/g, ' ').slice(0, 240);
      botSpeak(text, { interrupt: true });
    }
  } catch (e) {
    console.log('Bot vizual oprit:', e);
  }
}

document.getElementById('bot-visual-key').value = localStorage.getItem('ballroomGroqKey') || '';
const savedVisualModel = localStorage.getItem('ballroomGroqModel');
if (savedVisualModel) document.getElementById('bot-visual-model').value = savedVisualModel;
document.getElementById('bot-visual-key').addEventListener('change', (e) => {
  try { localStorage.setItem('ballroomGroqKey', e.target.value.trim()); } catch (err) {}
  showToast('🔑 Cheie Groq salvată doar local, pe acest laptop');
});
document.getElementById('bot-visual-model').addEventListener('change', (e) => {
  try { localStorage.setItem('ballroomGroqModel', e.target.value.trim()); } catch (err) {}
});
document.getElementById('bot-visual').checked = localStorage.getItem('ballroomVisualOn') === 'true';
document.getElementById('bot-visual').addEventListener('change', (e) => {
  try { localStorage.setItem('ballroomVisualOn', String(e.target.checked)); } catch (err) {}
});

function botPick(a) { return a[Math.floor(Math.random() * a.length)]; }

function botSpeak(text, opts) {
  opts = opts || {};
  if (!text) return;
  const voiceOn = document.getElementById('bot-voice')?.checked;
  if (voiceOn === false || botHostTalking) {
    try { if (window.__inFishFallback && window.__fishSayErr) window.__fishSayErr(botHostTalking ? 'Fish a picat ȘI Browser e oprit pentru că „Vorbesc eu acum” e ON — pune-l OFF.' : 'Fish a picat ȘI „Vocea botului” e OFF — pune ON.'); } catch (e) {}
    return;
  }
  try {
    const fishMode = window.__ballroomFishMode ? window.__ballroomFishMode() : '';
    if (!window.__inFishFallback && fishMode && String(fishMode).startsWith('fish') && typeof window.__ballroomFishSpeak === 'function') {
      window.__ballroomFishSpeak(text);
      return;
    }
  } catch (e) {}
  if (!('speechSynthesis' in window)) return;
  try {
    if (opts.interrupt) window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'ro-RO';
    const vv = parseInt(document.getElementById('vol-voice')?.value || '100');
    u.volume = Math.max(0, Math.min(1, vv / 100));
    const persName = document.getElementById('bot-personality')?.value || 'Prietenos & Cald';
    const pers = BOT_PERSONALITIES[persName] || BOT_PERSONALITIES['Prietenos & Cald'];
    u.rate = opts.rate || pers.rate;
    u.pitch = opts.pitch || pers.pitch;
    const voices = window.speechSynthesis.getVoices();
    const ro = voices.filter(v => (v.lang || '').toLowerCase().startsWith('ro'));
    const chosen = (pers.fem ? ro.find(v => /alina|elena|maria|ana|andreea/i.test(v.name)) : ro.find(v => /emil|andrei|mihai|vlad/i.test(v.name))) || ro[0] || voices.find(v => (v.lang || '').toLowerCase().startsWith('ro'));
    if (chosen) u.voice = chosen;
    window.__botSpeakingUntil = Date.now() + Math.min(20000, 900 + Math.round(text.length * 80 / (u.rate || 1)));
    try { document.getElementById('btn-bot-voice-toggle')?.classList.add('bot-speaking'); } catch (_) {}
    u.onend = () => { window.__botSpeakingUntil = 0; try { document.getElementById('btn-bot-voice-toggle')?.classList.remove('bot-speaking'); } catch (_) {} };
    u.onerror = () => { window.__botSpeakingUntil = 0; try { document.getElementById('btn-bot-voice-toggle')?.classList.remove('bot-speaking'); } catch (_) {} };
    try { window.speechSynthesis.speak(u); } catch (e) { window.__botSpeakingUntil = 0; }
  } catch (e) {}
}

function botLocalReply(nick, comment) {
  const n = nick || 'prietene';
  const t = ' ' + (comment || '').toLowerCase().trim() + ' ';
  const persName = document.getElementById('bot-personality')?.value || '';
  if (persName === 'Ultra Caterincos - Miorita') {
    if (t.includes('salut') || t.includes('buna') || t.includes('bună')) return `Salut, ${n}! Bine ai venit in Miorita LIVE! Asaza-te comod, ca aici tap-ul nu costa impozit.`;
    if (t.includes('ce faci') || t.includes('cum esti')) return `Eu? Ca romanul in trafic: inaintez incet, dar sigur. Tu cum rezisti, ${n}?`;
    if (t.includes('multum') || t.includes('mersi') || t.includes('thanks') || t.includes('bravo')) return `Cu placere, ${n}! Cand si un tap cade din cer, e luna plina pe LIVE.`;
    if (t.includes('urmares') || t.includes('urmareste') || t.includes('abonat') || t.includes('follow')) return `Bravo, ${n}! Ai apasat urmareste profilul — de acum primesti caterinca pe viu, direct in prima linie!`;
    if (t.includes('distribu') || t.includes('share') || t.includes('trimite mai departe')) return `Respect, ${n}! Ai distribuit LIVE-ul — ai adus lumea la Miorita, te-ai aratat om de echipa!`;
    if (t.includes('tap') || t.includes('inimioar') || t.includes('inimioare') || t.includes('like')) return `Bravo, ${n}! Inimioare pe ecran, te rog! Ai spart gheata cu o inima. Vezi ca se poate si fara sa te usture degetul!`;
    if (t.includes('?')) return `Buna intrebare, ${n}! Raspunsul scurt: da, dar cu un tap alaturi ar merge de doua ori mai bine.`;
    return `${n}, te-am auzit! Mesaj receptionat in Miorita. Acum si un tap, sa completam dosarul!`;
  }
  if (t.includes('salut') || t.includes('buna') || t.includes('bună') || t.includes('salutare')) return `Salut, ${n}! Bine ai venit pe LIVE, ma bucur ca esti aici!`;
  if (t.includes('ce faci') || t.includes('cum esti') || t.includes('ce mai faci')) return `Bine, multumesc, ${n}! Pe LIVE mergem tare. Tu cum esti?`;
  if (t.includes('multum') || t.includes('mersi') || t.includes('thanks') || t.includes('bravo')) return `Cu placere, ${n}! Multumim si noi ca esti alaturi de noi.`;
  if (t.includes('karaoke')) return `${n}, intra pe music.soundrecordstudio.ro, sectiunea Karaoke, si canta cu noi!`;
  if (t.includes('muzic') || t.includes('pies') || t.includes('melod') || t.includes('ascult')) return `${n}, poti asculta muzica pe music.soundrecordstudio.ro. Acolo gasesti toate albumele!`;
  if (t.includes('pret') || t.includes('cat costa') || t.includes('costa')) return `${n}, preturile le gasesti pe djcioko.ro si music.soundrecordstudio.ro.`;
  if (t.includes('unde') || t.includes('site') || t.includes('link') || t.includes('dj cioko') || t.includes('cioko')) return `${n}, ne gasesti pe djcioko.ro. Te asteptam acolo!`;
  if (t.includes('urmares') || t.includes('urmareste') || t.includes('abonat') || t.includes('follow')) return `Multumim, ${n}! Urmareste profilul ca sa nu ratezi urmatorul LIVE!`;
  if (t.includes('distribu') || t.includes('share') || t.includes('trimite mai departe')) return `Multumim, ${n}! Distribuie LIVE-ul mai departe, sa ajunga caterinca si la prietenii tai!`;
  if (t.includes('tap') || t.includes('inimioar') || t.includes('inimioare') || t.includes('like')) return `Multumim, ${n}, pentru inimioare! Hai cu inimioarele pe ecran! Esti cel mai tare!`;
  if (t.includes('?')) return `${n}, buna intrebare! Raspundem imediat, stai pe LIVE cu noi.`;
  const generic = [
    `${n}, te-am auzit! Multumim ca ne scrii pe LIVE.`,
    `Buna, ${n}! Am vazut mesajul tau, suntem aici cu tine.`,
    `Te salut, ${n}! Mesajul tau a ajuns la noi. Spune-ne de unde ne urmaresti!`
  ];
  return botPick(generic);
}

function botCityFromData(data) {
  try {
    const cand = [data.city, data.town, data.location, data.region, data.userCity, data.userLocation,
      data.user && (data.user.city || data.user.town || data.user.location || data.user.region),
      data.userDetails && (data.userDetails.city || data.userDetails.town || data.userDetails.location || data.userDetails.region),
      data.profile && (data.profile.city || data.profile.location)];
    for (const c of cand) {
      if (!c) continue;
      if (typeof c === 'string' && c.trim().length >= 2 && c.trim().length <= 40) return c.trim();
      if (typeof c === 'object') { const nm = c.name || c.city || c.town || ''; if (nm) return String(nm).trim(); }
    }
  } catch (e) {}
  return '';
}
function botGreeting(nick, city) {
  if (!nick || botSeenGreet.has(nick.toLowerCase())) return;
  botSeenGreet.add(nick.toLowerCase());
  const realCity = (city || '').trim();
  const greetings = realCity ? [
    `Salut, ${nick}! Bine ai venit pe LIVE in Miorita! Te-am vazut ca esti din ${realCity} — ce se mai aude pe acolo?`,
    `Bine ai venit, ${nick}! Tocmai din ${realCity} direct in prima linie la DJ CIOKO! Scrie-ne din ce oras ne urmaresti!`
  ] : [
    `Salut, ${nick}! Bine ai venit pe LIVE la DJ CIOKO! Scrie-ne de unde ne urmaresti!`,
    `Bine ai venit, ${nick}! Ne bucuram sa te vedem pe LIVE. Scrie-ne de unde ne urmaresti!`,
    `${nick}, bine ai venit la DJ! Da volumul tare si scrie-ne in comentarii ce piesa vrei sa auzi!`,
    `Respect, ${nick}! Esti pe LIVE cu DJ Cioko. Comenteaza, intreaba, cere o piesa — suntem aici pentru tine!`
  ];
  botSpeak(botPick(greetings));
}

let audioUnlockedCtx = null;
function getAudioCtx() {
  if (!audioUnlockedCtx) { try { audioUnlockedCtx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return null; } }
  if (audioUnlockedCtx.state === 'suspended') audioUnlockedCtx.resume().catch(() => {});
  return audioUnlockedCtx;
}
const soundCache = {};
function playSoundFile(name, fallbackFn, onEnded) {
  const key = name;
  let endedCalled = false;
  const fireEnded = () => { if (!endedCalled && typeof onEnded === 'function') { endedCalled = true; try { onEnded(); } catch (e) {} } };
  const playFallback = () => { if (typeof fallbackFn === 'function') { try { fallbackFn(); } catch (e) {} } fireEnded(); };
  try {
    if (!soundCache[key]) {
      const a = new Audio('assets/sounds/' + name + '.mp3');
      a.preload = 'auto';
      soundCache[key] = a;
      a.addEventListener('error', () => { playFallback(); }, { once: true });
      a.addEventListener('ended', () => { fireEnded(); });
    }
    const a = soundCache[key];
    a.volume = Math.max(0, Math.min(1, (parseInt(document.getElementById('vol-sound')?.value || '85') || 0) / 100));
    a.currentTime = 0;
    dancersJump();
    const p = a.play();
    if (p && p.catch) p.catch(() => playFallback());
  } catch (e) { playFallback(); }
}
function preloadSounds() {
  ['coroana', 'aplauze', 'tap500', 'share', 'promo', 'salut'].forEach(n => {
    try { const a = new Audio('assets/sounds/' + n + '.mp3'); a.preload = 'auto'; soundCache[n] = a; } catch (e) {}
  });
}

function playCrownSound() {
  const ctx = getAudioCtx(); if (!ctx) return;
  const notes = [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5];
  notes.forEach((f, i) => {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'triangle'; o.frequency.value = f;
    const t = ctx.currentTime + i * 0.13;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.22, t + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.32);
    o.connect(g); g.connect(ctx.destination);
    o.start(t); o.stop(t + 0.35);
  });
}
function playApplauseSound() {
  const ctx = getAudioCtx(); if (!ctx) return;
  const dur = 2.4, sr = ctx.sampleRate;
  const buffer = ctx.createBuffer(1, Math.floor(sr * dur), sr);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) {
    const t = i / sr;
    const env = Math.min(1, t * 3) * Math.exp(-t * 1.1);
    let clap = 0;
    if (Math.random() < 0.035) clap = (Math.random() * 2 - 1) * env;
    data[i] = (Math.random() * 2 - 1) * 0.10 * env + clap * 0.9;
  }
  const src = ctx.createBufferSource(); src.buffer = buffer;
  const filt = ctx.createBiquadFilter(); filt.type = 'bandpass'; filt.frequency.value = 1600; filt.Q.value = 0.7;
  const g = ctx.createGain(); g.gain.value = 0.85;
  src.connect(filt); filt.connect(g); g.connect(ctx.destination);
  src.start();
}

function makeDJ(target) {
  if (!target) return;
  launchBigFireworks();
  showGoldenTitle(9000);
  target.crown = true;
  target.occupied = true;
  currentDJ = target.id;
  document.getElementById('dj-name').textContent = target.name;
  renderCharacters();
  updateInfo();
  playSoundFile('aplauze', playApplauseSound, () => botSpeak(`Noul nostru DJ este ${target.name}!`, { interrupt: true, rate: 1.05, pitch: 0.95 }));
  showToast(`🎧 ${target.name} a preluat DJ Booth!`);
}

function checkMilestones(target, before) {
  if (!target) return;
  const after = target.likes || 0;
  if (before < 30 && after >= 30) launchFireworks(target.id);
  if (before < 50 && after >= 50 && !target.crown) {
    target.crown = true;
    renderCharacters();
    playSoundFile('coroana', playCrownSound, () => botSpeak(`Felicitari, ${target.name}! Ai primit coroana!`, { interrupt: true }));
    showToast(`👑 ${target.name} a primit coroana!`);
  }
  if (before < 100 && after >= 100 && currentDJ !== target.id) {
    makeDJ(target);
  }
  if (before < 500 && after >= 500) {
    target.crown = true;
    renderCharacters();
    playSoundFile('tap500', playApplauseSound, () => botSpeak(`Incredibil, ${target.name}! Cinci sute de tap-uri! Esti legenda balului!`, { interrupt: true }));
    launchBigFireworks();
    launchFireworks(target.id);
    setTimeout(() => launchFireworks(target.id), 700);
    showToast(`🏆 ${target.name} — Legenda Balului (500 tap-uri)!`);
  }
}

function botHandleChat(nick, comment) {
  botLastActivity = Date.now();
  const ch = CHARACTERS.find(c => c.name === nick && c.occupied);
  if (ch) ch.lastActive = Date.now();
  const readOn = document.getElementById('bot-read-chat')?.checked;
  if (readOn === false || botHostTalking) return;
  const text = (comment || '').trim();
  if (text.length < 3 || !/[A-Za-zÀ-ÿ]/.test(text)) return;
  const low = text.toLowerCase();
  if (['http://', 'https://', 'wa.me/', 't.me/'].some(p => low.includes(p))) return;
  if (/\b(pune|porneste|da-mi|baga|canta|vreau sa aud|merge o piesa|melodie)\b/i.test(text)) {
    botSpeak(`Am notat cererea, ${nick}! Intra pe lista noastra muzicala!`, {});
    return;
  }
  const now = Date.now();
  if (now - botLastReply < 2500) return;
  botLastReply = now;
  botSpeak(botLocalReply(nick, text), {});
}

function botTimers() {
  setInterval(() => {
    const autoOn = document.getElementById('bot-auto')?.checked;
    if (autoOn === false || botHostTalking) { botLastPromo = Date.now(); botLastActivity = Date.now(); return; }
    const now = Date.now();
    if (now - botLastPromo >= 180000) {
      botLastPromo = now;
      playSoundFile('promo', () => botSpeak(botPick(PROMO_MESSAGES), {}));
      return;
    }
    if (now - botLastActivity >= 75000) {
      botLastActivity = now;
      botSpeak(botPick(AUTO_QUESTIONS), {});
    }
  }, 5000);
}

function playGong() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.frequency.value = 523.25;
    gain.gain.setValueAtTime(0.25, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.9);
    osc.start();
    osc.stop(ctx.currentTime + 0.9);
  } catch (e) {}
}

function showToast(msg) {
  const toast = document.createElement('div');
  toast.textContent = msg;
  toast.style.cssText = `
    position: fixed; bottom: 24px; left: 50%; transform: translateX(-50%);
    background: linear-gradient(135deg, #7c3aed, #a855f7);
    padding: 11px 22px; border-radius: 12px; font-size: 0.9rem;
    z-index: 9999; box-shadow: 0 6px 25px rgba(0,0,0,0.45);
    font-weight: 500;
  `;
  document.body.appendChild(toast);
  setTimeout(() => toast.remove(), 2600);
}

const APP_VERSION = 'v34';
try { const _av = document.getElementById('app-version'); if (_av) _av.textContent = APP_VERSION; } catch (e) {}

// v31: bot mereu pornit implicit (Ultra Caterincos - Miorita + scanare profil activa)
try {
  const _pers = document.getElementById('bot-personality');
  if (_pers) { _pers.value = 'Ultra Caterincos - Miorita'; try { localStorage.setItem('ballroomBotPersonality', _pers.value); } catch (e) {} _pers.addEventListener('change', () => { try { localStorage.setItem('ballroomBotPersonality', _pers.value); } catch (e) {} }); }
  const _bv = document.getElementById('bot-voice'); if (_bv) _bv.checked = true;
  const _br = document.getElementById('bot-read-chat'); if (_br) _br.checked = true;
  const _ba = document.getElementById('bot-auto'); if (_ba) _ba.checked = true;
  const _bvis = document.getElementById('bot-visual'); if (_bvis) { _bvis.checked = true; _bvis.dispatchEvent(new Event('change')); try { localStorage.setItem('ballroomVisualOn', 'true'); } catch (e) {} }
  if (typeof syncBotVoiceBtn === 'function') syncBotVoiceBtn();
  const _sc = document.getElementById('scene-select');
  if (_sc) {
    const _sv = localStorage.getItem('ballroomSceneSel');
    const _toApply = (_sv && ['1','2','3'].includes(String(_sv))) ? +_sv : 1;
    _sc.value = String(_toApply);
    try { localStorage.setItem('ballroomSceneSel', String(_toApply)); } catch (e) {}
    if (typeof applyPresetScene === 'function') { try { applyPresetScene(_toApply); } catch (e) {} }
    _sc.addEventListener('change', () => { try { localStorage.setItem('ballroomSceneSel', _sc.value); } catch (e) {} });
  }
} catch (e) {}

// Start
init();
