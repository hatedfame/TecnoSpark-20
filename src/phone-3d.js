(() => {
  const THREE_ = window.THREE;
  const container = document.getElementById('v');
  const infoLabel = document.getElementById('info');

  const renderer = new THREE_.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE_.PCFShadowMap;
  renderer.outputEncoding = THREE_.sRGBEncoding;
  container.appendChild(renderer.domElement);

  const scene = new THREE_.Scene();
  const camera = new THREE_.PerspectiveCamera(32, 1, 1, 300);

  function makeTexture(width, height, draw) {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    draw(canvas.getContext('2d'), width, height);
    const texture = new THREE_.CanvasTexture(canvas);
    texture.encoding = THREE_.sRGBEncoding;
    texture.anisotropy = 8;
    return texture;
  }

  function remapUvToShape(geometry, width, height) {
    const uv = geometry.attributes.uv;
    const positions = geometry.attributes.position;
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, positions.getX(i) / width + 0.5, positions.getY(i) / height + 0.5);
    }
    uv.needsUpdate = true;
    return geometry;
  }

  const environment = makeTexture(512, 256, (g, w, h) => {
    const gradient = g.createLinearGradient(0, 0, 0, h);
    gradient.addColorStop(0, '#aab4c4');
    gradient.addColorStop(0.55, '#3a404a');
    gradient.addColorStop(1, '#6b5a45');
    g.fillStyle = gradient;
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#fff';
    [[60, 50, 70, 60], [250, 30, 30, 120], [390, 60, 90, 40]].forEach((rect) => g.fillRect(...rect));
  });
  environment.mapping = THREE_.EquirectangularReflectionMapping;
  const pmrem = new THREE_.PMREMGenerator(renderer);
  scene.environment = pmrem.fromEquirectangular(environment).texture;

  scene.add(new THREE_.HemisphereLight(0xdde6ff, 0x54463a, 0.35));

  const sun = new THREE_.DirectionalLight(0xfff1df, 1.1);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.radius = 4;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.02;
  Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16, far: 80 });
  scene.add(sun);

  const rimLight = new THREE_.DirectionalLight(0x9fbcff, 0.5);
  rimLight.position.set(-12, 4, -10);
  scene.add(rimLight);

  function setSunAngle(angleDegrees) {
    const angle = angleDegrees * Math.PI / 180;
    sun.position.set(Math.sin(angle) * 15, 18, Math.cos(angle) * 15);
  }
  setSunAngle(35);
  document.getElementById('light-angle').oninput = (event) => setSunAngle(+event.target.value);

  const floor = new THREE_.Mesh(new THREE_.PlaneGeometry(70, 70), new THREE_.ShadowMaterial({ opacity: 0.3 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -10.2;
  floor.receiveShadow = true;
  scene.add(floor);

  function standardMaterial(color, metalness, roughness, options = {}) {
    return new THREE_.MeshStandardMaterial(Object.assign({ color, metalness, roughness }, options));
  }

  const frameMaterial = standardMaterial(0x232830, 0.65, 0.42, { envMapIntensity: 0.9 });
  const blackMaterial = standardMaterial(0x030304, 0.1, 0.5);
  const chromeMaterial = standardMaterial(0xd9dde2, 1, 0.22, { envMapIntensity: 1.3 });
  const buttonMaterial = standardMaterial(0x30363f, 0.85, 0.32, { envMapIntensity: 1.1 });
  const glossMaterial = new THREE_.MeshPhysicalMaterial({
    color: 0x05070a,
    roughness: 0.12,
    metalness: 0,
    clearcoat: 1,
    clearcoatRoughness: 0.12,
    envMapIntensity: 1.3,
  });
  const cameraIslandMaterial = new THREE_.MeshPhysicalMaterial({
    color: 0x0a0d12,
    roughness: 0.18,
    metalness: 0.2,
    clearcoat: 0.8,
    clearcoatRoughness: 0.18,
    envMapIntensity: 1.2,
  });

  function roundedRectShape(width, height, radius) {
    const shape = new THREE_.Shape();
    const x = -width / 2;
    const y = -height / 2;
    const r = Math.min(radius, width / 2, height / 2);
    shape.moveTo(x + r, y);
    shape.lineTo(x + width - r, y);
    shape.absarc(x + width - r, y + r, r, -Math.PI / 2, 0);
    shape.lineTo(x + width, y + height - r);
    shape.absarc(x + width - r, y + height - r, r, 0, Math.PI / 2);
    shape.lineTo(x + r, y + height);
    shape.absarc(x + r, y + height - r, r, Math.PI / 2, Math.PI);
    shape.lineTo(x, y + r);
    shape.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5);
    return shape;
  }

  const phone = new THREE_.Group();
  scene.add(phone);

  const WIDTH = 7.56;
  const HEIGHT = 16.37;
  const DEPTH = 0.845;

  const backLayer = new THREE_.Group();
  const bodyLayer = new THREE_.Group();
  const frontLayer = new THREE_.Group();
  const cameraLayer = new THREE_.Group();
  phone.add(backLayer, bodyLayer, frontLayer, cameraLayer);

  function addMesh(parent, geometry, material, x = 0, y = 0, z = 0) {
    const mesh = new THREE_.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.castShadow = parent === bodyLayer || parent === backLayer;
    parent.add(mesh);
    return mesh;
  }

  function plate(parent, width, height, radius, thickness, material, x = 0, y = 0, z = 0, bevel = Math.min(0.05, thickness / 3)) {
    const geometry = new THREE_.ExtrudeGeometry(roundedRectShape(width, height, radius), {
      depth: thickness - 2 * bevel,
      bevelThickness: bevel,
      bevelSize: bevel,
      bevelOffset: -bevel,
      bevelSegments: 2,
      curveSegments: 10,
    });
    geometry.translate(0, 0, -thickness / 2 + bevel);
    return addMesh(parent, geometry, material, x, y, z);
  }

  function decal(parent, width, height, map, x, y, z, options = {}) {
    const material = new THREE_.MeshStandardMaterial(
      Object.assign({ map, transparent: true, roughness: 0.35, metalness: 0.4, depthWrite: false }, options),
    );
    const mesh = addMesh(parent, new THREE_.PlaneGeometry(width, height), material, x, y, z);
    mesh.castShadow = false;
    return mesh;
  }

  const frameShape = roundedRectShape(WIDTH, HEIGHT, 0.7);
  frameShape.holes.push(roundedRectShape(WIDTH - 0.5, HEIGHT - 0.5, 0.48));
  addMesh(
    bodyLayer,
    new THREE_.ExtrudeGeometry(frameShape, {
      depth: DEPTH - 0.22,
      bevelThickness: 0.11,
      bevelSize: 0.11,
      bevelOffset: -0.11,
      bevelSegments: 4,
      curveSegments: 12,
    }),
    frameMaterial,
    0,
    0,
    -DEPTH / 2 + 0.11,
  );

  plate(frontLayer, WIDTH - 0.08, HEIGHT - 0.08, 0.66, 0.16, glossMaterial, 0, 0, DEPTH / 2 + 0.04);
  const frontFaceZ = DEPTH / 2 + 0.12;
  const screenWidth = WIDTH - 0.54;
  const screenHeight = HEIGHT - 1.01;
  const screenGeometry = remapUvToShape(
    new THREE_.ShapeGeometry(roundedRectShape(screenWidth, screenHeight, 0.42), 24),
    screenWidth,
    screenHeight,
  );
  const screenMesh = addMesh(
    frontLayer,
    screenGeometry,
    new THREE_.MeshStandardMaterial({ color: 0x090b10, roughness: 0.05, metalness: 0.35 }),
    0,
    0.02,
    frontFaceZ + 0.003,
  );
  addMesh(frontLayer, new THREE_.CircleGeometry(0.19, 32), blackMaterial, 0, HEIGHT / 2 - 0.72, frontFaceZ + 0.005);
  addMesh(frontLayer, new THREE_.RingGeometry(0.09, 0.13, 32), standardMaterial(0x233252, 0.9, 0.1), 0, HEIGHT / 2 - 0.72, frontFaceZ + 0.007);
  addMesh(
    frontLayer,
    new THREE_.CircleGeometry(0.035, 24),
    standardMaterial(0x7fa0ff, 0.5, 0.1),
    -0.04,
    HEIGHT / 2 - 0.67,
    frontFaceZ + 0.009,
  );
  plate(frontLayer, 1.4, 0.055, 0.028, 0.015, standardMaterial(0x30343a, 0.8, 0.5), 0, HEIGHT / 2 - 0.34, frontFaceZ + 0.004);

  backLayer.rotation.y = Math.PI;
  const backSkin = makeTexture(512, 1110, (g, w, h) => {
    const gradient = g.createLinearGradient(0, 0, w, h);
    [[0, '#1c232f'], [0.35, '#12171f'], [0.62, '#252e3b'], [0.82, '#171d26'], [1, '#0b0e13']]
      .forEach(([stop, color]) => gradient.addColorStop(stop, color));
    g.fillStyle = gradient;
    g.fillRect(0, 0, w, h);

    g.save();
    g.translate(w / 2, h / 2);
    g.rotate(-0.42);
    g.fillStyle = 'rgba(255,255,255,0.045)';
    g.fillRect(-w, -h * 0.32, w * 2, 90);
    g.fillRect(-w, h * 0.05, w * 2, 46);
    g.fillStyle = 'rgba(255,255,255,0.028)';
    g.fillRect(-w, h * 0.22, w * 2, 150);
    g.restore();

    for (let i = 0; i < 9000; i++) {
      const roll = Math.random();
      const color = roll < 0.72 ? '255,255,255' : roll < 0.9 ? '207,227,255' : '232,213,168';
      const alpha = 0.04 + Math.random() * 0.18;
      g.fillStyle = 'rgba(' + color + ',' + alpha.toFixed(3) + ')';
      const size = 0.7 + Math.random() * 1.1;
      g.fillRect(Math.random() * w, Math.random() * h, size, size);
    }

    g.fillStyle = 'rgba(0,0,0,0.10)';
    for (let i = 0; i < 5000; i++) {
      g.fillRect(Math.random() * w, Math.random() * h, 1.4, 1.4);
    }

    g.strokeStyle = 'rgba(255,255,255,0.05)';
    g.lineWidth = 1;
    for (let i = 0; i < 26; i++) {
      const x = Math.random() * w;
      const y = Math.random() * h;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + 24 + Math.random() * 40, y + 10 + Math.random() * 18);
      g.stroke();
    }
  });
  const backSkinGeometry = remapUvToShape(
    new THREE_.ShapeGeometry(roundedRectShape(WIDTH - 0.16, HEIGHT - 0.16, 0.62), 24),
    WIDTH,
    HEIGHT,
  );
  plate(backLayer, WIDTH - 0.08, HEIGHT - 0.08, 0.66, 0.1, frameMaterial, 0, 0, DEPTH / 2 + 0.01);
  addMesh(
    backLayer,
    backSkinGeometry,
    new THREE_.MeshPhysicalMaterial({
      map: backSkin,
      roughness: 0.58,
      metalness: 0.05,
      clearcoat: 0.25,
      clearcoatRoughness: 0.5,
      envMapIntensity: 0.9,
    }),
    0,
    0,
    DEPTH / 2 + 0.062,
  );

  const backLogo = makeTexture(640, 100, (g) => {
    g.fillStyle = '#e8ecf2';
    g.font = '300 64px system-ui, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('TECNO SPARK', 320, 52, 620);
  });
  decal(backLayer, 2.3, 0.36, backLogo, 0, -7.3, DEPTH / 2 + 0.068, { metalness: 0.6, roughness: 0.5 });

  cameraLayer.rotation.y = Math.PI;
  const cameraBaseZ = DEPTH / 2 + 0.05;
  const cameraTopZ = cameraBaseZ + 0.127;
  const cameraX = (u) => -1.52 + (u / 512 - 0.5) * 3.1;
  const cameraY = (v) => 5.62 - (v / 512 - 0.5) * 4.05;

  plate(cameraLayer, 3.74, 4.54, 0.66, 0.1, chromeMaterial, -1.52, 5.62, cameraBaseZ + 0.05);
  plate(cameraLayer, 3.54, 4.34, 0.58, 0.12, cameraIslandMaterial, -1.52, 5.62, cameraBaseZ + 0.07);

  const lensInkMaterial = standardMaterial(0x010102, 0, 0.12, { envMapIntensity: 1.4 });
  const lensDeepMaterial = standardMaterial(0x0a0d16, 0.8, 0.15);
  const lensMarkMaterial = standardMaterial(0x8e949e, 0.8, 0.3);

  function flatMesh(geometry, material, x, y, z) {
    const mesh = addMesh(cameraLayer, geometry, material, x, y, z);
    mesh.castShadow = false;
    return mesh;
  }

  function disc(radius, material, x, y, z) {
    return flatMesh(new THREE_.CircleGeometry(radius, 48), material, x, y, z);
  }

  function ring(radius, tube, material, x, y, z) {
    return flatMesh(new THREE_.TorusGeometry(radius, tube, 10, 48), material, x, y, z);
  }

  function cameraModule(u, v) {
    const x = cameraX(u);
    const y = cameraY(v);
    ring(0.88, 0.032, blackMaterial, x, y, cameraTopZ);
    ring(0.82, 0.05, chromeMaterial, x, y, cameraTopZ + 0.025);
    disc(0.78, lensInkMaterial, x, y, cameraTopZ + 0.012);
    ring(0.72, 0.008, lensDeepMaterial, x, y, cameraTopZ + 0.015);
    [-0.63, 0.63].forEach((offset) => {
      flatMesh(new THREE_.PlaneGeometry(0.13, 0.17), lensMarkMaterial, x, y + offset, cameraTopZ + 0.018);
    });
    return [x, y];
  }

  [[147, 118], [141, 372]].forEach(([u, v]) => {
    const [x, y] = cameraModule(u, v);
    ring(0.23, 0.028, lensDeepMaterial, x, y, cameraTopZ + 0.02);
    disc(0.18, standardMaterial(0x0d1830, 0.9, 0.05, { envMapIntensity: 1.5 }), x, y, cameraTopZ + 0.022);
    disc(0.08, blackMaterial, x, y, cameraTopZ + 0.025);
    disc(0.03, standardMaterial(0x8fa6ff, 0.5, 0.1), x - 0.05, y + 0.06, cameraTopZ + 0.028);
    [-0.33, 0.33].forEach((offset) => {
      flatMesh(new THREE_.PlaneGeometry(0.06, 0.08), chromeMaterial, x + offset, y, cameraTopZ + 0.02);
    });
  });

  const [flashX, flashY] = cameraModule(374, 248);
  disc(0.31, standardMaterial(0xb9b8ac, 0.4, 0.3), flashX, flashY, cameraTopZ + 0.02);
  for (let i = 0; i < 48; i++) {
    const angle = i * Math.PI / 24;
    const tick = flatMesh(
      new THREE_.PlaneGeometry(0.08, 0.02),
      chromeMaterial,
      flashX + Math.cos(angle) * 0.27,
      flashY + Math.sin(angle) * 0.27,
      cameraTopZ + 0.023,
    );
    tick.rotation.z = angle;
  }
  disc(0.2, standardMaterial(0xfff6da, 0.1, 0.2, { emissive: 0x22200f }), flashX, flashY, cameraTopZ + 0.026);

  ring(0.14, 0.03, chromeMaterial, cameraX(378), cameraY(80), cameraTopZ);
  disc(0.13, standardMaterial(0x1a2030, 0.9, 0.05), cameraX(378), cameraY(80), cameraTopZ + 0.005);

  decal(cameraLayer, 1.2, 0.6, makeTexture(256, 128, (g) => {
    g.fillStyle = '#8d949f';
    g.textAlign = 'center';
    g.font = '44px system-ui';
    g.fillText('50 MP', 128, 55);
    g.font = '26px system-ui';
    g.fillText('AI CAMERA', 128, 95);
  }), cameraX(430), cameraY(430), cameraTopZ + 0.003);

  decal(cameraLayer, 3.6, 3.6, makeTexture(256, 256, (g) => {
    g.strokeStyle = '#aac4ff30';
    g.lineWidth = 7;
    g.beginPath();
    g.moveTo(40, 30);
    g.lineTo(225, 250);
    g.stroke();
  }), -1.2, 5.5, cameraTopZ + 0.004);

  function sideFace(x, y, z, rotationX, rotationY) {
    const group = new THREE_.Group();
    group.position.set(x, y, z);
    group.rotation.set(rotationX, rotationY, 0);
    bodyLayer.add(group);
    return group;
  }

  const rightFace = sideFace(WIDTH / 2, 0, 0, 0, Math.PI / 2);
  const leftFace = sideFace(-WIDTH / 2, 0, 0, 0, -Math.PI / 2);
  const bottomFace = sideFace(0, -HEIGHT / 2, 0, Math.PI / 2, 0);
  const topFace = sideFace(0, HEIGHT / 2, 0, -Math.PI / 2, 0);

  [4.73, 3.46].forEach((y) => {
    plate(rightFace, 0.36, 1.08, 0.17, 0.04, blackMaterial, 0, y, 0.005);
    plate(rightFace, 0.29, 1, 0.14, 0.18, buttonMaterial, 0, y, 0.03);
  });
  plate(rightFace, 0.42, 1.55, 0.2, 0.04, chromeMaterial, 0, 1.32, 0);
  plate(rightFace, 0.36, 1.47, 0.17, 0.08, standardMaterial(0x07080a, 0.3, 0.18), 0, 1.32, 0.012);

  plate(leftFace, 0.36, 1.9, 0.17, 0.02, blackMaterial, 0, 5.55, 0.004);
  plate(leftFace, 0.31, 1.85, 0.15, 0.026, frameMaterial, 0, 5.55, 0.006);

  function hole(parent, x, y, radius) {
    addMesh(parent, new THREE_.CircleGeometry(radius, 24), blackMaterial, x, y, 0.006);
    addMesh(parent, new THREE_.TorusGeometry(radius, 0.018, 6, 16), buttonMaterial, x, y, 0.008);
  }

  hole(leftFace, 0, 4.42, 0.07);
  hole(bottomFace, -2.46, 0, 0.2);
  hole(bottomFace, -1.72, 0, 0.055);
  plate(bottomFace, 0.92, 0.34, 0.17, 0.02, chromeMaterial, 0, 0, 0.002);
  plate(bottomFace, 0.82, 0.25, 0.12, 0.03, blackMaterial, 0, 0, 0.006);
  plate(bottomFace, 0.55, 0.07, 0.03, 0.03, standardMaterial(0x555b66, 0.8, 0.3), 0, 0, 0.015);
  for (let i = 0; i < 6; i++) {
    hole(bottomFace, 1.48 + i * 0.24, 0, 0.09);
  }
  [-1.63, -1.39, -1.16, -0.93].forEach((x) => hole(topFace, x, 0, 0.075));
  plate(topFace, 0.5, 0.05, 0.02, 0.012, standardMaterial(0x11141a, 0.2, 0.6), 2.2, 0, 0.004);
  plate(topFace, 0.5, 0.05, 0.02, 0.012, standardMaterial(0x11141a, 0.2, 0.6), -2.9, 0, 0.004);

  const tags = [];
  const movingParts = [];
  const hiddenParts = [];
  const screws = [];

  function partLabel(group, text, x, y, z) {
    const sprite = new THREE_.Sprite(new THREE_.SpriteMaterial({
      map: makeTexture(512, 96, (g) => {
        g.fillStyle = '#000c';
        g.fillRect(0, 0, 512, 96);
        g.fillStyle = '#fff';
        g.textAlign = 'center';
        g.font = '40px system-ui';
        g.fillText(text, 256, 62, 490);
      }),
      depthTest: false,
    }));
    sprite.position.set(x, y, z);
    sprite.scale.set(3.4, 0.64, 1);
    group.add(sprite);
    tags.push(sprite);
  }

  function part(name, travelZ, start, inside = true) {
    const group = new THREE_.Group();
    group.userData.n = name;
    phone.add(group);
    movingParts.push([group, travelZ, start]);
    if (inside) hiddenParts.push(group);
    return group;
  }

  const pcbMaterial = standardMaterial(0x0f4a36, 0.3, 0.55);
  const steelMaterial = standardMaterial(0x9aa1ab, 0.9, 0.35);
  const goldMaterial = standardMaterial(0xd9ad55, 1, 0.3);
  const darkChipMaterial = standardMaterial(0x14161a, 0.4, 0.45);
  const orangeMaterial = standardMaterial(0xb8741f, 0.6, 0.4);

  function box(parent, width, height, thickness, material, x, y, z, radius = 0.1) {
    return plate(parent, width, height, radius, thickness, material, x, y, z, 0.01);
  }

  function cylinderZ(parent, radius, thickness, material, x, y, z) {
    const mesh = addMesh(parent, new THREE_.CylinderGeometry(radius, radius, thickness, 24), material, x, y, z);
    mesh.rotation.x = Math.PI / 2;
    return mesh;
  }

  const midPlate = part('Средняя металлическая пластина', 2.4, 0.5);
  box(midPlate, 7, 15.8, 0.05, steelMaterial, 0, 0, 0.07, 0.45);

  const displayPart = part('Дисплей: матрица и подсветка', 4.6, 0.3);
  box(displayPart, 7.2, 16, 0.07, standardMaterial(0x8fa3bd, 0.6, 0.25), 0, 0, 0.19, 0.5);
  box(displayPart, 1.2, 0.7, 0.03, orangeMaterial, 0, -7.4, 0.14);

  const board = part('Материнская плата', -2.6, 0.5);
  box(board, 6.7, 4.6, 0.08, pcbMaterial, 0, 5.4, -0.03);
  for (let i = 0; i < 46; i++) {
    box(
      board,
      0.12 + (i % 3) * 0.06,
      0.09,
      0.05,
      i % 4 ? darkChipMaterial : goldMaterial,
      -3 + (i * 1.37) % 6,
      3.3 + (i * 0.83) % 4.2,
      -0.095,
      0.01,
    );
  }

  [
    [-1.6, 4.1, 'Процессор Helio G85', 1.5],
    [0.15, 4.1, 'Накопитель: флеш-память', 1.15],
    [1.0, 3.45, 'Оперативная память', 0.6],
    [-2.2, 6.2, 'Контроллер питания', 0.8],
  ].forEach(([x, y, name, size]) => {
    const chip = part(name, -3.3, 0.45);
    box(chip, size, size, 0.09, darkChipMaterial, x, y, -0.12);
    box(chip, size * 0.6, size * 0.3, 0.01, steelMaterial, x, y, -0.17, 0.02);
    partLabel(chip, name, x, y + (size > 1.4 ? -1.3 : size > 1 ? 1.3 : 0.8), -0.3);
    const shield = part('Защитный экран чипа', -4.1, 0.35);
    box(shield, size + 0.25, size + 0.25, 0.04, steelMaterial, x, y, -0.21);
  });

  const lensGlassMaterial = new THREE_.MeshStandardMaterial({
    color: 0x8fb8ff,
    metalness: 0.3,
    roughness: 0.05,
    transparent: true,
    opacity: 0.6,
  });

  [[1.72, 6.72, 'Камера 50 МП'], [1.76, 4.45, 'Второй объектив']].forEach(([x, y, name], moduleIndex) => {
    const sensor = part(name + ': матрица', -4.6, 0.2);
    box(sensor, 1.3, 1.3, 0.08, darkChipMaterial, x, y, -0.12);
    box(sensor, 0.8, 0.62, 0.03, standardMaterial(0x3b2a6b, 0.9, 0.15), x, y, -0.175);
    box(sensor, 0.35, 0.9, 0.02, orangeMaterial, x, y - 0.95, -0.1);
    partLabel(sensor, name + ': матрица', x + (moduleIndex ? -2.2 : 2.2), y, -0.2);

    const infraredFilter = part(name + ': ИК-фильтр', -5.6, 0.22);
    box(infraredFilter, 0.85, 0.85, 0.025, standardMaterial(0x5ad0c0, 0.6, 0.05), x, y, -0.2);

    for (let j = 0; j < 4; j++) {
      const lens = part(name + ': линза ' + (j + 1) + ' из 4', -6.6 - j * 1.05, 0.24 + j * 0.04);
      const radius = 0.3 + j * 0.06;
      const glass = addMesh(lens, new THREE_.SphereGeometry(radius, 28, 14), lensGlassMaterial, x, y, -0.22);
      glass.scale.z = 0.22;
      addMesh(lens, new THREE_.TorusGeometry(radius + 0.04, 0.045, 8, 32), darkChipMaterial, x, y, -0.22);
      if (j === 3) partLabel(lens, 'Линзы', x + (moduleIndex ? -1.6 : 1.6), y, -0.22);
    }

    const housing = part(name + ': корпус объектива', -11, 0.4);
    const housingMesh = addMesh(
      housing,
      new THREE_.CylinderGeometry(0.55, 0.55, 0.3, 32, 1, true),
      standardMaterial(0x1a1c22, 0.7, 0.4, { side: 2 }),
      x,
      y,
      -0.2,
    );
    housingMesh.rotation.x = Math.PI / 2;
  });

  const flashPart = part('Вспышка', -5.5, 0.25);
  box(flashPart, 0.8, 0.8, 0.08, darkChipMaterial, -0.34, 5.57, -0.12);
  cylinderZ(flashPart, 0.25, 0.08, standardMaterial(0xfff0a0, 0.2, 0.3), -0.34, 5.57, -0.2);

  const frontCamera = part('Фронтальная камера', 1.4, 0.6);
  cylinderZ(frontCamera, 0.28, 0.22, darkChipMaterial, 0, 7.45, 0.02);
  cylinderZ(frontCamera, 0.13, 0.04, standardMaterial(0x27408a, 0.9, 0.08), 0, 7.45, 0.15);

  const earpiece = part('Разговорный динамик', 1.4, 0.55);
  box(earpiece, 1.4, 0.3, 0.14, steelMaterial, 0, 7.95, 0);

  const battery = part('Аккумулятор 5000 мА·ч', -2.6, 0.6);
  box(battery, 5.4, 8.5, 0.34, standardMaterial(0x1c1f26, 0.3, 0.6), 0.2, -1.4, -0.07, 0.25);
  decal(battery, 4, 1, makeTexture(512, 128, (g) => {
    g.fillStyle = '#dfe3ea';
    g.textAlign = 'center';
    g.font = '46px system-ui';
    g.fillText('Li-Po 5000 mAh', 256, 78);
  }), 0.2, -1.4, -0.245).rotation.y = Math.PI;
  partLabel(battery, 'Аккумулятор', 0.2, -1.4, -0.6);

  const flexCable = part('Соединительный шлейф', -3.6, 0.55);
  box(flexCable, 0.55, 10.2, 0.03, orangeMaterial, -2.9, -1.3, -0.16);
  [3.6, -6.2].forEach((y) => box(flexCable, 0.7, 0.45, 0.08, darkChipMaterial, -2.9, y, -0.19));

  const subBoard = part('Нижняя плата', -2.6, 0.5);
  box(subBoard, 6.7, 1.9, 0.08, pcbMaterial, 0, -6.85, -0.03);

  const usbPort = part('Порт USB Type-C', -3.6, 0.4);
  box(usbPort, 0.95, 0.8, 0.28, steelMaterial, 0, -7.65, -0.08, 0.12);
  box(usbPort, 0.6, 0.1, 0.02, goldMaterial, 0, -8.02, -0.23, 0.02);

  const headphoneJack = part('Разъем 3,5 мм', -3.6, 0.4);
  cylinderZ(headphoneJack, 0.27, 0.34, darkChipMaterial, -2.46, -7.5, -0.05);
  cylinderZ(headphoneJack, 0.13, 0.02, blackMaterial, -2.46, -7.5, -0.23);

  const speaker = part('Основной динамик', -4.2, 0.35);
  box(speaker, 1.9, 1.35, 0.3, darkChipMaterial, 2.1, -7.1, -0.08, 0.2);
  cylinderZ(speaker, 0.45, 0.04, steelMaterial, 2.1, -7.1, -0.25);

  const vibrationMotor = part('Вибромотор', -4.2, 0.35);
  cylinderZ(vibrationMotor, 0.4, 0.25, steelMaterial, -1.3, -7, -0.14);
  cylinderZ(vibrationMotor, 0.1, 0.04, goldMaterial, -1.3, -7, -0.28);

  const screwPositions = [
    [-3.1, 7.45], [-1, 7.55], [0.9, 7.55], [3.1, 7.45],
    [-3.1, 3.35], [-0.6, 3.3], [3.1, 3.35], [2.9, 5.5],
    [-3.1, -6.2], [-0.7, -6.2], [0.9, -6.2], [3.1, -6.2],
    [-3.1, -7.75], [0.95, -7.75], [3.15, -7.85], [-1, 6.3],
    [2.7, 5.9], [0.2, 7.0], [-3.1, 5.3], [-3.1, -6.9],
    [-0.9, -7.75], [0.1, -6.2],
  ];
  screwPositions.forEach(([x, y], index) => {
    const group = part('Болтик ' + (index + 1) + ' из 22', -3.4, 0.05 + index * 0.01);
    group.position.set(x, y, 0);
    group.userData.p = [x, y];
    screws.push(group);
    cylinderZ(group, 0.16, 0.07, steelMaterial, 0, 0, -0.22);
    box(group, 0.19, 0.045, 0.015, blackMaterial, 0, 0, -0.262, 0.005);
    box(group, 0.045, 0.19, 0.015, blackMaterial, 0, 0, -0.262, 0.005);
    cylinderZ(group, 0.065, 0.34, steelMaterial, 0, 0, -0.02);
    for (let j = 0; j < 5; j++) {
      addMesh(group, new THREE_.TorusGeometry(0.07, 0.014, 5, 12), goldMaterial, 0, 0, -0.12 + j * 0.065);
    }
  });

  [[backLayer, -7.4, 0, 'Задняя крышка'],
   [cameraLayer, -9, 0, 'Блок объективов со стеклом'],
   [frontLayer, 6.8, 0.05, 'Стекло экрана с сенсором']].forEach(([group, z, start, name]) => {
    group.userData.n = name;
    movingParts.push([group, z, start]);
  });
  bodyLayer.userData.n = 'Рамка корпуса';
  rightFace.userData.n = 'Кнопки и сканер отпечатка';
  leftFace.userData.n = 'Лоток SIM-карты';

  const views = {
    'Сзади': [0, Math.PI],
    'Спереди': [0, 0],
    '3/4': [0.25, 2.55],
    'Кнопки': [0, -Math.PI / 2],
    'SIM': [0, Math.PI / 2],
    'Низ': [-Math.PI / 2, 0],
    'Верх': [Math.PI / 2, 0],
  };

  let targetPitch = 0.2;
  let targetYaw = 2.55;
  let pitch = 0.6;
  let yaw = -1.5;
  let spinning = true;
  let exploded = 0;
  let explodeAmount = 0;
  let zoom = 1;

  const spinButton = document.getElementById('spin');
  const explodeButton = document.getElementById('explode');

  function setSpinning(value) {
    spinning = value;
    spinButton.setAttribute('aria-pressed', String(value));
  }

  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    setSpinning(false);
    pitch = 0.25;
    yaw = 2.55;
  }

  for (const name in views) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = name;
    button.onclick = () => {
      setSpinning(false);
      targetPitch = views[name][0];
      targetYaw = views[name][1] + Math.round((yaw - views[name][1]) / (2 * Math.PI)) * 2 * Math.PI;
    };
    document.getElementById('views').appendChild(button);
  }

  spinButton.onclick = () => setSpinning(!spinning);
  explodeButton.onclick = () => {
    exploded = 1 - exploded;
    explodeButton.setAttribute('aria-pressed', String(!!exploded));
    if (exploded) {
      setSpinning(false);
      targetPitch = 0.2;
      targetYaw = yaw + ((1.9 - yaw) % (2 * Math.PI));
    }
  };

  const activePointers = new Map();
  let pinchDistance = 0;
  let downAt = [0, 0];

  container.addEventListener('pointerdown', (event) => {
    downAt = [event.clientX, event.clientY];
    container.setPointerCapture(event.pointerId);
    activePointers.set(event.pointerId, [event.clientX, event.clientY]);
    setSpinning(false);
    pinchDistance = 0;
  });

  container.addEventListener('pointermove', (event) => {
    const previous = activePointers.get(event.pointerId);
    if (!previous) return;
    const current = [event.clientX, event.clientY];
    activePointers.set(event.pointerId, current);

    if (activePointers.size > 1) {
      const [first, second] = [...activePointers.values()];
      const distance = Math.hypot(first[0] - second[0], first[1] - second[1]);
      if (pinchDistance) zoom = THREE_.MathUtils.clamp(zoom * pinchDistance / distance, 0.35, 1.6);
      pinchDistance = distance;
    } else {
      targetYaw += (current[0] - previous[0]) * 0.01;
      targetPitch = THREE_.MathUtils.clamp(targetPitch + (current[1] - previous[1]) * 0.01, -1.57, 1.57);
    }
  });

  function finishPointer(event, allowTap) {
    if (allowTap && Math.hypot(event.clientX - downAt[0], event.clientY - downAt[1]) <= 6) {
      const rect = renderer.domElement.getBoundingClientRect();
      const raycaster = new THREE_.Raycaster();
      raycaster.setFromCamera({
        x: (event.clientX - rect.left) / rect.width * 2 - 1,
        y: 1 - (event.clientY - rect.top) / rect.height * 2,
      }, camera);

      for (const hit of raycaster.intersectObject(phone, true)) {
        let object = hit.object;
        let visible = true;
        let name = null;
        while (object) {
          visible = visible && object.visible;
          name = name || object.userData.n;
          object = object.parent;
        }
        if (visible && name) {
          infoLabel.textContent = name;
          break;
        }
      }
    }
    activePointers.delete(event.pointerId);
    pinchDistance = 0;
  }

  container.addEventListener('pointerup', (event) => finishPointer(event, true));
  container.addEventListener('pointercancel', (event) => finishPointer(event, false));
  container.addEventListener('wheel', (event) => {
    event.preventDefault();
    zoom = THREE_.MathUtils.clamp(zoom * (1 + event.deltaY * 0.001), 0.35, 1.6);
  }, { passive: false });

  let cameraDistance = 50;
  new ResizeObserver(() => {
    const width = container.clientWidth;
    const height = container.clientHeight;
    if (!width || !height) return;
    renderer.setSize(width, height);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    cameraDistance = Math.max(20, 12 / camera.aspect) / (2 * Math.tan(16 * Math.PI / 180));
  }).observe(container);

  function setScreenOn(on, src) {
    const material = screenMesh.material;
    const textureSrc = src || window.WALLPAPER;
    if (on && textureSrc && material.userData.wallpaperSrc !== textureSrc) {
      const texture = new THREE_.TextureLoader().load(textureSrc);
      texture.encoding = THREE_.sRGBEncoding;
      material.userData.wallpaperTexture = texture;
      material.userData.wallpaperSrc = textureSrc;
    }
    material.emissive.set(on ? 0xffffff : 0x000000);
    material.emissiveMap = on ? material.userData.wallpaperTexture : null;
    material.color.set(on ? 0x000000 : 0x090b10);
    material.needsUpdate = true;
  }

  window.Phone3D = {
    setScreenOn,
    setRenderingPaused(paused) {
      if (paused) renderer.setAnimationLoop(null);
      else renderer.setAnimationLoop(animateFrame);
    },
  };

  function animateFrame(time) {
    if (spinning) targetYaw += 0.006;

    pitch += (targetPitch - pitch) * 0.08;
    yaw += (targetYaw - yaw) * 0.08;
    explodeAmount += Math.sign(exploded - explodeAmount) * Math.min(0.006, Math.abs(exploded - explodeAmount));

    phone.rotation.set(pitch, yaw, 0);
    phone.position.y = Math.sin(time * 0.001) * 0.15;

    const ease = (start) => {
      const value = THREE_.MathUtils.clamp((explodeAmount - start) / 0.4, 0, 1);
      return value * value * (3 - 2 * value);
    };

    movingParts.forEach(([group, z, start]) => {
      group.position.z = z * ease(start);
    });
    hiddenParts.forEach((group) => {
      group.visible = explodeAmount > 0.005;
    });
    screws.forEach((group, index) => {
      const value = ease(0.05 + index * 0.01);
      const [x, y] = group.userData.p;
      group.rotation.z = value * 25;
      group.position.x = x * (1 + 0.45 * value);
      group.position.y = y * (1 + 0.08 * value);
      group.scale.setScalar(1 + 0.6 * value);
    });
    tags.forEach((tag) => {
      tag.visible = explodeAmount > 0.9;
    });
    rightFace.position.x = WIDTH / 2 + 1.8 * ease(0.45);
    leftFace.position.x = -WIDTH / 2 - 1.8 * ease(0.45);

    const distance = cameraDistance * zoom * (1 + explodeAmount * 0.8);
    camera.position.set(0, distance * 0.16, distance);
    camera.lookAt(0, 0, 0);
    renderer.render(scene, camera);
  }
  renderer.setAnimationLoop(animateFrame);
})();
