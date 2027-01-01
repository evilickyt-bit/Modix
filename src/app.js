import { AvatarEngine } from './3d/avatarEngine.js?v=5';
import {
  analyzeAvatarPhoto,
  getApiStatuses,
  loadApiConfig,
  removeGarmentBackground,
  saveApiConfig
} from './services/apiAdapters.js?v=5';
import { evaluateOutfit } from './services/fashionAdvisor.js?v=5';

const INITIAL_WARDROBE = [
  {
    id: 'blazer-noir',
    name: 'Blazer Lana Negro',
    category: 'top',
    color: '#202024',
    image: './assets/garments/blazer.jpg',
    textureUrl: './assets/garments/blazer.jpg',
    hdRender: './assets/models/look-blazer.jpg',
    sleeves: true,
    longSleeve: true,
    roughness: 0.78,
    segmented: false
  },
  {
    id: 'shirt-ivory',
    name: 'Camisa Seda Marfil',
    category: 'top',
    color: '#efe7d8',
    image: './assets/garments/shirt.jpg',
    textureUrl: './assets/garments/shirt.jpg',
    hdRender: './assets/models/look-shirt.jpg',
    sleeves: true,
    longSleeve: true,
    roughness: 0.42,
    segmented: false
  },
  {
    id: 'trousers-camel',
    name: 'Pantalón Camel Sastre',
    category: 'bottom',
    color: '#b4926c',
    image: './assets/garments/trousers.jpg',
    textureUrl: './assets/garments/trousers.jpg',
    wide: true,
    roughness: 0.74,
    segmented: false
  }
];

const ANIM_LABELS = {
  mirror: 'Espejo',
  catwalk: 'Pasarela',
  profile: 'Perfil',
  spin360: '360°'
};

class ModixApp {
  constructor() {
    this.wardrobe = [...INITIAL_WARDROBE];
    this.wardrobeFilter = 'all';
    this.pendingDigitized = null;
    this.avatar = null;
    this.viewMode = 'hd';
    this.hdZoom = 1;
    this.hdTiltX = 0;
    this.hdTiltY = 0;
    this.toastTimer = null;
    this.modelViewer = document.getElementById('avatar-modix');
    this.demoModels = [
      'https://models.readyplayer.me/64bfa15f0e72c63d7c3934a6.glb',
      'https://models.readyplayer.me/64f1a5e1d52e3a42e8a7f1a1.glb'
    ];
    this.demoModelIndex = 0;
    this.walkTimer = null;

    this.init3D();
    this.bindNavigation();
    this.bindModeSwitch();
    this.bindReadyPlayerMe();
    this.bindHdGestures();
    this.bindStageControls();
    this.bindWardrobe();
    this.bindProfile();
    this.bindApiModal();
    this.renderWardrobe();
    this.updateAdvisorUI();
    this.updateApiStatusBadges();
    this.registerServiceWorker();
  }

  init3D() {
    const viewport = document.getElementById('viewport-3d');
    const fallback = document.getElementById('webgl-fallback');
    try {
      this.avatar = new AvatarEngine(viewport);
      this.avatar.updateState({
        equippedTop: this.wardrobe[0],
        equippedBottom: this.wardrobe[2]
      });
      if (this.modelViewer) {
        const threeCanvas = viewport?.querySelector('canvas');
        if (threeCanvas) threeCanvas.style.display = 'none';
        const savedGlb = localStorage.getItem('modix_rpm_avatar_url');
        if (savedGlb) {
          this.modelViewer.src = savedGlb;
        }
      }
      this.updateStageBadge();
    } catch (err) {
      console.error('WebGL initialization error:', err);
      if (!this.modelViewer && fallback) fallback.style.display = 'flex';
    }
  }

  registerServiceWorker() {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    }
  }

  toast(message) {
    const el = document.getElementById('toast');
    if (!el) return;
    el.textContent = message;
    el.classList.add('visible');
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => el.classList.remove('visible'), 2500);
  }

  switchScreen(screenId) {
    document.querySelectorAll('.screen').forEach((s) => {
      s.classList.toggle('active', s.id === `screen-${screenId}`);
    });
    document.querySelectorAll('.nav-item').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.screen === screenId);
    });
    if (screenId === 'advisor') {
      this.updateAdvisorUI();
    }
  }

  bindNavigation() {
    document.querySelectorAll('.nav-item').forEach((btn) => {
      btn.addEventListener('click', () => this.switchScreen(btn.dataset.screen));
    });

    document.getElementById('btn-reset-camera').addEventListener('click', () => {
      this.avatar?.resetCamera();
      this.hdZoom = 1;
      this.hdTiltX = 0;
      this.hdTiltY = 0;
      this.applyHdAdjustments();
      if (this.modelViewer) {
        this.applyModelViewerMode('mirror');
      }
      this.toast('Cámara centrada');
    });

    document.getElementById('btn-next-avatar')?.addEventListener('click', () => {
      this.nextDemoModel();
    });
  }

  setViewMode(mode) {
    const hdStage = document.getElementById('hd-stage');
    const viewport3d = document.getElementById('viewport-3d');
    this.viewMode = mode;
    document.querySelectorAll('.mode-pill[data-mode]').forEach((p) => {
      p.classList.toggle('active', p.dataset.mode === mode);
    });
    if (mode === 'hd') {
      hdStage?.classList.add('active');
      viewport3d?.classList.add('hidden');
    } else {
      hdStage?.classList.remove('active');
      viewport3d?.classList.remove('hidden');
      window.dispatchEvent(new Event('resize'));
    }
    this.updateStageBadge();
  }

  bindModeSwitch() {
    document.querySelectorAll('.mode-pill[data-mode]').forEach((pill) => {
      pill.addEventListener('click', () => {
        this.setViewMode(pill.dataset.mode);
      });
    });
  }

  bindHdGestures() {
    const hdStage = document.getElementById('hd-stage');
    const rig = document.getElementById('hd-model-rig');
    if (!hdStage || !rig) return;
    let dragging = false;
    let startX = 0;
    let startY = 0;

    hdStage.addEventListener('pointerdown', (e) => {
      dragging = true;
      startX = e.clientX;
      startY = e.clientY;
    });
    window.addEventListener('pointermove', (e) => {
      if (!dragging || this.viewMode !== 'hd') return;
      const dx = e.clientX - startX;
      const dy = e.clientY - startY;
      startX = e.clientX;
      startY = e.clientY;
      this.hdTiltY = Math.max(-14, Math.min(14, this.hdTiltY + dx * 0.14));
      this.hdTiltX = Math.max(-6, Math.min(6, this.hdTiltX - dy * 0.08));
      rig.style.animation = 'none';
      this.applyHdAdjustments();
    });
    window.addEventListener('pointerup', () => {
      dragging = false;
    });
    hdStage.addEventListener('wheel', (e) => {
      if (this.viewMode !== 'hd') return;
      e.preventDefault();
      this.hdZoom = Math.max(0.95, Math.min(1.65, this.hdZoom - e.deltaY * 0.001));
      this.applyHdAdjustments();
    }, { passive: false });
  }

  applyHdAdjustments() {
    const img = document.getElementById('hd-model-img');
    const rig = document.getElementById('hd-model-rig');
    if (!img || !rig || !this.avatar) return;
    const s = this.avatar.state;
    const widthScale = 0.94 + ((s.weight - 45) / 75) * 0.14 + (s.shoulders - 1) * 0.18;
    const heightScale = 0.96 + ((s.height - 150) / 50) * 0.08;
    img.style.transform = `scale(${(widthScale * this.hdZoom).toFixed(3)}, ${(heightScale * this.hdZoom).toFixed(3)})`;
    if (this.hdTiltX !== 0 || this.hdTiltY !== 0) {
      rig.style.transform = `rotateY(${this.hdTiltY.toFixed(1)}deg) rotateX(${this.hdTiltX.toFixed(1)}deg)`;
    }
  }

  bindReadyPlayerMe() {
    const btnCreate = document.getElementById('btn-create-rpm');
    const btnClose = document.getElementById('btn-close-rpm');
    const overlay = document.getElementById('rpm-overlay');
    const frame = document.getElementById('rpm-frame');
    if (!overlay || !frame) return;

    const openCreator = () => {
      if (!frame.src || frame.src === 'about:blank') {
        frame.src = 'https://demo.readyplayer.me/avatar?frameApi';
      }
      overlay.classList.add('open');
      overlay.setAttribute('aria-hidden', 'false');
    };

    const closeCreator = () => {
      overlay.classList.remove('open');
      overlay.setAttribute('aria-hidden', 'true');
    };

    btnCreate?.addEventListener('click', openCreator);
    btnClose?.addEventListener('click', closeCreator);

    window.addEventListener('message', (event) => {
      let json = null;
      try {
        json = typeof event.data === 'string' ? JSON.parse(event.data) : event.data;
      } catch {
        return;
      }
      if (!json || json.source !== 'readyplayerme') return;

      if (json.eventName === 'v1.frame.ready') {
        frame.contentWindow?.postMessage(
          JSON.stringify({
            target: 'readyplayerme',
            type: 'subscribe',
            eventName: 'v1.avatar.exported'
          }),
          '*'
        );
      }

      if (json.eventName === 'v1.avatar.exported' && json.data?.url) {
        const nuevoGlb = json.data.url;
        if (this.modelViewer) {
          this.modelViewer.src = nuevoGlb;
          localStorage.setItem('modix_rpm_avatar_url', nuevoGlb);
        }
        this.setViewMode('3d');
        closeCreator();
        this.toast('¡Nuevo personaje 3D cargado!');
      }
    });
  }

  nextDemoModel() {
    if (!this.modelViewer || !this.demoModels.length) return;
    this.demoModelIndex = (this.demoModelIndex + 1) % this.demoModels.length;
    const nextUrl = this.demoModels[this.demoModelIndex];
    this.modelViewer.src = nextUrl;
    localStorage.setItem('modix_rpm_avatar_url', nextUrl);
    if (this.viewMode !== '3d') {
      this.setViewMode('3d');
    }
    this.toast('Personaje 3D cambiado');
  }

  applyModelViewerMode(modo) {
    const viewer = this.modelViewer;
    if (!viewer) return;

    if (this.walkTimer) {
      clearInterval(this.walkTimer);
      this.walkTimer = null;
    }

    if (modo === 'mirror') {
      viewer.autoRotate = false;
      viewer.removeAttribute('auto-rotate');
      viewer.cameraOrbit = '0deg 85deg 2.6m';
      viewer.setAttribute('camera-orbit', '0deg 85deg 2.6m');
    } else if (modo === 'catwalk') {
      viewer.autoRotate = false;
      viewer.removeAttribute('auto-rotate');
      viewer.cameraOrbit = '0deg 85deg 2.9m';
      viewer.setAttribute('camera-orbit', '0deg 85deg 2.9m');
      if (viewer.availableAnimations && viewer.availableAnimations.length > 0) {
        const walkAnim = viewer.availableAnimations.find((a) => /walk|run|idle/i.test(a));
        if (walkAnim) {
          viewer.animationName = walkAnim;
          viewer.play?.();
        }
      }
      let t = 0;
      this.walkTimer = setInterval(() => {
        t += 0.08;
        const sway = Math.sin(t) * 6;
        const orbit = `${sway.toFixed(1)}deg 85deg 2.9m`;
        viewer.cameraOrbit = orbit;
        viewer.setAttribute('camera-orbit', orbit);
      }, 40);
    } else if (modo === 'profile') {
      viewer.autoRotate = false;
      viewer.removeAttribute('auto-rotate');
      viewer.cameraOrbit = '90deg 85deg 2.6m';
      viewer.setAttribute('camera-orbit', '90deg 85deg 2.6m');
    } else if (modo === 'spin360') {
      viewer.autoRotate = true;
      viewer.setAttribute('auto-rotate', '');
    }
  }

  applyModelViewerMeasures() {
    if (!this.modelViewer || !this.avatar) return;
    const s = this.avatar.state;
    const scaleY = s.height / 174;
    const scaleX = (s.weight / 66) * 0.45 + s.shoulders * 0.25 + s.waist * 0.15 + s.hips * 0.15;
    this.modelViewer.style.transform = `scale(${scaleX.toFixed(3)}, ${scaleY.toFixed(3)})`;
  }

  bindStageControls() {
    // Collapsible bottom sheet
    const sheet = document.getElementById('stage-sheet');
    document.getElementById('sheet-toggle').addEventListener('click', () => {
      sheet.classList.toggle('collapsed');
    });

    // Sheet tabs
    document.querySelectorAll('.sheet-tab').forEach((tab) => {
      tab.addEventListener('click', () => {
        sheet.classList.remove('collapsed');
        const target = tab.dataset.tab;
        document.querySelectorAll('.sheet-tab').forEach((t) => t.classList.toggle('active', t === tab));
        document.querySelectorAll('.tab-panel').forEach((p) => p.classList.toggle('active', p.id === `tab-${target}`));
      });
    });

    // Animation rail
    const hdRig = document.getElementById('hd-model-rig');
    document.querySelectorAll('.rail-btn[data-anim]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const mode = btn.dataset.anim;
        document.querySelectorAll('.rail-btn[data-anim]').forEach((b) => b.classList.toggle('active', b === btn));
        this.avatar?.setAnimation(mode);
        this.applyModelViewerMode(mode);
        if (hdRig) {
          this.hdTiltX = 0;
          this.hdTiltY = 0;
          hdRig.style.animation = '';
          hdRig.style.transform = '';
          hdRig.classList.remove('anim-mirror', 'anim-catwalk', 'anim-profile', 'anim-spin360');
          hdRig.classList.add(`anim-${mode}`);
        }
        this.updateStageBadge();
      });
    });

    // Sliders mapping
    const sliderConfigs = [
      { id: 'height', prop: 'height', fmt: (v) => `${v} cm` },
      { id: 'weight', prop: 'weight', fmt: (v) => `${v} kg` },
      { id: 'shoulders', prop: 'shoulders', fmt: (v) => `${Math.round(v * 100)}%` },
      { id: 'waist', prop: 'waist', fmt: (v) => `${Math.round(v * 100)}%` },
      { id: 'hips', prop: 'hips', fmt: (v) => `${Math.round(v * 100)}%` },
      { id: 'muscle', prop: 'muscle', fmt: (v) => `${Math.round(v * 100)}%` },
      { id: 'jaw', prop: 'jaw', fmt: (v) => `${Math.round(v * 100)}%` },
      { id: 'nose', prop: 'nose', fmt: (v) => `${Math.round(v * 100)}%` },
      { id: 'eyes', prop: 'eyes', fmt: (v) => `${Math.round(v * 100)}%` },
      { id: 'posture', prop: 'posture', fmt: (v) => `${Math.round(v * 20)}°` }
    ];

    sliderConfigs.forEach(({ id, prop, fmt }) => {
      const input = document.getElementById(`sl-${id}`);
      const label = document.getElementById(`val-${id}`);
      if (!input) return;
      input.addEventListener('input', () => {
        const val = parseFloat(input.value);
        if (label) label.textContent = fmt(val);
        this.avatar?.updateState({ [prop]: val });
        this.applyHdAdjustments();
        this.applyModelViewerMeasures();
        if (prop === 'height') {
          this.updateStageBadge();
          const profH = document.getElementById('prof-height');
          if (profH) profH.value = val;
        }
        if (prop === 'weight') {
          const profW = document.getElementById('prof-weight');
          if (profW) profW.value = val;
        }
      });
    });

    // Chip groups (somatotype, expression, hairStyle)
    document.querySelectorAll('.chip-row[data-group]').forEach((groupEl) => {
      const prop = groupEl.dataset.group;
      groupEl.querySelectorAll('.chip').forEach((chip) => {
        chip.addEventListener('click', () => {
          groupEl.querySelectorAll('.chip').forEach((c) => c.classList.toggle('active', c === chip));
          this.avatar?.updateState({ [prop]: chip.dataset.value });
          if (prop === 'somatotype') {
            this.updateAdvisorUI();
          }
        });
      });
    });

    // Skin swatches
    document.querySelectorAll('#skin-swatches .swatch').forEach((sw) => {
      sw.addEventListener('click', () => {
        document.querySelectorAll('#skin-swatches .swatch').forEach((s) => s.classList.toggle('active', s === sw));
        this.avatar?.updateState({ skinTone: sw.dataset.skin });
        const img = document.getElementById('hd-model-img');
        if (img) {
          const toneFilters = {
            '#f1d3be': 'brightness(1.12) contrast(0.98)',
            '#e4be9d': 'brightness(1.06)',
            '#d8aa86': 'brightness(1)',
            '#b98662': 'brightness(0.94) saturate(1.08)',
            '#8c5c3e': 'brightness(0.84) saturate(1.12)',
            '#5a3825': 'brightness(0.74) contrast(1.06) saturate(1.14)'
          };
          img.style.filter = toneFilters[sw.dataset.skin] || 'none';
        }
        this.updateAdvisorUI();
      });
    });
  }

  updateStageBadge() {
    const el = document.getElementById('stage-status-text');
    if (!el || !this.avatar) return;
    const animLabel = ANIM_LABELS[this.avatar.state.animation] || 'Estudio';
    const modeLabel = this.viewMode === 'hd' ? 'Foto HD' : '3D';
    el.textContent = `${modeLabel} · ${animLabel} · ${this.avatar.state.height} cm`;
  }

  bindWardrobe() {
    const fileInput = document.getElementById('input-garment-file');
    const previewBox = document.getElementById('digitize-preview');
    const canvas = document.getElementById('digitize-canvas');
    const modeLabel = document.getElementById('digitize-mode-label');
    const nameInput = document.getElementById('new-garment-name');
    const catSelect = document.getElementById('new-garment-category');

    fileInput.addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;

      const reader = new FileReader();
      reader.onload = async () => {
        const img = new Image();
        img.onload = async () => {
          modeLabel.textContent = 'Segmentando fondo...';
          previewBox.classList.add('visible');
          const result = await removeGarmentBackground(file, img, canvas);
          this.pendingDigitized = {
            dataUrl: result.dataUrl,
            color: result.dominantColor,
            mode: result.mode
          };
          modeLabel.textContent =
            result.mode === 'remove.bg'
              ? `Fondo eliminado (remove.bg) · ${result.dominantColor}`
              : `Fondo eliminado (Canvas) · ${result.dominantColor}`;
          if (!nameInput.value) {
            nameInput.value = file.name.replace(/\.[^/.]+$/, '').slice(0, 22) || 'Mi Prenda';
          }
          this.toast('Prenda digitalizada correctamente');
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });

    document.getElementById('btn-save-garment').addEventListener('click', () => {
      if (!this.pendingDigitized) return;
      const category = catSelect.value;
      const garment = {
        id: `custom-${Date.now()}`,
        name: nameInput.value.trim() || 'Prenda Digitalizada',
        category,
        color: this.pendingDigitized.color,
        image: this.pendingDigitized.dataUrl,
        textureUrl: this.pendingDigitized.dataUrl,
        sleeves: category === 'top',
        longSleeve: false,
        wide: false,
        roughness: 0.65,
        segmented: true
      };
      this.wardrobe.unshift(garment);
      this.equipGarment(garment);
      this.pendingDigitized = null;
      nameInput.value = '';
      fileInput.value = '';
      previewBox.classList.remove('visible');
      this.switchScreen('stage');
    });

    // Wardrobe filters
    document.querySelectorAll('#wardrobe-filters .chip').forEach((chip) => {
      chip.addEventListener('click', () => {
        document.querySelectorAll('#wardrobe-filters .chip').forEach((c) => c.classList.toggle('active', c === chip));
        this.wardrobeFilter = chip.dataset.filter;
        this.renderWardrobe();
      });
    });
  }

  equipGarment(garment) {
    if (!this.avatar) return;
    if (garment.category === 'top') {
      this.avatar.updateState({ equippedTop: garment });
    } else {
      this.avatar.updateState({ equippedBottom: garment });
    }

    // Update Photorealistic HD studio view
    const hdImg = document.getElementById('hd-model-img');
    const overlay = document.getElementById('hd-garment-overlay');
    const tint = document.getElementById('hd-tint-layer');
    if (tint) tint.style.opacity = '0';

    if (garment.hdRender && hdImg) {
      hdImg.style.opacity = '0.35';
      setTimeout(() => {
        hdImg.src = garment.hdRender;
        hdImg.style.opacity = '1';
      }, 120);
      if (overlay) {
        overlay.classList.remove('visible', 'bottom-fit');
        overlay.removeAttribute('src');
      }
    } else if (garment.segmented && overlay) {
      overlay.src = garment.image;
      overlay.classList.add('visible');
      overlay.classList.toggle('bottom-fit', garment.category === 'bottom');
    } else if (garment.category === 'bottom' && overlay && !garment.segmented) {
      overlay.classList.remove('visible', 'bottom-fit');
    }

    this.renderWardrobe();
    this.updateAdvisorUI();
    this.toast(`Probando: ${garment.name}`);
  }

  renderWardrobe() {
    const grid = document.getElementById('wardrobe-grid');
    if (!grid) return;

    const topId = this.avatar?.state.equippedTop?.id;
    const bottomId = this.avatar?.state.equippedBottom?.id;

    const items = this.wardrobe.filter((item) =>
      this.wardrobeFilter === 'all' ? true : item.category === this.wardrobeFilter
    );

    grid.innerHTML = items
      .map((item) => {
        const isEquipped = item.id === topId || item.id === bottomId;
        const catText = item.category === 'top' ? 'Superior' : 'Inferior';
        return `
          <article class="garment-card ${isEquipped ? 'equipped' : ''}" data-id="${item.id}">
            <div class="garment-thumb-wrap ${item.segmented ? 'transparent-bg' : ''}">
              <img src="${item.image}" alt="${item.name}" class="garment-thumb" loading="lazy" />
              <span class="garment-tag">${catText}</span>
              ${isEquipped ? '<span class="garment-equipped-badge">Puesta</span>' : ''}
            </div>
            <div class="garment-info">
              <span class="garment-name">${item.name}</span>
              <span class="garment-swatch" style="background:${item.color}"></span>
            </div>
          </article>
        `;
      })
      .join('');

    grid.querySelectorAll('.garment-card').forEach((card) => {
      card.addEventListener('click', () => {
        const garment = this.wardrobe.find((g) => g.id === card.dataset.id);
        if (garment) this.equipGarment(garment);
      });
    });
  }

  updateAdvisorUI() {
    if (!this.avatar) return;
    const report = evaluateOutfit(this.avatar.state);

    document.getElementById('ai-score-number').textContent = report.score;
    document.getElementById('ai-headline').textContent = report.headline;
    document.getElementById('ai-summary').textContent = report.summary;
    document.getElementById('ai-tone-badge').textContent =
      report.toneLabel.charAt(0).toUpperCase() + report.toneLabel.slice(1);

    const paletteEl = document.getElementById('ai-palette');
    paletteEl.innerHTML = report.palette
      .map(
        (c) => `
          <button class="palette-chip" data-hex="${c.hex}" data-name="${c.name}" style="background:${c.hex}" title="Aplicar tono ${c.name}">
            <span>${c.name}</span>
          </button>
        `
      )
      .join('');

    paletteEl.querySelectorAll('.palette-chip').forEach((chip) => {
      chip.addEventListener('click', () => {
        const currentTop = this.avatar.state.equippedTop || this.wardrobe[0];
        this.avatar.updateState({
          equippedTop: {
            ...currentTop,
            id: `palette-${chip.dataset.name}`,
            name: `${currentTop.name.split(' · ')[0]} · ${chip.dataset.name}`,
            color: chip.dataset.hex,
            textureUrl: null
          }
        });
        const tint = document.getElementById('hd-tint-layer');
        if (tint) {
          tint.style.backgroundColor = chip.dataset.hex;
          tint.style.opacity = '0.28';
        }
        this.toast(`Tono ${chip.dataset.name} aplicado`);
        this.switchScreen('stage');
      });
    });

    const insightsEl = document.getElementById('ai-insights');
    insightsEl.innerHTML = report.insights
      .map(
        (i) => `
          <div class="insight-item">
            <span class="insight-dot ${i.status === 'amber' ? 'amber' : ''}"></span>
            <div class="insight-text">
              <strong>${i.title}</strong>
              <span>${i.text}</span>
            </div>
          </div>
        `
      )
      .join('');
  }

  bindProfile() {
    document.getElementById('btn-apply-look').addEventListener('click', () => {
      this.avatar?.updateState({
        equippedTop: this.wardrobe[0],
        equippedBottom: this.wardrobe[2]
      });
      this.renderWardrobe();
      this.toast('Look recomendado aplicado');
      this.switchScreen('stage');
    });

    document.getElementById('btn-sync-profile').addEventListener('click', () => {
      const h = Math.min(200, Math.max(150, parseInt(document.getElementById('prof-height').value, 10) || 174));
      const w = Math.min(120, Math.max(45, parseInt(document.getElementById('prof-weight').value, 10) || 66));

      document.getElementById('sl-height').value = h;
      document.getElementById('val-height').textContent = `${h} cm`;
      document.getElementById('sl-weight').value = w;
      document.getElementById('val-weight').textContent = `${w} kg`;

      this.avatar?.updateState({ height: h, weight: w });
      this.updateStageBadge();
      this.updateAdvisorUI();
      this.toast('Medidas sincronizadas con el avatar 3D');
      this.switchScreen('stage');
    });

    document.getElementById('input-avatar-photo').addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = async () => {
        const dataUrl = reader.result;
        document.getElementById('avatar-photo-row').style.display = 'flex';
        document.getElementById('avatar-photo-img').src = dataUrl;
        const analysis = await analyzeAvatarPhoto(dataUrl);
        document.getElementById('avatar-photo-note').textContent =
          analysis.note || `Análisis completado (${Math.round((analysis.confidence || 0.9) * 100)}%)`;
        this.toast('Foto de referencia cargada');
      };
      reader.readAsDataURL(file);
    });
  }

  bindApiModal() {
    const modal = document.getElementById('api-modal');
    const open = () => {
      const cfg = loadApiConfig();
      document.getElementById('api-tryon-url').value = cfg.tryOnEndpoint;
      document.getElementById('api-tryon-key').value = cfg.tryOnApiKey;
      document.getElementById('api-removebg-key').value = cfg.removeBgApiKey;
      document.getElementById('api-vision-url').value = cfg.visionEndpoint;
      modal.classList.add('open');
      modal.setAttribute('aria-hidden', 'false');
    };
    const close = () => {
      modal.classList.remove('open');
      modal.setAttribute('aria-hidden', 'true');
    };

    document.getElementById('btn-open-api').addEventListener('click', open);
    document.getElementById('btn-config-api-inline').addEventListener('click', open);
    document.getElementById('btn-close-api').addEventListener('click', close);
    modal.addEventListener('click', (e) => {
      if (e.target === modal) close();
    });

    document.getElementById('btn-save-api').addEventListener('click', () => {
      saveApiConfig({
        tryOnEndpoint: document.getElementById('api-tryon-url').value.trim(),
        tryOnApiKey: document.getElementById('api-tryon-key').value.trim(),
        removeBgApiKey: document.getElementById('api-removebg-key').value.trim(),
        visionEndpoint: document.getElementById('api-vision-url').value.trim(),
        visionApiKey: ''
      });
      this.updateApiStatusBadges();
      close();
      this.toast('Configuración API guardada');
    });
  }

  updateApiStatusBadges() {
    const st = getApiStatuses();
    const tryOnEl = document.getElementById('status-tryon');
    const rmEl = document.getElementById('status-removebg');
    const visEl = document.getElementById('status-vision');

    tryOnEl.textContent = st.tryOn ? 'Conectada' : 'Local 3D';
    tryOnEl.classList.toggle('ready', st.tryOn);

    rmEl.textContent = st.removeBg ? 'remove.bg' : 'Canvas Local';
    rmEl.classList.toggle('ready', st.removeBg);

    visEl.textContent = st.vision ? 'Conectada' : 'Listo';
    visEl.classList.toggle('ready', st.vision);
  }
}

window.addEventListener('DOMContentLoaded', () => {
  new ModixApp();
});
