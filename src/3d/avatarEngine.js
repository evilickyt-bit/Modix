import * as THREE from 'three';

/**
 * Modix 3D Avatar Engine (Atelier Edition)
 * Sculpted LatheGeometry human proportions, seamless articulated joints,
 * clean solid-fabric garment materials (never stretching white photo backgrounds),
 * and smooth couture studio lighting.
 */
export class AvatarEngine {
  constructor(container) {
    this.container = container;
    this.state = {
      height: 174,
      weight: 66,
      somatotype: 'mesomorfo',
      shoulders: 1.0,
      waist: 1.0,
      hips: 1.0,
      muscle: 0.45,
      posture: 0.0,
      jaw: 1.0,
      nose: 1.0,
      eyes: 1.0,
      expression: 'neutral',
      skinTone: '#d8aa86',
      hairStyle: 'bob',
      hairColor: '#231a15',
      animation: 'mirror',
      equippedTop: null,
      equippedBottom: null,
      equippedShoes: { color: '#141417' }
    };

    this.orbit = {
      theta: 0.22,
      targetTheta: 0.22,
      phi: 0.05,
      targetPhi: 0.05,
      radius: 3.9,
      targetRadius: 3.9,
      dragging: false,
      lastX: 0,
      lastY: 0,
      pinchDist: 0
    };

    this.clock = new THREE.Clock();
    this.animId = null;

    this.initScene();
    this.buildStudio();
    this.buildAvatar();
    this.applyState();
    this.bindEvents();
    this.animate();
  }

  initScene() {
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0x0f0f13, 0.08);

    const w = this.container.clientWidth || 380;
    const h = this.container.clientHeight || 680;

    this.camera = new THREE.PerspectiveCamera(32, w / h, 0.1, 40);
    this.camera.position.set(0, 1.32, this.orbit.radius);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance'
    });
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;

    this.container.appendChild(this.renderer.domElement);
  }

  buildStudio() {
    const hemi = new THREE.HemisphereLight(0xfff5e8, 0x1d1f29, 0.95);
    this.scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff0db, 2.3);
    keyLight.position.set(2.6, 4.4, 3.8);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.width = 1024;
    keyLight.shadow.mapSize.height = 1024;
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 14;
    keyLight.shadow.bias = -0.0004;
    this.scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xcfe0ff, 1.0);
    fillLight.position.set(-3.2, 2.4, 2.4);
    this.scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0xe5c486, 1.75);
    rimLight.position.set(-1.6, 3.1, -3.2);
    this.scene.add(rimLight);

    // Sculpted obsidian studio pedestal
    const pedestal = new THREE.Mesh(
      new THREE.CylinderGeometry(0.86, 0.94, 0.08, 64),
      new THREE.MeshStandardMaterial({ color: 0x16161b, roughness: 0.3, metalness: 0.5 })
    );
    pedestal.position.y = -0.04;
    pedestal.receiveShadow = true;
    this.scene.add(pedestal);

    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.865, 0.006, 16, 80),
      new THREE.MeshStandardMaterial({ color: 0xd4b475, roughness: 0.22, metalness: 0.88 })
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.002;
    this.scene.add(ring);

    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(18, 18),
      new THREE.ShadowMaterial({ opacity: 0.38 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.08;
    floor.receiveShadow = true;
    this.scene.add(floor);
  }

  /**
   * Helper to build a smooth organic LatheGeometry from [radius, y] pairs
   */
  makeLathe(profile, segments = 36, scaleX = 1, scaleZ = 1) {
    const pts = profile.map(([r, y]) => new THREE.Vector2(Math.max(0.002, r), y));
    const geo = new THREE.LatheGeometry(pts, segments);
    geo.scale(scaleX, 1, scaleZ);
    geo.computeVertexNormals();
    return geo;
  }

  buildAvatar() {
    this.root = new THREE.Group();
    this.scene.add(this.root);

    this.skinMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(this.state.skinTone),
      roughness: 0.52,
      metalness: 0.02,
      sheen: 0.22,
      sheenRoughness: 0.65,
      sheenColor: new THREE.Color(0xffe2d2)
    });

    this.hairMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(this.state.hairColor),
      roughness: 0.38,
      metalness: 0.16
    });

    this.topMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#1f2026'),
      roughness: 0.72,
      metalness: 0.05,
      sheen: 0.28,
      sheenRoughness: 0.7
    });

    this.shirtAccentMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#ede6d8'),
      roughness: 0.42,
      metalness: 0.04,
      sheen: 0.35,
      sheenRoughness: 0.5
    });

    this.bottomMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#b08c66'),
      roughness: 0.74,
      metalness: 0.04,
      sheen: 0.18,
      sheenRoughness: 0.75
    });

    this.shoeMat = new THREE.MeshStandardMaterial({
      color: 0x121215,
      roughness: 0.28,
      metalness: 0.25
    });

    // Pelvis / Hips root pivot
    this.pelvisGroup = new THREE.Group();
    this.pelvisGroup.position.y = 0.94;
    this.root.add(this.pelvisGroup);

    // Sculpted seamless pelvis/hips skin base
    this.hipsMesh = this.addMesh(
      this.makeLathe(
        [
          [0.01, -0.14],
          [0.105, -0.10],
          [0.148, -0.02],
          [0.156, 0.05],
          [0.132, 0.13],
          [0.118, 0.16]
        ],
        36,
        1.14,
        0.78
      ),
      this.skinMat,
      this.pelvisGroup
    );

    // Tailored trouser waist/hip shell (solid, zero gaps)
    this.bottomPelvis = this.addMesh(
      this.makeLathe(
        [
          [0.01, -0.145],
          [0.12, -0.105],
          [0.16, -0.02],
          [0.168, 0.06],
          [0.142, 0.15],
          [0.128, 0.185]
        ],
        40,
        1.15,
        0.8
      ),
      this.bottomMat,
      this.pelvisGroup
    );

    // Spine & Waist pivot
    this.spineGroup = new THREE.Group();
    this.spineGroup.position.y = 0.14;
    this.pelvisGroup.add(this.spineGroup);

    // Smooth sculpted waist -> chest -> shoulders torso
    this.torsoGroup = new THREE.Group();
    this.spineGroup.add(this.torsoGroup);

    this.torsoSkin = this.addMesh(
      this.makeLathe(
        [
          [0.115, 0.0],
          [0.11, 0.09],
          [0.126, 0.21],
          [0.152, 0.32],
          [0.165, 0.38],
          [0.135, 0.43],
          [0.068, 0.46]
        ],
        40,
        1.16,
        0.74
      ),
      this.skinMat,
      this.torsoGroup
    );

    // Tailored Top Garment Shell (follows torso contours organically)
    this.topShell = new THREE.Group();
    this.torsoGroup.add(this.topShell);

    this.topBody = this.addMesh(
      this.makeLathe(
        [
          [0.152, -0.11],
          [0.144, -0.01],
          [0.136, 0.09],
          [0.152, 0.21],
          [0.174, 0.33],
          [0.186, 0.39],
          [0.148, 0.445],
          [0.078, 0.468]
        ],
        44,
        1.18,
        0.79
      ),
      this.topMat,
      this.topShell
    );

    // Minimalist ivory silk V-neck shirt insert (visible under blazer)
    this.shirtV = this.addMesh(
      new THREE.CylinderGeometry(0.042, 0.018, 0.24, 16),
      this.shirtAccentMat,
      this.topShell,
      [0, 0.34, 0.115]
    );
    this.shirtV.rotation.x = 0.08;
    this.shirtV.scale.set(1.25, 1, 0.35);

    // Clean tailored collar lapels
    const leftLapel = this.addMesh(
      new THREE.BoxGeometry(0.036, 0.22, 0.018),
      this.topMat,
      this.topShell,
      [-0.046, 0.355, 0.118]
    );
    leftLapel.rotation.set(0.14, 0.26, -0.22);

    const rightLapel = this.addMesh(
      new THREE.BoxGeometry(0.036, 0.22, 0.018),
      this.topMat,
      this.topShell,
      [0.046, 0.355, 0.118]
    );
    rightLapel.rotation.set(0.14, -0.26, 0.22);

    this.blazerLapels = [this.shirtV, leftLapel, rightLapel];

    // Neck & Head
    this.neckGroup = new THREE.Group();
    this.neckGroup.position.y = 0.45;
    this.torsoGroup.add(this.neckGroup);

    this.neckMesh = this.addMesh(
      this.makeLathe(
        [
          [0.064, 0.0],
          [0.052, 0.05],
          [0.049, 0.1],
          [0.053, 0.13]
        ],
        28,
        0.96,
        0.94
      ),
      this.skinMat,
      this.neckGroup
    );

    this.headGroup = new THREE.Group();
    this.headGroup.position.y = 0.11;
    this.neckGroup.add(this.headGroup);

    // Sculpted atelier oval head (serene, elegant silhouette — no uncanny cartoonish eyes)
    this.headMesh = this.addMesh(
      this.makeLathe(
        [
          [0.008, 0.0],
          [0.044, 0.02],
          [0.068, 0.06],
          [0.082, 0.11],
          [0.088, 0.17],
          [0.082, 0.215],
          [0.058, 0.242],
          [0.01, 0.252]
        ],
        36,
        0.95,
        1.1
      ),
      this.skinMat,
      this.headGroup
    );

    // Subtle sculpted nose bridge
    this.noseMesh = this.addMesh(
      new THREE.CapsuleGeometry(0.01, 0.032, 6, 12),
      this.skinMat,
      this.headGroup,
      [0, 0.115, 0.092]
    );
    this.noseMesh.rotation.x = -0.18;

    // Subtle serene lip line (tasteful mannequin aesthetic)
    this.mouthMesh = this.addMesh(
      new THREE.TorusGeometry(0.02, 0.0038, 8, 20, Math.PI),
      new THREE.MeshStandardMaterial({ color: 0xa56960, roughness: 0.55 }),
      this.headGroup,
      [0, 0.064, 0.081]
    );
    this.mouthMesh.rotation.z = Math.PI;

    // Sculpted brow ridge / minimalist studio eye lines
    const browMat = new THREE.MeshStandardMaterial({ color: 0x3b2c25, roughness: 0.7 });
    this.leftEye = this.addMesh(new THREE.BoxGeometry(0.024, 0.0045, 0.006), browMat, this.headGroup, [-0.032, 0.148, 0.086]);
    this.leftEye.rotation.z = 0.08;
    this.rightEye = this.addMesh(new THREE.BoxGeometry(0.024, 0.0045, 0.006), browMat, this.headGroup, [0.032, 0.148, 0.086]);
    this.rightEye.rotation.z = -0.08;

    // Sculpted hair styles placed cleanly behind the face plane (z < 0)
    this.buildHairStyles();

    // Seamless Arms
    this.leftArm = this.buildArm(-1);
    this.rightArm = this.buildArm(1);

    // Seamless Legs
    this.leftLeg = this.buildLeg(-1);
    this.rightLeg = this.buildLeg(1);
  }

  buildHairStyles() {
    this.hairStyles = {};

    // Helper: sculpted crown cap strictly covering the top/back of the cranium
    const makeCrown = (group, extraBack = false, length = 0.14) => {
      const crown = this.addMesh(
        new THREE.SphereGeometry(0.092, 32, 24, 0, Math.PI * 2, 0, Math.PI * 0.48),
        this.hairMat,
        group,
        [0, 0.158, -0.014]
      );
      crown.scale.set(0.96, 1.06, 1.08);
      crown.rotation.x = -0.22;

      if (extraBack) {
        // Back drape placed strictly behind the ears/face (z <= -0.04)
        const drape = this.addMesh(
          new THREE.CapsuleGeometry(0.072, length, 10, 20),
          this.hairMat,
          group,
          [0, 0.12 - length * 0.45, -0.062]
        );
        drape.scale.set(1.16, 1, 0.56);
      }
    };

    const shortG = new THREE.Group();
    makeCrown(shortG, false);
    this.hairStyles.short = shortG;

    const bobG = new THREE.Group();
    makeCrown(bobG, true, 0.11);
    this.hairStyles.bob = bobG;

    const longG = new THREE.Group();
    makeCrown(longG, true, 0.28);
    this.hairStyles.long = longG;

    const bunG = new THREE.Group();
    makeCrown(bunG, false);
    this.addMesh(new THREE.SphereGeometry(0.048, 20, 20), this.hairMat, bunG, [0, 0.19, -0.105]);
    this.hairStyles.bun = bunG;

    Object.values(this.hairStyles).forEach((g) => this.headGroup.add(g));
  }

  buildArm(side) {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.2, 0.37, 0);
    this.torsoGroup.add(shoulder);

    // Smooth shoulder cap matching torso line
    const shoulderCap = this.addMesh(new THREE.SphereGeometry(0.056, 20, 20), this.topMat, shoulder, [0, 0, 0]);
    shoulderCap.scale.set(1.05, 0.96, 0.95);

    const upperSkin = this.addMesh(new THREE.CapsuleGeometry(0.039, 0.22, 10, 18), this.skinMat, shoulder, [0, -0.14, 0]);
    const upperSleeve = this.addMesh(new THREE.CapsuleGeometry(0.052, 0.22, 10, 20), this.topMat, shoulder, [0, -0.135, 0]);

    const elbow = new THREE.Group();
    elbow.position.set(0, -0.27, 0);
    shoulder.add(elbow);

    const foreSkin = this.addMesh(new THREE.CapsuleGeometry(0.032, 0.21, 10, 18), this.skinMat, elbow, [0, -0.13, 0]);
    const foreSleeve = this.addMesh(new THREE.CapsuleGeometry(0.044, 0.2, 10, 20), this.topMat, elbow, [0, -0.115, 0]);

    const hand = this.addMesh(new THREE.SphereGeometry(0.028, 14, 14), this.skinMat, elbow, [0, -0.27, 0]);
    hand.scale.set(0.82, 1.32, 0.52);

    return { shoulder, elbow, shoulderCap, upperSkin, upperSleeve, foreSkin, foreSleeve, side };
  }

  buildLeg(side) {
    const hip = new THREE.Group();
    hip.position.set(side * 0.095, -0.05, 0);
    this.pelvisGroup.add(hip);

    const thighSkin = this.addMesh(new THREE.CapsuleGeometry(0.064, 0.34, 10, 20), this.skinMat, hip, [0, -0.22, 0]);
    const thighPant = this.addMesh(
      this.makeLathe(
        [
          [0.072, -0.45],
          [0.078, -0.22],
          [0.092, -0.04],
          [0.088, 0.04]
        ],
        28,
        1.04,
        1.02
      ),
      this.bottomMat,
      hip
    );

    const knee = new THREE.Group();
    knee.position.set(0, -0.44, 0);
    hip.add(knee);

    const calfSkin = this.addMesh(new THREE.CapsuleGeometry(0.046, 0.34, 10, 20), this.skinMat, knee, [0, -0.22, 0]);
    const calfPant = this.addMesh(
      this.makeLathe(
        [
          [0.078, -0.44],
          [0.074, -0.2],
          [0.072, 0.02]
        ],
        28,
        1.02,
        1.02
      ),
      this.bottomMat,
      knee
    );

    // Sleek black leather loafer
    const shoe = new THREE.Group();
    shoe.position.set(0, -0.455, 0.036);
    knee.add(shoe);
    const vamp = this.addMesh(new THREE.SphereGeometry(0.042, 16, 16), this.shoeMat, shoe, [0, 0.012, 0.032]);
    vamp.scale.set(0.88, 0.62, 1.85);
    this.addMesh(new THREE.BoxGeometry(0.072, 0.024, 0.16), this.shoeMat, shoe, [0, -0.004, 0.02]);

    return { hip, knee, thighSkin, calfSkin, thighPant, calfPant, side };
  }

  addMesh(geometry, material, parent, pos = [0, 0, 0]) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(pos[0], pos[1], pos[2]);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }

  updateState(partial) {
    Object.assign(this.state, partial);
    this.applyState();
  }

  applyState() {
    const s = this.state;

    const heightScale = s.height / 174;
    this.root.scale.set(heightScale * 0.99, heightScale, heightScale * 0.99);

    const somaMap = {
      ectomorfo: { width: 0.9, depth: 0.88 },
      mesomorfo: { width: 1.0, depth: 1.0 },
      endomorfo: { width: 1.16, depth: 1.14 }
    };
    const soma = somaMap[s.somatotype] || somaMap.mesomorfo;
    const weightFactor = 0.86 + ((s.weight - 45) / 75) * 0.36;

    const torsoW = weightFactor * soma.width * s.shoulders * (1 + s.muscle * 0.1);
    const torsoD = weightFactor * soma.depth * (1 + s.muscle * 0.1);
    const hipW = weightFactor * soma.width * s.hips;
    const waistW = weightFactor * soma.width * s.waist;

    this.hipsMesh.scale.set(hipW, 1, weightFactor * soma.depth * s.hips);
    this.bottomPelvis.scale.set(hipW, 1, weightFactor * soma.depth * s.hips);
    this.baseTorsoDepth = torsoD;
    this.torsoGroup.scale.set((torsoW + waistW) * 0.5, 1, torsoD);

    const armThickness = 0.88 + s.muscle * 0.28 + (weightFactor - 1) * 0.4;
    const hasTop = Boolean(s.equippedTop);
    const showBlazer = hasTop && (s.equippedTop.id === 'blazer-noir' || s.equippedTop.longSleeve);

    this.topShell.visible = hasTop;
    this.blazerLapels.forEach((m) => (m.visible = showBlazer));

    if (hasTop) {
      this.topMat.color.set(s.equippedTop.color || '#1f2026');
      this.topMat.roughness = s.equippedTop.roughness ?? 0.72;
    }

    [this.leftArm, this.rightArm].forEach((arm) => {
      arm.shoulder.position.x = arm.side * (0.195 + (s.shoulders - 1) * 0.04);
      arm.shoulderCap.visible = hasTop;
      arm.upperSleeve.visible = hasTop;
      arm.foreSleeve.visible = hasTop && s.equippedTop?.longSleeve === true;
      arm.upperSleeve.scale.set(armThickness, 1, armThickness);
      arm.foreSleeve.scale.set(armThickness, 1, armThickness);
      arm.upperSkin.scale.set(armThickness * 0.96, 1, armThickness * 0.96);
      arm.foreSkin.scale.set(armThickness * 0.96, 1, armThickness * 0.96);
    });

    const hasBottom = Boolean(s.equippedBottom);
    this.bottomPelvis.visible = hasBottom;
    if (hasBottom) {
      this.bottomMat.color.set(s.equippedBottom.color || '#b08c66');
      this.bottomMat.roughness = s.equippedBottom.roughness ?? 0.74;
    }

    const legScale = 0.88 + (weightFactor - 1) * 0.5 + (s.hips - 1) * 0.3;
    [this.leftLeg, this.rightLeg].forEach((leg) => {
      leg.thighPant.visible = hasBottom;
      leg.calfPant.visible = hasBottom;
      const wideFactor = s.equippedBottom?.wide ? 1.15 : 1.0;
      leg.thighPant.scale.set(legScale * wideFactor, 1, legScale * wideFactor);
      leg.calfPant.scale.set(legScale * wideFactor, 1, legScale * wideFactor);
    });

    this.spineGroup.rotation.x = s.posture * 0.2;
    this.headMesh.scale.set(0.95 + (s.jaw - 1) * 0.22, 1, 1.1);
    this.noseMesh.scale.set(s.nose, s.nose, s.nose);
    this.leftEye.scale.set(s.eyes, 1, 1);
    this.rightEye.scale.set(s.eyes, 1, 1);

    if (s.expression === 'smile') {
      this.mouthMesh.rotation.z = Math.PI;
      this.mouthMesh.scale.set(1.25, 1.0, 1);
      this.mouthMesh.position.y = 0.068;
    } else if (s.expression === 'serious') {
      this.mouthMesh.rotation.z = 0;
      this.mouthMesh.scale.set(0.95, 0.38, 1);
      this.mouthMesh.position.y = 0.056;
    } else {
      this.mouthMesh.rotation.z = Math.PI;
      this.mouthMesh.scale.set(1.0, 0.42, 1);
      this.mouthMesh.position.y = 0.064;
    }

    this.skinMat.color.set(s.skinTone);
    this.hairMat.color.set(s.hairColor);

    Object.entries(this.hairStyles).forEach(([key, grp]) => {
      grp.visible = key === s.hairStyle;
    });
  }

  setAnimation(mode) {
    this.state.animation = mode;
    if (mode === 'profile') {
      this.orbit.targetTheta = 0.98;
    } else if (mode === 'idle' || mode === 'mirror') {
      this.orbit.targetTheta = 0.2;
    }
  }

  resetCamera() {
    this.orbit.targetTheta = 0.22;
    this.orbit.targetPhi = 0.05;
    this.orbit.targetRadius = 3.9;
  }

  bindEvents() {
    const dom = this.renderer.domElement;

    this._onPointerDown = (e) => {
      this.orbit.dragging = true;
      this.orbit.lastX = e.clientX;
      this.orbit.lastY = e.clientY;
    };

    this._onPointerMove = (e) => {
      if (!this.orbit.dragging) return;
      const dx = e.clientX - this.orbit.lastX;
      const dy = e.clientY - this.orbit.lastY;
      this.orbit.lastX = e.clientX;
      this.orbit.lastY = e.clientY;
      this.orbit.targetTheta -= dx * 0.0085;
      this.orbit.targetPhi = THREE.MathUtils.clamp(this.orbit.targetPhi + dy * 0.005, -0.2, 0.55);
    };

    this._onPointerUp = () => {
      this.orbit.dragging = false;
    };

    this._onWheel = (e) => {
      e.preventDefault();
      this.orbit.targetRadius = THREE.MathUtils.clamp(this.orbit.targetRadius + e.deltaY * 0.0025, 1.8, 5.8);
    };

    this._onTouchMove = (e) => {
      if (e.touches.length === 2) {
        const dx = e.touches[0].clientX - e.touches[1].clientX;
        const dy = e.touches[0].clientY - e.touches[1].clientY;
        const dist = Math.hypot(dx, dy);
        if (this.orbit.pinchDist > 0) {
          this.orbit.targetRadius = THREE.MathUtils.clamp(
            this.orbit.targetRadius - (dist - this.orbit.pinchDist) * 0.008,
            1.8,
            5.8
          );
        }
        this.orbit.pinchDist = dist;
      }
    };

    this._onTouchEnd = () => {
      this.orbit.pinchDist = 0;
    };

    this._onResize = () => {
      const w = this.container.clientWidth;
      const h = this.container.clientHeight;
      if (!w || !h) return;
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h);
    };

    dom.addEventListener('pointerdown', this._onPointerDown);
    window.addEventListener('pointermove', this._onPointerMove);
    window.addEventListener('pointerup', this._onPointerUp);
    dom.addEventListener('wheel', this._onWheel, { passive: false });
    dom.addEventListener('touchmove', this._onTouchMove, { passive: true });
    dom.addEventListener('touchend', this._onTouchEnd);
    window.addEventListener('resize', this._onResize);
  }

  animate() {
    this.animId = requestAnimationFrame(() => this.animate());
    const t = this.clock.getElapsedTime();
    const mode = this.state.animation;

    let pelvisY = 0.94;
    let pelvisRotY = 0;
    let pelvisRotZ = 0;
    let spineRotY = 0;
    let headRotY = 0;
    let lArmX = 0, rArmX = 0, lArmZ = 0.06, rArmZ = -0.06;
    let lLegX = 0, rLegX = 0, lKneeX = 0, rKneeX = 0;

    const breath = Math.sin(t * 2.0) * 0.015;
    this.torsoGroup.scale.z = (this.baseTorsoDepth || 1) * (1 + breath);

    if (mode === 'mirror') {
      pelvisRotY = Math.sin(t * 0.75) * 0.18;
      spineRotY = Math.sin(t * 0.75 - 0.5) * 0.28;
      headRotY = -spineRotY * 0.5;
      lArmZ = 0.08 + Math.sin(t * 1.0) * 0.02;
      rArmZ = -0.1;
      rArmX = -0.08 + Math.sin(t * 0.75) * 0.06;
    } else if (mode === 'catwalk') {
      const cycle = t * 4.2;
      pelvisY = 0.94 + Math.abs(Math.sin(cycle)) * 0.022;
      pelvisRotZ = Math.sin(cycle) * 0.055;
      pelvisRotY = Math.sin(cycle) * 0.1;
      spineRotY = -pelvisRotY * 0.85;
      headRotY = Math.sin(cycle * 0.5) * 0.05;

      lLegX = Math.sin(cycle) * 0.38;
      rLegX = -Math.sin(cycle) * 0.38;
      lKneeX = Math.max(0, -Math.cos(cycle) * 0.32);
      rKneeX = Math.max(0, Math.cos(cycle) * 0.32);

      lArmX = -lLegX * 0.48;
      rArmX = -rLegX * 0.48;
    } else if (mode === 'profile') {
      pelvisRotY = 0.22;
      spineRotY = -0.12;
      headRotY = -0.22;
      lArmZ = 0.09;
      rArmZ = -0.13;
      rArmX = -0.16;
      lLegX = -0.06;
      rLegX = 0.05;
    } else if (mode === 'spin360') {
      this.orbit.targetTheta += 0.008;
    }

    this.pelvisGroup.position.y = pelvisY;
    this.pelvisGroup.rotation.y = pelvisRotY;
    this.pelvisGroup.rotation.z = pelvisRotZ;
    this.spineGroup.rotation.y = spineRotY;
    this.headGroup.rotation.y = headRotY;

    this.leftArm.shoulder.rotation.x = lArmX;
    this.leftArm.shoulder.rotation.z = lArmZ;
    this.rightArm.shoulder.rotation.x = rArmX;
    this.rightArm.shoulder.rotation.z = rArmZ;

    this.leftLeg.hip.rotation.x = lLegX;
    this.rightLeg.hip.rotation.x = rLegX;
    this.leftLeg.knee.rotation.x = lKneeX;
    this.rightLeg.knee.rotation.x = rKneeX;

    this.orbit.theta = THREE.MathUtils.lerp(this.orbit.theta, this.orbit.targetTheta, 0.08);
    this.orbit.phi = THREE.MathUtils.lerp(this.orbit.phi, this.orbit.targetPhi, 0.08);
    this.orbit.radius = THREE.MathUtils.lerp(this.orbit.radius, this.orbit.targetRadius, 0.08);

    const lookY = 1.0 * (this.state.height / 174);
    const camX = Math.sin(this.orbit.theta) * Math.cos(this.orbit.phi) * this.orbit.radius;
    const camY = lookY + Math.sin(this.orbit.phi) * this.orbit.radius + 0.14;
    const camZ = Math.cos(this.orbit.theta) * Math.cos(this.orbit.phi) * this.orbit.radius;

    this.camera.position.set(camX, camY, camZ);
    this.camera.lookAt(0, lookY, 0);

    this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    cancelAnimationFrame(this.animId);
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
