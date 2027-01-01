import { AvatarEngine } from './3d/avatarEngine.js';
import {
  analyzeAvatarPhoto,
  getApiStatuses,
  loadApiConfig,
  removeGarmentBackground,
  saveApiConfig
} from './services/apiAdapters.js';
import { evaluateOutfit } from './services/fashionAdvisor.js';

const INITIAL_WARDROBE = [
  {
    id: 'blazer-noir',
    name: 'Blazer Lana Negro',
    category: 'top',
    color: '#202024',
    image: './assets/garments/blazer.jpg',
    textureUrl: './assets/garments/blazer.jpg',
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
    this.toastTimer = null;

    this.init3D();
    this.bindNavigation();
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
      this.updateStageBadge();
    } catch (err) {
      console.error('WebGL initialization error:', err);
      if (fallback) fallback.style.display = 'flex';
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
      this.toast('Cámara centrada');
    });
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
    document.querySelectorAll('.rail-btn[data-anim]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const mode = btn.dataset.anim;
        document.querySelectorAll('.rail-btn[data-anim]').forEach((b) => b.classList.toggle('active', b === btn));
        this.avatar?.setAnimation(mode);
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
        this.updateAdvisorUI();
      });
    });
  }

  updateStageBadge() {
    const el = document.getElementById('stage-status-text');
    if (!el || !this.avatar) return;
    const animLabel = ANIM_LABELS[this.avatar.state.animation] || 'Estudio';
    el.textContent = `${animLabel} · ${this.avatar.state.height} cm`;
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
        this.toast(`Tono ${chip.dataset.name} aplicado en 3D`);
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
