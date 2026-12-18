import * as THREE from 'three';

export interface TextureBundle {
  road: THREE.CanvasTexture;
  roadBump: THREE.CanvasTexture;
  ballast: THREE.CanvasTexture;
  ballastBump: THREE.CanvasTexture;
  grass: THREE.CanvasTexture;
  platform: THREE.CanvasTexture;
  platBump: THREE.CanvasTexture;
  buildingModern: THREE.CanvasTexture;
  buildingBrick: THREE.CanvasTexture;
  brickBump: THREE.CanvasTexture;
  containerRed: THREE.CanvasTexture;
  containerBlue: THREE.CanvasTexture;
  water: THREE.CanvasTexture;
  waterNormal: THREE.DataTexture;
  ticketCounterSign: THREE.CanvasTexture;
  houseSign: THREE.CanvasTexture;
  faceTextures: THREE.CanvasTexture[];
  signBoards: Map<string, THREE.CanvasTexture>;
  dispose: () => void;
}

function finalizeColorTex(
  canvas: HTMLCanvasElement,
  maxAniso: number,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = maxAniso;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

function finalizeDataTex(
  canvas: HTMLCanvasElement,
  maxAniso: number,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = maxAniso;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates smooth, high-resolution 256x256 character face textures with realistic shading,
 * curved eyebrows, detailed irises, shaded nose, mustache, and glossy aviator sunglasses.
 */
export function createFaceTexture(
  skinHex: string,
  options: { mustache?: boolean; glasses?: boolean; serious?: boolean },
  maxAniso: number
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  // Soft vertical skin shading gradient
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, skinHex);
  grad.addColorStop(0.75, skinHex);
  grad.addColorStop(1, 'rgba(70,35,15,0.22)');
  ctx.fillStyle = skinHex;
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle warm cheek blush & jaw contour
  ctx.fillStyle = 'rgba(180, 75, 55, 0.14)';
  ctx.beginPath();
  ctx.ellipse(54, 152, 24, 14, 0, 0, Math.PI * 2);
  ctx.ellipse(202, 152, 24, 14, 0, 0, Math.PI * 2);
  ctx.fill();

  // Curved eyebrows
  ctx.strokeStyle = '#171717';
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(46, 76);
  ctx.quadraticCurveTo(72, options.serious ? 74 : 64, 98, 76);
  ctx.moveTo(158, 76);
  ctx.quadraticCurveTo(184, options.serious ? 74 : 64, 210, 76);
  ctx.stroke();

  if (options.glasses) {
    // Glossy gradient aviator sunglasses
    const lensGrad = ctx.createLinearGradient(0, 88, 0, 134);
    lensGrad.addColorStop(0, '#0f172a');
    lensGrad.addColorStop(0.5, '#1e293b');
    lensGrad.addColorStop(1, '#020617');
    ctx.fillStyle = lensGrad;
    ctx.strokeStyle = '#eab308';
    ctx.lineWidth = 4;

    const drawLens = (x: number) => {
      ctx.beginPath();
      ctx.roundRect(x, 86, 76, 46, [10, 10, 22, 18]);
      ctx.fill();
      ctx.stroke();
      // Sky specular glint
      ctx.fillStyle = 'rgba(125, 211, 252, 0.45)';
      ctx.beginPath();
      ctx.moveTo(x + 12, 94);
      ctx.lineTo(x + 36, 94);
      ctx.lineTo(x + 18, 122);
      ctx.lineTo(x + 8, 122);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = lensGrad;
    };
    drawLens(34);
    drawLens(146);

    // Gold bridge
    ctx.fillStyle = '#eab308';
    ctx.fillRect(110, 96, 36, 6);
  } else {
    // Smooth almond eyes with iris + catchlight
    for (const ex of [72, 184]) {
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.ellipse(ex, 106, 24, 14, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#3b2314';
      ctx.beginPath();
      ctx.arc(ex, 106, 10, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#09090b';
      ctx.beginPath();
      ctx.arc(ex, 106, 5.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(ex - 3, 102, 2.5, 0, Math.PI * 2);
      ctx.fill();

      // Upper lash line
      ctx.strokeStyle = '#171717';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.ellipse(ex, 105, 24, 13, 0, Math.PI * 1.1, Math.PI * 1.9);
      ctx.stroke();
    }
  }

  // Nose shadow
  ctx.fillStyle = 'rgba(0,0,0,0.16)';
  ctx.beginPath();
  ctx.ellipse(128, 152, 12, 8, 0, 0, Math.PI);
  ctx.fill();

  // Iconic Indian mustache
  if (options.mustache) {
    ctx.fillStyle = '#171717';
    ctx.beginPath();
    ctx.moveTo(82, 174);
    ctx.quadraticCurveTo(128, 156, 174, 174);
    ctx.quadraticCurveTo(160, 190, 128, 178);
    ctx.quadraticCurveTo(96, 190, 82, 174);
    ctx.closePath();
    ctx.fill();
  }

  // Mouth
  ctx.strokeStyle = options.serious ? '#6b1d1d' : '#881337';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  if (options.serious) {
    ctx.moveTo(100, 196);
    ctx.lineTo(156, 196);
  } else {
    ctx.arc(128, 186, 28, 0.18 * Math.PI, 0.82 * Math.PI);
  }
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  tex.needsUpdate = true;
  return tex;
}

export function createProceduralTextures(maxAniso: number): TextureBundle {
  // 1. Ultra-High-Detail 1024x1024 Indian Highway Asphalt + Bump Map
  const roadCanvas = document.createElement('canvas');
  roadCanvas.width = 1024;
  roadCanvas.height = 1024;
  const rCtx = roadCanvas.getContext('2d')!;
  const roadBumpCanvas = document.createElement('canvas');
  roadBumpCanvas.width = 512;
  roadBumpCanvas.height = 512;
  const rbCtx = roadBumpCanvas.getContext('2d')!;

  rCtx.fillStyle = '#23272f';
  rCtx.fillRect(0, 0, 1024, 1024);
  rbCtx.fillStyle = '#808080';
  rbCtx.fillRect(0, 0, 512, 512);

  // Subtle tire-track polish lanes
  rCtx.fillStyle = 'rgba(12, 15, 22, 0.38)';
  rCtx.fillRect(184, 0, 124, 1024);
  rCtx.fillRect(716, 0, 124, 1024);
  // Aggregate asphalt grain & matching height relief
  for (let i = 0; i < 16000; i++) {
    const shade = 26 + Math.floor(Math.random() * 28);
    const rx = Math.random() * 1024;
    const ry = Math.random() * 1024;
    rCtx.fillStyle = `rgb(${shade},${shade + 2},${shade + 5})`;
    rCtx.fillRect(rx, ry, 3, 3);
    const bv = 96 + Math.floor(Math.random() * 68);
    rbCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
    rbCtx.fillRect(rx * 0.5, ry * 0.5, 2, 2);
  }
  // White shoulder strips & yellow dashed center divider
  rCtx.fillStyle = '#f8fafc';
  rCtx.fillRect(42, 0, 26, 1024);
  rCtx.fillRect(956, 0, 26, 1024);
  rCtx.fillStyle = '#facc15';
  rCtx.fillRect(496, 56, 32, 352);
  rCtx.fillRect(496, 568, 32, 352);
  rbCtx.fillStyle = '#d4d4d4';
  rbCtx.fillRect(21, 0, 13, 512);
  rbCtx.fillRect(478, 0, 13, 512);
  rbCtx.fillRect(248, 28, 16, 176);
  rbCtx.fillRect(248, 284, 16, 176);
  const road = finalizeColorTex(roadCanvas, maxAniso, 1, 1);
  const roadBump = finalizeDataTex(roadBumpCanvas, maxAniso, 1, 1);

  // 2. Ultra-High-Detail 1024x1024 Railway Ballast + PSC Concrete Sleepers + Bump Relief
  const balCanvas = document.createElement('canvas');
  balCanvas.width = 1024;
  balCanvas.height = 1024;
  const bCtx = balCanvas.getContext('2d')!;
  const balBumpCanvas = document.createElement('canvas');
  balBumpCanvas.width = 512;
  balBumpCanvas.height = 512;
  const bbCtx = balBumpCanvas.getContext('2d')!;

  bCtx.fillStyle = '#4e4842';
  bCtx.fillRect(0, 0, 1024, 1024);
  bbCtx.fillStyle = '#484848';
  bbCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 20000; i++) {
    const v = 52 + Math.floor(Math.random() * 64);
    const rx = Math.random() * 1024;
    const ry = Math.random() * 1024;
    bCtx.fillStyle = `rgb(${v},${v - 4},${v - 10})`;
    bCtx.fillRect(rx, ry, 5, 5);
    const bv = 50 + Math.floor(Math.random() * 80);
    bbCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bbCtx.fillRect(rx * 0.5, ry * 0.5, 3, 3);
  }
  for (let y = 48; y < 1024; y += 192) {
    // Sleeper drop shadow
    bCtx.fillStyle = 'rgba(0,0,0,0.42)';
    bCtx.fillRect(116, y + 16, 792, 72);
    // PSC concrete sleeper body
    const sGrad = bCtx.createLinearGradient(0, y, 0, y + 68);
    sGrad.addColorStop(0, '#a8b0bc');
    sGrad.addColorStop(1, '#6b7280');
    bCtx.fillStyle = sGrad;
    bCtx.fillRect(116, y, 792, 68);
    // Pandrol rail seat clips
    bCtx.fillStyle = '#1e293b';
    bCtx.fillRect(216, y - 8, 48, 84);
    bCtx.fillRect(760, y - 8, 48, 84);

    // Matching height relief in bump map
    bbCtx.fillStyle = '#dcdcdc';
    bbCtx.fillRect(58, y * 0.5, 396, 34);
    bbCtx.fillStyle = '#ffffff';
    bbCtx.fillRect(108, y * 0.5 - 4, 24, 42);
    bbCtx.fillRect(380, y * 0.5 - 4, 24, 42);
  }
  const ballast = finalizeColorTex(balCanvas, maxAniso, 1, 1);
  const ballastBump = finalizeDataTex(balBumpCanvas, maxAniso, 1, 1);

  // 3. Rich 512x512 Natural Ground / Grass Detail Texture
  const grassCanvas = document.createElement('canvas');
  grassCanvas.width = 512;
  grassCanvas.height = 512;
  const gCtx = grassCanvas.getContext('2d')!;
  gCtx.fillStyle = '#f8fafc';
  gCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 9500; i++) {
    const v = 205 + Math.floor(Math.random() * 50);
    gCtx.fillStyle = `rgb(${v - 4},${v},${v - 7})`;
    gCtx.fillRect(Math.random() * 512, Math.random() * 512, 3, 5);
  }
  const grass = finalizeColorTex(grassCanvas, maxAniso, 32, 32);

  // 4. 512x512 Indian Railway Station Kota-Tile Platform + Tactile Relief Bump
  const platCanvas = document.createElement('canvas');
  platCanvas.width = 512;
  platCanvas.height = 512;
  const pCtx = platCanvas.getContext('2d')!;
  const platBumpCanvas = document.createElement('canvas');
  platBumpCanvas.width = 512;
  platBumpCanvas.height = 512;
  const pbCtx = platBumpCanvas.getContext('2d')!;

  pCtx.fillStyle = '#94a3b8';
  pCtx.fillRect(0, 0, 512, 512);
  pbCtx.fillStyle = '#606060';
  pbCtx.fillRect(0, 0, 512, 512);
  for (let x = 0; x < 512; x += 64) {
    for (let y = 0; y < 512; y += 64) {
      const shade = ((x + y) / 64) % 2 === 0 ? '#9ca3af' : '#8b95a5';
      pCtx.fillStyle = shade;
      pCtx.fillRect(x + 2, y + 2, 60, 60);
      pbCtx.fillStyle = '#b4b4b4';
      pbCtx.fillRect(x + 2, y + 2, 60, 60);
    }
  }
  pCtx.fillStyle = '#facc15';
  pCtx.fillRect(0, 12, 512, 22);
  pCtx.fillRect(0, 478, 512, 22);
  pCtx.fillStyle = '#ca8a04';
  for (let x = 10; x < 512; x += 16) {
    pCtx.fillRect(x, 18, 6, 8);
    pCtx.fillRect(x, 484, 6, 8);
    pbCtx.fillStyle = '#ffffff';
    pbCtx.fillRect(x, 18, 6, 8);
    pbCtx.fillRect(x, 484, 6, 8);
  }
  const platform = finalizeColorTex(platCanvas, maxAniso, 6, 1);
  const platBump = finalizeDataTex(platBumpCanvas, maxAniso, 6, 1);

  // 5. Ultra-Crisp 1024x1024 Modern Metro Curtain-Wall Glass & Concrete Skyscraper Facade
  const modCanvas = document.createElement('canvas');
  modCanvas.width = 1024;
  modCanvas.height = 1024;
  const mCtx = modCanvas.getContext('2d')!;
  mCtx.fillStyle = '#182234';
  mCtx.fillRect(0, 0, 1024, 1024);
  for (let y = 24; y < 1000; y += 128) {
    mCtx.fillStyle = '#334155';
    mCtx.fillRect(0, y - 20, 1024, 28);
    mCtx.fillStyle = '#475569';
    mCtx.fillRect(0, y - 20, 1024, 6);
    for (let x = 24; x < 1000; x += 96) {
      const isWarm = Math.random() > 0.65;
      const wGrad = mCtx.createLinearGradient(x, y, x + 72, y + 92);
      if (isWarm) {
        wGrad.addColorStop(0, '#fef08a');
        wGrad.addColorStop(1, '#f59e0b');
      } else {
        wGrad.addColorStop(0, '#bae6fd');
        wGrad.addColorStop(0.55, '#0284c7');
        wGrad.addColorStop(1, '#0f172a');
      }
      mCtx.fillStyle = wGrad;
      mCtx.fillRect(x, y + 12, 72, 88);
      mCtx.fillStyle = 'rgba(255,255,255,0.28)';
      mCtx.fillRect(x + 6, y + 18, 16, 76);
      mCtx.fillStyle = 'rgba(15,23,42,0.5)';
      mCtx.fillRect(x, y + 54, 72, 4);
    }
  }
  const buildingModern = finalizeColorTex(modCanvas, maxAniso, 1, 2);

  // 6. 512x512 Detailed Indian Plaster & Wooden-Shuttered Windows Facade + Bump
  const brkCanvas = document.createElement('canvas');
  brkCanvas.width = 512;
  brkCanvas.height = 512;
  const brCtx = brkCanvas.getContext('2d')!;
  const brkBumpCanvas = document.createElement('canvas');
  brkBumpCanvas.width = 512;
  brkBumpCanvas.height = 512;
  const brbCtx = brkBumpCanvas.getContext('2d')!;

  brCtx.fillStyle = '#ead8be';
  brCtx.fillRect(0, 0, 512, 512);
  brbCtx.fillStyle = '#b4b4b4';
  brbCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 2800; i++) {
    brCtx.fillStyle = 'rgba(120,80,40,0.07)';
    brCtx.fillRect(Math.random() * 512, Math.random() * 512, 8, 3);
  }
  for (let y = 32; y < 480; y += 92) {
    brCtx.fillStyle = '#d6bfa0';
    brCtx.fillRect(0, y - 12, 512, 8);
    brbCtx.fillStyle = '#f0f0f0';
    brbCtx.fillRect(0, y - 12, 512, 8);
    for (let x = 32; x < 480; x += 96) {
      brCtx.fillStyle = '#78350f';
      brCtx.fillRect(x - 6, y - 6, 56, 56);
      brbCtx.fillStyle = '#dcdcdc';
      brbCtx.fillRect(x - 6, y - 6, 56, 56);
      brCtx.fillStyle = '#1e293b';
      brCtx.fillRect(x, y, 44, 44);
      brbCtx.fillStyle = '#383838';
      brbCtx.fillRect(x, y, 44, 44);
      brCtx.fillStyle = '#38bdf8';
      brCtx.fillRect(x + 4, y + 4, 16, 16);
      brCtx.fillRect(x + 24, y + 4, 16, 16);
      brCtx.fillStyle = '#fef08a';
      brCtx.fillRect(x + 4, y + 24, 16, 16);
      brCtx.fillRect(x + 24, y + 24, 16, 16);
    }
  }
  const buildingBrick = finalizeColorTex(brkCanvas, maxAniso, 1, 1);
  const brickBump = finalizeDataTex(brkBumpCanvas, maxAniso, 1, 1);

  // 7. Crisp Corrugated Shipping Containers
  const makeContainerTex = (bg: string, stripe: string) => {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 256;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 512, 256);
    for (let x = 12; x < 512; x += 24) {
      ctx.fillStyle = stripe;
      ctx.fillRect(x, 0, 10, 256);
      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      ctx.fillRect(x + 10, 0, 4, 256);
    }
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 38px "Noto Sans Bengali", sans-serif';
    ctx.fillText('ভারত রেল কার্গো', 82, 142);
    return finalizeColorTex(c, maxAniso, 1, 1);
  };
  const containerRed = makeContainerTex('#b91c1c', '#991b1b');
  const containerBlue = makeContainerTex('#1d4ed8', '#1e40af');

  // 8. 512x512 Caustic Water Albedo + Seamless Procedural Tangent-Space Wave Normal Map
  const wCanvas = document.createElement('canvas');
  wCanvas.width = 512;
  wCanvas.height = 512;
  const wCtx = wCanvas.getContext('2d')!;
  wCtx.fillStyle = '#0369a1';
  wCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 160; i++) {
    wCtx.strokeStyle = i % 2 === 0 ? 'rgba(186, 230, 253, 0.32)' : 'rgba(56, 189, 248, 0.38)';
    wCtx.lineWidth = 2.2;
    wCtx.beginPath();
    const rx = Math.random() * 512;
    const ry = Math.random() * 512;
    wCtx.moveTo(rx, ry);
    wCtx.quadraticCurveTo(rx + 28, ry - 9, rx + 56, ry);
    wCtx.stroke();
  }
  const water = finalizeColorTex(wCanvas, maxAniso, 14, 14);

  const wnSize = 256;
  const wnData = new Uint8Array(wnSize * wnSize * 4);
  const tau = Math.PI * 2;
  for (let py = 0; py < wnSize; py++) {
    for (let px = 0; px < wnSize; px++) {
      const u = (px / wnSize) * tau;
      const v = (py / wnSize) * tau;
      const dx =
        Math.cos(u * 2 + v) * 0.25 +
        Math.cos(u * 5 - v * 3) * 0.14 +
        Math.sin(u * 8 + v * 6) * 0.08;
      const dy =
        Math.sin(v * 3 - u) * 0.24 +
        Math.cos(u * 4 + v * 5) * 0.14 +
        Math.cos(v * 9 - u * 4) * 0.08;
      const invLen = 1 / Math.hypot(dx, dy, 1.0);
      const idx = (py * wnSize + px) * 4;
      wnData[idx] = Math.round((dx * invLen * 0.5 + 0.5) * 255);
      wnData[idx + 1] = Math.round((dy * invLen * 0.5 + 0.5) * 255);
      wnData[idx + 2] = Math.round((1.0 * invLen * 0.5 + 0.5) * 255);
      wnData[idx + 3] = 255;
    }
  }
  const waterNormal = new THREE.DataTexture(wnData, wnSize, wnSize, THREE.RGBAFormat);
  waterNormal.colorSpace = THREE.NoColorSpace;
  waterNormal.wrapS = THREE.RepeatWrapping;
  waterNormal.wrapT = THREE.RepeatWrapping;
  waterNormal.repeat.set(22, 22);
  waterNormal.anisotropy = maxAniso;
  waterNormal.needsUpdate = true;

  // 9. Ticket Counter Signboard
  const tcCanvas = document.createElement('canvas');
  tcCanvas.width = 512;
  tcCanvas.height = 160;
  const tcCtx = tcCanvas.getContext('2d')!;
  tcCtx.fillStyle = '#facc15';
  tcCtx.fillRect(0, 0, 512, 160);
  tcCtx.strokeStyle = '#b91c1c';
  tcCtx.lineWidth = 10;
  tcCtx.strokeRect(8, 8, 496, 144);
  tcCtx.fillStyle = '#b91c1c';
  tcCtx.textAlign = 'center';
  tcCtx.font = 'bold 44px "Noto Sans Bengali", sans-serif';
  tcCtx.fillText('টিকিট কাউন্টার', 256, 72);
  tcCtx.fillStyle = '#0f172a';
  tcCtx.font = 'bold 26px "Noto Sans Bengali", sans-serif';
  tcCtx.fillText('টিকিট বুক করতে [E] চাপুন', 256, 124);
  const ticketCounterSign = finalizeColorTex(tcCanvas, maxAniso, 1, 1);

  // 10. Player House Nameplate ("আপন ঘর")
  const hCanvas = document.createElement('canvas');
  hCanvas.width = 512;
  hCanvas.height = 160;
  const hCtx = hCanvas.getContext('2d')!;
  hCtx.fillStyle = '#78350f';
  hCtx.fillRect(0, 0, 512, 160);
  hCtx.strokeStyle = '#fbbf24';
  hCtx.lineWidth = 8;
  hCtx.strokeRect(8, 8, 496, 144);
  hCtx.fillStyle = '#fef3c7';
  hCtx.textAlign = 'center';
  hCtx.font = 'bold 40px "Noto Sans Bengali", sans-serif';
  hCtx.fillText('আপন ঘর · আপনার বাড়ি', 256, 74);
  hCtx.fillStyle = '#fbbf24';
  hCtx.font = 'bold 24px "Noto Sans Bengali", sans-serif';
  hCtx.fillText('বিশ্রাম · টাকা · বাইক  [E]', 256, 124);
  const houseSign = finalizeColorTex(hCanvas, maxAniso, 1, 1);

  // 11. Smooth High-Res Face Textures
  const faceTextures = [
    createFaceTexture('#c68642', { glasses: true, mustache: false }, maxAniso), // Player
    createFaceTexture('#a5694f', { mustache: true, serious: true }, maxAniso), // TTE
    createFaceTexture('#8d5524', { mustache: true, serious: true }, maxAniso), // RPF
    createFaceTexture('#c68642', { mustache: true }, maxAniso), // NPC Uncle
    createFaceTexture('#8d5524', { mustache: false }, maxAniso), // NPC Youth
    createFaceTexture('#a5694f', { glasses: false, mustache: false }, maxAniso), // NPC Friendly
  ];

  const signBoards = new Map<string, THREE.CanvasTexture>();

  return {
    road,
    roadBump,
    ballast,
    ballastBump,
    grass,
    platform,
    platBump,
    buildingModern,
    buildingBrick,
    brickBump,
    containerRed,
    containerBlue,
    water,
    waterNormal,
    ticketCounterSign,
    houseSign,
    faceTextures,
    signBoards,
    dispose: () => {
      road.dispose();
      roadBump.dispose();
      ballast.dispose();
      ballastBump.dispose();
      grass.dispose();
      platform.dispose();
      platBump.dispose();
      buildingModern.dispose();
      buildingBrick.dispose();
      brickBump.dispose();
      containerRed.dispose();
      containerBlue.dispose();
      water.dispose();
      waterNormal.dispose();
      ticketCounterSign.dispose();
      houseSign.dispose();
      faceTextures.forEach((t) => t.dispose());
      signBoards.forEach((t) => t.dispose());
    },
  };
}

/**
 * Generates iconic Indian Railways Yellow Station Nameboard texture
 */
export function createStationBoardTexture(
  stationName: string,
  hindiName: string,
  code: string,
  maxAniso: number
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 192;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#facc15';
  ctx.fillRect(0, 0, 512, 192);
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 10;
  ctx.strokeRect(8, 8, 496, 176);

  ctx.fillStyle = '#0f172a';
  ctx.textAlign = 'center';
  ctx.font = 'bold 34px "Noto Sans Bengali", sans-serif';
  ctx.fillText(hindiName, 256, 58);
  ctx.font = 'bold 36px "Noto Sans Bengali", sans-serif';
  ctx.fillText(stationName, 256, 112);
  ctx.fillStyle = '#b91c1c';
  ctx.font = 'bold 22px "Noto Sans Bengali", monospace';
  ctx.fillText(`কোড: ${code}  ·  ভারতীয় রেলওয়ে`, 256, 158);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  tex.needsUpdate = true;
  return tex;
}
