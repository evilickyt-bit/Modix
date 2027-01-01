import * as THREE from 'three';

/**
 * Modix 3D Avatar Engine
 * Studio-lit articulated 3D human figure with real-time anatomical morphing,
 * facial refinement, adaptive garment fitting, and natural motion clips.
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
      equippedShoes: { color: '#18181b' }
    };

    // Camera orbit controls (touch & pointer friendly)
    this.orbit = {
      theta: 0.18,
      targetTheta: 0.18,
      phi: 0.06,
      targetPhi: 0.06,
      radius: 4.15,
      targetRadius: 4.15,
      dragging: false,
      lastX: 0,
      lastY: 0,
      pinchDist: 0
    };

    this.clock = new THREE.Clock();
    this.animId = null;
    this.textureLoader = new THREE.TextureLoader();

    this.initScene();
    this.buildStudio();
    this.buildAvatar();
    this.applyState();
    this.bindEvents();
    this.animate();
  }

  initScene() {
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0x101014, 0.09);

    const w = this.container.clientWidth || 380;
    const h = this.container.clientHeight || 680;

    this.camera = new THREE.PerspectiveCamera(34, w / h, 0.1, 40);
    this.camera.position.set(0, 1.35, this.orbit.radius);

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
    this.renderer.toneMappingExposure = 1.12;

    this.container.appendChild(this.renderer.domElement);
  }

  buildStudio() {
    // Key, Fill, Rim lighting — haute-couture studio setup
    const hemi = new THREE.HemisphereLight(0xfff6ea, 0x1b1c24, 0.9);
    this.scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff1dc, 2.2);
    keyLight.position.set(2.8, 4.6, 3.6);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.width = 1024;
    keyLight.shadow.mapSize.height = 1024;
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 14;
    keyLight.shadow.camera.left = -2.5;
    keyLight.shadow.camera.right = 2.5;
    keyLight.shadow.camera.top = 3.5;
    keyLight.shadow.camera.bottom = -1;
    keyLight.shadow.bias = -0.0005;
    this.scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xd9e3f5, 0.95);
    fillLight.position.set(-3.2, 2.4, 2.2);
    this.scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0xe5c486, 1.55);
    rimLight.position.set(-1.5, 3.2, -3.4);
    this.scene.add(rimLight);

    // Subtle luxury pedestal disc
    const pedestalGeo = new THREE.CylinderGeometry(0.92, 0.98, 0.09, 64);
    const pedestalMat = new THREE.MeshStandardMaterial({
      color: 0x18181d,
      roughness: 0.34,
      metalness: 0.45
    });
    const pedestal = new THREE.Mesh(pedestalGeo, pedestalMat);
    pedestal.position.y = -0.045;
    pedestal.receiveShadow = true;
    this.scene.add(pedestal);

    // Gold hairline ring around pedestal
    const ringGeo = new THREE.TorusGeometry(0.925, 0.007, 16, 80);
    const ringMat = new THREE.MeshStandardMaterial({
      color: 0xd4b475,
      roughness: 0.25,
      metalness: 0.85
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.002;
    this.scene.add(ring);

    // Studio floor shadow receiver
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(18, 18),
      new THREE.ShadowMaterial({ opacity: 0.35 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.09;
    floor.receiveShadow = true;
    this.scene.add(floor);
  }

  buildAvatar() {
    this.root = new THREE.Group();
    this.scene.add(this.root);

    this.skinMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(this.state.skinTone),
      roughness: 0.56,
      metalness: 0.02,
      sheen: 0.28,
      sheenRoughness: 0.65,
      sheenColor: new THREE.Color(0xffdfd0)
    });

    this.hairMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(this.state.hairColor),
      roughness: 0.42,
      metalness: 0.14
    });

    this.eyeMat = new THREE.MeshStandardMaterial({ color: 0x1a1512, roughness: 0.15, metalness: 0.1 });
    this.scleraMat = new THREE.MeshStandardMaterial({ color: 0xf4f2ee, roughness: 0.2 });
    this.lipMat = new THREE.MeshStandardMaterial({ color: 0xa8645d, roughness: 0.45 });

    this.topMat = new THREE.MeshStandardMaterial({
      color: 0x26262d,
      roughness: 0.68,
      metalness: 0.06
    });
    this.bottomMat = new THREE.MeshStandardMaterial({
      color: 0x1c1c21,
      roughness: 0.72,
      metalness: 0.04
    });
    this.shoeMat = new THREE.MeshStandardMaterial({
      color: 0x151518,
      roughness: 0.35,
      metalness: 0.2
    });

    // Pelvis / Hips root pivot
    this.pelvisGroup = new THREE.Group();
    this.pelvisGroup.position.y = 0.96;
    this.root.add(this.pelvisGroup);

    this.hipsMesh = this.addMesh(
      new THREE.CapsuleGeometry(0.15, 0.1, 12, 24),
      this.skinMat,
      this.pelvisGroup,
      [0, 0, 0]
    );
    this.hipsMesh.scale.set(1.12, 0.85, 0.82);

    // Waist & Torso Pivot
    this.spineGroup = new THREE.Group();
    this.spineGroup.position.y = 0.11;
    this.pelvisGroup.add(this.spineGroup);

    this.waistMesh = this.addMesh(
      new THREE.CylinderGeometry(0.125, 0.132, 0.26, 24),
      this.skinMat,
      this.spineGroup,
      [0, 0.11, 0]
    );
    this.waistMesh.scale.set(1.04, 1, 0.78);

    this.chestGroup = new THREE.Group();
    this.chestGroup.position.y = 0.24;
    this.spineGroup.add(this.chestGroup);

    this.chestMesh = this.addMesh(
      new THREE.CylinderGeometry(0.155, 0.122, 0.31, 28),
      this.skinMat,
      this.chestGroup,
      [0, 0.15, 0]
    );
    this.chestMesh.scale.set(1.14, 1, 0.76);

    // Adaptive Garment Top Shell (layered slightly outside torso to avoid clipping)
    this.topShell = new THREE.Group();
    this.topShell.visible = false;
    this.chestGroup.add(this.topShell);

    this.topTorso = this.addMesh(
      new THREE.CylinderGeometry(0.168, 0.145, 0.56, 32),
      this.topMat,
      this.topShell,
      [0, 0.04, 0]
    );
    this.topTorso.scale.set(1.16, 1, 0.83);

    this.topCollar = this.addMesh(
      new THREE.TorusGeometry(0.088, 0.02, 12, 24),
      this.topMat,
      this.topShell,
      [0, 0.315, 0]
    );
    this.topCollar.rotation.x = Math.PI / 2;

    // Neck & Head
    this.neckGroup = new THREE.Group();
    this.neckGroup.position.y = 0.31;
    this.chestGroup.add(this.neckGroup);

    this.neckMesh = this.addMesh(
      new THREE.CylinderGeometry(0.056, 0.064, 0.12, 20),
      this.skinMat,
      this.neckGroup,
      [0, 0.05, 0]
    );

    this.headGroup = new THREE.Group();
    this.headGroup.position.y = 0.17;
    this.neckGroup.add(this.headGroup);

    this.headMesh = this.addMesh(
      new THREE.SphereGeometry(0.115, 32, 32),
      this.skinMat,
      this.headGroup,
      [0, 0.04, 0]
    );
    this.headMesh.scale.set(0.88, 1.12, 0.96);

    this.jawMesh = this.addMesh(
      new THREE.CylinderGeometry(0.072, 0.044, 0.075, 20),
      this.skinMat,
      this.headGroup,
      [0, -0.045, 0.022]
    );
    this.jawMesh.scale.set(1.05, 1, 0.88);

    // Eyes
    this.leftEye = new THREE.Group();
    this.leftEye.position.set(-0.036, 0.055, 0.095);
    this.headGroup.add(this.leftEye);
    this.addMesh(new THREE.SphereGeometry(0.014, 14, 14), this.scleraMat, this.leftEye, [0, 0, 0]);
    this.addMesh(new THREE.SphereGeometry(0.008, 12, 12), this.eyeMat, this.leftEye, [0, 0, 0.009]);

    this.rightEye = new THREE.Group();
    this.rightEye.position.set(0.036, 0.055, 0.095);
    this.headGroup.add(this.rightEye);
    this.addMesh(new THREE.SphereGeometry(0.014, 14, 14), this.scleraMat, this.rightEye, [0, 0, 0]);
    this.addMesh(new THREE.SphereGeometry(0.008, 12, 12), this.eyeMat, this.rightEye, [0, 0, 0.009]);

    // Nose
    this.noseMesh = this.addMesh(
      new THREE.ConeGeometry(0.014, 0.042, 12),
      this.skinMat,
      this.headGroup,
      [0, 0.02, 0.11]
    );
    this.noseMesh.rotation.x = Math.PI * 0.12;

    // Mouth / Expression Lips
    this.mouthMesh = this.addMesh(
      new THREE.TorusGeometry(0.024, 0.0055, 10, 20, Math.PI),
      this.lipMat,
      this.headGroup,
      [0, -0.022, 0.094]
    );
    this.mouthMesh.rotation.z = Math.PI;

    // Hair Group (multiple styles)
    this.buildHairStyles();

    // Arms (Left & Right)
    this.leftArm = this.buildArm(-1);
    this.rightArm = this.buildArm(1);

    // Legs (Left & Right)
    this.leftLeg = this.buildLeg(-1);
    this.rightLeg = this.buildLeg(1);

    // Adaptive Bottom Garment (waistband / pelvis cover)
    this.bottomPelvis = this.addMesh(
      new THREE.CylinderGeometry(0.145, 0.168, 0.22, 28),
      this.bottomMat,
      this.pelvisGroup,
      [0, 0.03, 0]
    );
    this.bottomPelvis.scale.set(1.14, 1, 0.87);
  }

  buildHairStyles() {
    this.hairStyles = {};

    // Short editorial crop (sits high on crown & back)
    const shortG = new THREE.Group();
    const cap = this.addMesh(new THREE.SphereGeometry(0.118, 24, 24, 0, Math.PI * 2, 0, Math.PI * 0.5), this.hairMat, shortG, [0, 0.072, -0.014]);
    cap.scale.set(0.9, 1.06, 0.98);
    this.hairStyles.short = shortG;

    // Sleek Bob (back and sides clear of face/eyes)
    const bobG = new THREE.Group();
    const bobCap = this.addMesh(new THREE.SphereGeometry(0.121, 24, 24, 0, Math.PI * 2, 0, Math.PI * 0.52), this.hairMat, bobG, [0, 0.072, -0.014]);
    bobCap.scale.set(0.92, 1.08, 1.0);
    const bobBack = this.addMesh(new THREE.CylinderGeometry(0.114, 0.124, 0.19, 20, 1, false, Math.PI * 0.55, Math.PI * 0.9), this.hairMat, bobG, [0, -0.01, -0.018]);
    bobBack.rotation.y = Math.PI;
    this.hairStyles.bob = bobG;

    // Long Waves
    const longG = new THREE.Group();
    const longCap = this.addMesh(new THREE.SphereGeometry(0.121, 24, 24, 0, Math.PI * 2, 0, Math.PI * 0.52), this.hairMat, longG, [0, 0.072, -0.014]);
    longCap.scale.set(0.92, 1.08, 1.0);
    this.addMesh(new THREE.BoxGeometry(0.2, 0.34, 0.075), this.hairMat, longG, [0, -0.1, -0.082]);
    this.hairStyles.long = longG;

    // Sculpted Bun
    const bunG = new THREE.Group();
    const bunCap = this.addMesh(new THREE.SphereGeometry(0.118, 24, 24, 0, Math.PI * 2, 0, Math.PI * 0.5), this.hairMat, bunG, [0, 0.072, -0.014]);
    bunCap.scale.set(0.89, 1.06, 0.98);
    this.addMesh(new THREE.SphereGeometry(0.055, 18, 18), this.hairMat, bunG, [0, 0.12, -0.11]);
    this.hairStyles.bun = bunG;

    Object.values(this.hairStyles).forEach((g) => this.headGroup.add(g));
  }

  buildArm(side) {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.21, 0.26, 0);
    this.chestGroup.add(shoulder);

    // Shoulder joint sphere + sleeve cap
    this.addMesh(new THREE.SphereGeometry(0.058, 16, 16), this.skinMat, shoulder, [0, 0, 0]);
    const shoulderSleeve = this.addMesh(new THREE.SphereGeometry(0.068, 18, 18), this.topMat, shoulder, [0, 0.005, 0]);
    shoulderSleeve.visible = false;

    // Upper arm
    const upper = this.addMesh(new THREE.CapsuleGeometry(0.044, 0.22, 10, 16), this.skinMat, shoulder, [0, -0.15, 0]);

    // Adaptive sleeve
    const sleeve = this.addMesh(new THREE.CylinderGeometry(0.062, 0.052, 0.31, 18), this.topMat, shoulder, [0, -0.145, 0]);
    sleeve.visible = false;

    const elbow = new THREE.Group();
    elbow.position.set(0, -0.29, 0);
    shoulder.add(elbow);

    const elbowSleeve = this.addMesh(new THREE.SphereGeometry(0.052, 14, 14), this.topMat, elbow, [0, 0, 0]);
    elbowSleeve.visible = false;

    const fore = this.addMesh(new THREE.CapsuleGeometry(0.036, 0.22, 10, 16), this.skinMat, elbow, [0, -0.14, 0]);
    const foreSleeve = this.addMesh(new THREE.CylinderGeometry(0.05, 0.043, 0.24, 16), this.topMat, elbow, [0, -0.11, 0]);
    foreSleeve.visible = false;

    const hand = this.addMesh(new THREE.SphereGeometry(0.033, 12, 12), this.skinMat, elbow, [0, -0.29, 0]);
    hand.scale.set(0.85, 1.25, 0.55);

    return { shoulder, elbow, upper, fore, sleeve, foreSleeve, shoulderSleeve, elbowSleeve, side };
  }

  buildLeg(side) {
    const hip = new THREE.Group();
    hip.position.set(side * 0.1, -0.05, 0);
    this.pelvisGroup.add(hip);

    const thigh = this.addMesh(new THREE.CapsuleGeometry(0.068, 0.34, 10, 18), this.skinMat, hip, [0, -0.22, 0]);
    const thighPant = this.addMesh(new THREE.CylinderGeometry(0.082, 0.074, 0.43, 20), this.bottomMat, hip, [0, -0.22, 0]);

    const knee = new THREE.Group();
    knee.position.set(0, -0.44, 0);
    hip.add(knee);

    const calf = this.addMesh(new THREE.CapsuleGeometry(0.05, 0.34, 10, 18), this.skinMat, knee, [0, -0.22, 0]);
    const calfPant = this.addMesh(new THREE.CylinderGeometry(0.072, 0.076, 0.44, 20), this.bottomMat, knee, [0, -0.22, 0]);

    // Luxury shoe / boot
    const shoe = new THREE.Group();
    shoe.position.set(0, -0.45, 0.04);
    knee.add(shoe);
    const sole = this.addMesh(new THREE.BoxGeometry(0.085, 0.042, 0.21), this.shoeMat, shoe, [0, 0, 0.02]);
    const vamp = this.addMesh(new THREE.SphereGeometry(0.045, 14, 14), this.shoeMat, shoe, [0, 0.015, 0.04]);
    vamp.scale.set(0.92, 0.68, 1.5);

    return { hip, knee, thigh, calf, thighPant, calfPant, sole, side };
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

    // Height normalization (174 cm = 1.0)
    const heightScale = s.height / 174;
    this.root.scale.set(heightScale * 0.99, heightScale, heightScale * 0.99);

    // Weight & Somatotype multiplier
    const somaMap = {
      ectomorfo: { width: 0.88, depth: 0.86 },
      mesomorfo: { width: 1.02, depth: 1.0 },
      endomorfo: { width: 1.18, depth: 1.16 }
    };
    const soma = somaMap[s.somatotype] || somaMap.mesomorfo;
    const weightFactor = 0.84 + ((s.weight - 45) / 75) * 0.42; // 0.84 .. 1.26

    const torsoW = weightFactor * soma.width;
    const torsoD = weightFactor * soma.depth;

    // Torso anatomical scaling
    this.hipsMesh.scale.set(1.1 * torsoW * s.hips, 0.85, 0.82 * torsoD * s.hips);
    this.waistMesh.scale.set(1.02 * torsoW * s.waist, 1, 0.78 * torsoD * s.waist);
    this.chestMesh.scale.set(1.12 * torsoW * s.shoulders * (1 + s.muscle * 0.14), 1, 0.76 * torsoD * (1 + s.muscle * 0.16));

    // Shoulder joint placement adjusts to chest width
    const shoulderX = 0.195 + 0.025 * s.shoulders * torsoW;
    this.leftArm.shoulder.position.x = -shoulderX;
    this.rightArm.shoulder.position.x = shoulderX;

    // Arm muscle thickness
    const armScale = 0.86 + s.muscle * 0.34 + (weightFactor - 1) * 0.45;
    this.leftArm.upper.scale.set(armScale, 1, armScale);
    this.rightArm.upper.scale.set(armScale, 1, armScale);
    this.leftArm.fore.scale.set(armScale * 0.94, 1, armScale * 0.94);
    this.rightArm.fore.scale.set(armScale * 0.94, 1, armScale * 0.94);

    // Legs thickness
    const legScale = 0.86 + s.muscle * 0.25 + (weightFactor - 1) * 0.55;
    this.leftLeg.thigh.scale.set(legScale * s.hips, 1, legScale * s.hips);
    this.rightLeg.thigh.scale.set(legScale * s.hips, 1, legScale * s.hips);

    // Adaptive TOP garment scales cleanly outside body mesh (no clipping / floating)
    const hasTop = Boolean(s.equippedTop);
    this.topShell.visible = hasTop;
    [this.leftArm, this.rightArm].forEach((arm) => {
      const showSleeves = hasTop && (s.equippedTop?.sleeves !== false);
      const showFore = hasTop && (s.equippedTop?.longSleeve === true);
      arm.sleeve.visible = showSleeves;
      arm.shoulderSleeve.visible = showSleeves;
      arm.elbowSleeve.visible = showFore;
      arm.foreSleeve.visible = showFore;
      arm.sleeve.scale.set(armScale * 1.12, 1, armScale * 1.12);
      arm.shoulderSleeve.scale.set(armScale * 1.12, armScale * 1.05, armScale * 1.12);
      arm.elbowSleeve.scale.set(armScale * 1.08, armScale * 1.08, armScale * 1.08);
      arm.foreSleeve.scale.set(armScale * 1.08, 1, armScale * 1.08);
    });
    if (hasTop) {
      const clearance = 1.08;
      this.topTorso.scale.set(
        1.14 * torsoW * Math.max(s.shoulders, s.waist) * (1 + s.muscle * 0.14) * clearance,
        1,
        0.82 * torsoD * (1 + s.muscle * 0.15) * clearance
      );
      this.topCollar.scale.set(1 + (torsoW - 1) * 0.25, 1, 1);
      this.applyGarmentMaterial(this.topMat, s.equippedTop);
    }

    // Adaptive BOTTOM garment scales cleanly around waist & hips
    const hasBottom = Boolean(s.equippedBottom);
    this.bottomPelvis.visible = hasBottom;
    this.bottomPelvis.scale.set(1.13 * torsoW * s.hips * 1.07, 1, 0.86 * torsoD * s.hips * 1.07);
    [this.leftLeg, this.rightLeg].forEach((leg) => {
      leg.thighPant.visible = hasBottom;
      leg.calfPant.visible = hasBottom && s.equippedBottom?.length !== 'short';
      leg.thighPant.scale.set(legScale * s.hips * 1.08, 1, legScale * s.hips * 1.08);
      leg.calfPant.scale.set(legScale * (s.equippedBottom?.wide ? 1.24 : 1.05), 1, legScale * (s.equippedBottom?.wide ? 1.24 : 1.05));
    });
    if (hasBottom) {
      this.applyGarmentMaterial(this.bottomMat, s.equippedBottom);
    }

    // Posture tilt
    this.spineGroup.rotation.x = s.posture * 0.24;

    // Face controls
    this.jawMesh.scale.set(0.92 + (s.jaw - 1) * 0.45, 1, 0.88);
    this.noseMesh.scale.set(s.nose, s.nose, s.nose);
    this.leftEye.scale.set(s.eyes, s.eyes, s.eyes);
    this.rightEye.scale.set(s.eyes, s.eyes, s.eyes);

    // Facial Expression
    if (s.expression === 'smile') {
      this.mouthMesh.rotation.z = Math.PI;
      this.mouthMesh.scale.set(1.22, 1.0, 1);
      this.mouthMesh.position.y = -0.02;
    } else if (s.expression === 'serious') {
      this.mouthMesh.rotation.z = 0;
      this.mouthMesh.scale.set(0.92, 0.45, 1);
      this.mouthMesh.position.y = -0.032;
    } else {
      this.mouthMesh.rotation.z = Math.PI;
      this.mouthMesh.scale.set(0.98, 0.45, 1);
      this.mouthMesh.position.y = -0.025;
    }

    // Skin & Hair colors
    this.skinMat.color.set(s.skinTone);
    this.hairMat.color.set(s.hairColor);

    Object.entries(this.hairStyles).forEach(([key, grp]) => {
      grp.visible = key === s.hairStyle;
    });
  }

  applyGarmentMaterial(material, garment) {
    if (!garment) return;
    if (garment.textureUrl) {
      if (material.userData.currentUrl !== garment.textureUrl) {
        material.userData.currentUrl = garment.textureUrl;
        this.textureLoader.load(
          garment.textureUrl,
          (tex) => {
            tex.colorSpace = THREE.SRGBColorSpace;
            tex.wrapS = THREE.RepeatWrapping;
            tex.wrapT = THREE.ClampToEdgeWrapping;
            material.map = tex;
            material.color.set(0xffffff);
            material.needsUpdate = true;
          },
          undefined,
          () => {
            material.map = null;
            material.color.set(garment.color || '#222226');
            material.needsUpdate = true;
          }
        );
      }
    } else {
      material.userData.currentUrl = null;
      material.map = null;
      material.color.set(garment.color || '#222226');
      material.needsUpdate = true;
    }
    material.roughness = garment.roughness ?? 0.68;
  }

  setAnimation(mode) {
    this.state.animation = mode;
    if (mode === 'profile') {
      this.orbit.targetTheta = 1.05;
    } else if (mode === 'idle' || mode === 'mirror') {
      this.orbit.targetTheta = 0.12;
    }
  }

  resetCamera() {
    this.orbit.targetTheta = 0.18;
    this.orbit.targetPhi = 0.06;
    this.orbit.targetRadius = 4.15;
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
      this.orbit.targetRadius = THREE.MathUtils.clamp(this.orbit.targetRadius + e.deltaY * 0.0025, 1.8, 6.0);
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
            6.0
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

    // Reset subtle joints
    let pelvisY = 0.96;
    let pelvisRotY = 0;
    let pelvisRotZ = 0;
    let spineRotY = 0;
    let headRotY = 0;
    let lArmX = 0, rArmX = 0, lArmZ = 0.08, rArmZ = -0.08;
    let lLegX = 0, rLegX = 0, lKneeX = 0, rKneeX = 0;

    // Breathing
    const breath = Math.sin(t * 2.1) * 0.012;
    this.chestGroup.scale.set(1 + breath * 0.4, 1 + breath * 0.25, 1 + breath * 0.8);

    if (mode === 'mirror') {
      pelvisRotY = Math.sin(t * 0.8) * 0.22;
      spineRotY = Math.sin(t * 0.8 - 0.5) * 0.34;
      headRotY = -spineRotY * 0.55;
      lArmZ = 0.1 + Math.sin(t * 1.1) * 0.03;
      rArmZ = -0.14;
      rArmX = -0.12 + Math.sin(t * 0.8) * 0.08;
    } else if (mode === 'catwalk') {
      const cycle = t * 4.4;
      pelvisY = 0.955 + Math.abs(Math.sin(cycle)) * 0.025;
      pelvisRotZ = Math.sin(cycle) * 0.065;
      pelvisRotY = Math.sin(cycle) * 0.12;
      spineRotY = -pelvisRotY * 0.9;
      headRotY = Math.sin(cycle * 0.5) * 0.06;

      lLegX = Math.sin(cycle) * 0.42;
      rLegX = -Math.sin(cycle) * 0.42;
      lKneeX = Math.max(0, -Math.cos(cycle) * 0.36);
      rKneeX = Math.max(0, Math.cos(cycle) * 0.36);

      lArmX = -lLegX * 0.55;
      rArmX = -rLegX * 0.55;
      lArmZ = 0.07;
      rArmZ = -0.07;
    } else if (mode === 'profile') {
      pelvisRotY = 0.25;
      spineRotY = -0.14;
      headRotY = -0.25;
      lArmZ = 0.12;
      rArmZ = -0.18;
      rArmX = -0.22;
      lLegX = -0.08;
      rLegX = 0.06;
    } else if (mode === 'spin360') {
      this.orbit.targetTheta += 0.009;
      pelvisRotY = Math.sin(t * 1.2) * 0.05;
    } else {
      // Idle natural stance
      pelvisRotZ = Math.sin(t * 0.9) * 0.018;
      headRotY = Math.sin(t * 0.6) * 0.08;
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

    // Smooth camera orbit damping
    this.orbit.theta = THREE.MathUtils.lerp(this.orbit.theta, this.orbit.targetTheta, 0.08);
    this.orbit.phi = THREE.MathUtils.lerp(this.orbit.phi, this.orbit.targetPhi, 0.08);
    this.orbit.radius = THREE.MathUtils.lerp(this.orbit.radius, this.orbit.targetRadius, 0.08);

    const lookY = 1.02 * (this.state.height / 174);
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
