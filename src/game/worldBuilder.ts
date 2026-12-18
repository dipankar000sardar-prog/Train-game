import * as THREE from 'three';
import {
  CITIES,
  PLAYER_HOUSE_POS,
  STATIONS,
  TrackDefinition,
  WATER_BRIDGES,
  WATER_LEVEL,
  getHighwayCurves,
  groundHeightAt,
  terrainHeightAt,
} from './worldData';
import { TextureBundle, createStationBoardTexture } from './textures';
import { buildPlayerHouse } from './models';
import { CityId, WaterBridgeDef } from './types';

export interface WorldRefs {
  waterMesh: THREE.Mesh;
  skyTopMat: THREE.ShaderMaterial;
  sunDisc: THREE.Mesh;
  cloudsGroup: THREE.Group;
  ticketCounters: Array<{ cityId: CityId; pos: THREE.Vector3 }>;
  playerHouseDoorPos: THREE.Vector3;
  streetLightMats: THREE.MeshStandardMaterial[];
  windowGlowMats: THREE.MeshStandardMaterial[];
}

function buildSplineRibbon(
  curve: THREE.CatmullRomCurve3,
  width: number,
  segments: number,
  yOffset: number,
  uvRepeatY: number
): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const up = new THREE.Vector3(0, 1, 0);
  const right = new THREE.Vector3();

  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const p = curve.getPointAt(t);
    const tangent = curve.getTangentAt(t).normalize();
    right.crossVectors(tangent, up).normalize();

    const leftPt = p.clone().addScaledVector(right, -width * 0.5);
    const rightPt = p.clone().addScaledVector(right, width * 0.5);
    leftPt.y += yOffset;
    rightPt.y += yOffset;

    positions.push(leftPt.x, leftPt.y, leftPt.z, rightPt.x, rightPt.y, rightPt.z);
    normals.push(0, 1, 0, 0, 1, 0);
    uvs.push(0, t * uvRepeatY, 1, t * uvRepeatY);

    if (i < segments) {
      const a = i * 2;
      const b = i * 2 + 1;
      const c = (i + 1) * 2;
      const d = (i + 1) * 2 + 1;
      indices.push(a, b, c, b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function buildRailPair(curve: THREE.CatmullRomCurve3, segments: number, gauge = 1.65): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];
  const up = new THREE.Vector3(0, 1, 0);
  const right = new THREE.Vector3();
  let vertOffset = 0;

  for (const side of [-1, 1]) {
    const startIdx = vertOffset;
    for (let i = 0; i <= segments; i++) {
      const t = i / segments;
      const p = curve.getPointAt(t);
      const tan = curve.getTangentAt(t).normalize();
      right.crossVectors(tan, up).normalize();

      const center = p.clone().addScaledVector(right, side * (gauge * 0.5));
      const pL = center.clone().addScaledVector(right, -0.08);
      const pR = center.clone().addScaledVector(right, 0.08);
      pL.y += 0.14;
      pR.y += 0.14;

      positions.push(pL.x, pL.y, pL.z, pR.x, pR.y, pR.z);
      normals.push(0, 1, 0, 0, 1, 0);

      if (i < segments) {
        const a = startIdx + i * 2;
        const b = startIdx + i * 2 + 1;
        const c = startIdx + (i + 1) * 2;
        const d = startIdx + (i + 1) * 2 + 1;
        indices.push(a, b, c, b, d, c);
      }
    }
    vertOffset += (segments + 1) * 2;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setIndex(indices);
  return geo;
}

function buildWaterBridgeMesh(def: WaterBridgeDef, lampBulbMat: THREE.MeshStandardMaterial): THREE.Group {
  const g = new THREE.Group();
  const isX = def.axis === 'x';
  const spanLen = isX ? Math.abs(def.x2 - def.x1) : Math.abs(def.z2 - def.z1);
  const cx = (def.x1 + def.x2) * 0.5;
  const cz = (def.z1 + def.z2) * 0.5;

  g.position.set(cx, 0, cz);
  if (!isX) {
    g.rotation.y = Math.PI / 2;
  }

  const deckMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.78, metalness: 0.12 });
  const pierMat = new THREE.MeshStandardMaterial({ color: def.pierColor, roughness: 0.72, metalness: 0.18 });
  const accentMat = new THREE.MeshStandardMaterial({ color: def.accentColor, roughness: 0.42, metalness: 0.65 });
  const railMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.4, metalness: 0.7 });

  // Main thick structural concrete slab slightly below surface height (so road/rail ribbons sit cleanly on top)
  const deckSlab = new THREE.Mesh(new THREE.BoxGeometry(spanLen + 4, 0.75, def.width), deckMat);
  deckSlab.position.y = def.deckY - 0.39;
  deckSlab.receiveShadow = true;
  deckSlab.castShadow = true;
  g.add(deckSlab);

  // Flush sloped bridge approach deck + recessed embankment pier underneath (zero concrete lip!)
  const rampHyp = Math.hypot(def.rampLen, def.deckY);
  const rampAngle = Math.atan2(def.deckY, def.rampLen);
  for (const dir of [-1, 1]) {
    const rampDeck = new THREE.Mesh(new THREE.BoxGeometry(rampHyp + 0.6, 0.72, def.width), deckMat);
    rampDeck.position.set(dir * (spanLen * 0.5 + def.rampLen * 0.5), def.deckY * 0.5 - 0.38, 0);
    rampDeck.rotation.z = -dir * rampAngle;
    rampDeck.receiveShadow = true;
    rampDeck.castShadow = true;
    g.add(rampDeck);

    // Subtle abutment wall supporting the bridge end without protruding above the approach deck
    const abutment = new THREE.Mesh(new THREE.BoxGeometry(3.2, def.deckY + 2.5, def.width * 0.94), pierMat);
    abutment.position.set(dir * (spanLen * 0.5 + 0.8), def.deckY * 0.5 - 1.5, 0);
    abutment.castShadow = true;
    abutment.receiveShadow = true;
    g.add(abutment);
  }

  // Deep underwater piers spanning down to -4.2m riverbed
  const pierCount = 5;
  const pierH = def.deckY + 4.2;
  for (let i = 0; i < pierCount; i++) {
    const px = -spanLen * 0.42 + (i / (pierCount - 1)) * (spanLen * 0.84);
    for (const pz of [-def.width * 0.34, def.width * 0.34]) {
      const pier = new THREE.Mesh(new THREE.BoxGeometry(2.4, pierH, 2.8), pierMat);
      pier.position.set(px, def.deckY - 0.4 - pierH * 0.5, pz);
      pier.castShadow = true;
      pier.receiveShadow = true;
      g.add(pier);

      // Pier waterline collar
      const collar = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.7, 3.3), accentMat);
      collar.position.set(px, WATER_LEVEL + 0.15, pz);
      g.add(collar);
    }
  }

  // Safety parapet walls & bridge lights along both edges
  for (const sz of [-def.width * 0.48, def.width * 0.48]) {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(spanLen + 4, 0.95, 0.42), railMat);
    wall.position.set(0, def.deckY + 0.48, sz);
    wall.castShadow = true;
    g.add(wall);

    for (let lx = -spanLen * 0.4; lx <= spanLen * 0.4; lx += 16) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 3.4, 6), accentMat);
      post.position.set(lx, def.deckY + 2.1, sz);
      g.add(post);

      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 8), lampBulbMat);
      bulb.position.set(lx, def.deckY + 3.9, sz);
      g.add(bulb);
    }
  }

  // Architectural superstructure depending on Bridge Style
  if (def.style === 'steel-arch') {
    for (const sz of [-def.width * 0.46, def.width * 0.46]) {
      const segs = 14;
      for (let i = 0; i < segs; i++) {
        const t1 = i / segs;
        const t2 = (i + 1) / segs;
        const x1 = -spanLen * 0.46 + t1 * spanLen * 0.92;
        const x2 = -spanLen * 0.46 + t2 * spanLen * 0.92;
        const y1 = def.deckY + Math.sin(t1 * Math.PI) * 12.5;
        const y2 = def.deckY + Math.sin(t2 * Math.PI) * 12.5;
        const dx = x2 - x1;
        const dy = y2 - y1;
        const segLen = Math.hypot(dx, dy);
        const rib = new THREE.Mesh(new THREE.BoxGeometry(segLen + 0.25, 0.85, 0.75), accentMat);
        rib.position.set((x1 + x2) * 0.5, (y1 + y2) * 0.5, sz);
        rib.rotation.z = Math.atan2(dy, dx);
        rib.castShadow = true;
        g.add(rib);

        if (i > 0) {
          const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, y1 - def.deckY, 6), railMat);
          cable.position.set(x1, def.deckY + (y1 - def.deckY) * 0.5, sz);
          g.add(cable);
        }
      }
    }
    // Overhead cross-beams tying both steel arches
    for (const bx of [-12, 0, 12]) {
      const brace = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.7, def.width * 0.94), accentMat);
      brace.position.set(bx, def.deckY + 11.4, 0);
      g.add(brace);
    }
  } else if (def.style === 'truss') {
    const bays = 8;
    const bayLen = (spanLen * 0.94) / bays;
    const trussH = 6.2;
    for (const sz of [-def.width * 0.46, def.width * 0.46]) {
      const topChord = new THREE.Mesh(new THREE.BoxGeometry(spanLen * 0.94, 0.55, 0.55), accentMat);
      topChord.position.set(0, def.deckY + trussH, sz);
      g.add(topChord);

      for (let i = 0; i <= bays; i++) {
        const vx = -spanLen * 0.47 + i * bayLen;
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.45, trussH, 0.45), accentMat);
        post.position.set(vx, def.deckY + trussH * 0.5, sz);
        post.castShadow = true;
        g.add(post);

        if (i < bays) {
          const diagLen = Math.hypot(bayLen, trussH);
          const diag = new THREE.Mesh(new THREE.BoxGeometry(diagLen, 0.32, 0.32), railMat);
          diag.position.set(vx + bayLen * 0.5, def.deckY + trussH * 0.5, sz);
          diag.rotation.z = (i % 2 === 0 ? 1 : -1) * Math.atan2(trussH, bayLen);
          g.add(diag);
        }
      }
    }
    for (let i = 0; i <= bays; i += 2) {
      const vx = -spanLen * 0.47 + i * bayLen;
      const topCross = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.45, def.width * 0.94), accentMat);
      topCross.position.set(vx, def.deckY + trussH, 0);
      g.add(topCross);
    }
  } else if (def.style === 'sea-viaduct') {
    // Tall coastal Pamban-style illuminated concrete pylons + side walkways
    for (const px of [-14, 14]) {
      for (const sz of [-def.width * 0.48, def.width * 0.48]) {
        const pylon = new THREE.Mesh(new THREE.BoxGeometry(1.4, 9.5, 1.4), railMat);
        pylon.position.set(px, def.deckY + 4.4, sz);
        pylon.castShadow = true;
        g.add(pylon);
      }
      const portal = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.9, def.width), accentMat);
      portal.position.set(px, def.deckY + 8.8, 0);
      g.add(portal);
    }
  } else if (def.style === 'girder') {
    for (const sz of [-def.width * 0.48, def.width * 0.48]) {
      const beam = new THREE.Mesh(new THREE.BoxGeometry(spanLen + 2, 2.2, 0.65), accentMat);
      beam.position.set(0, def.deckY + 0.5, sz);
      beam.castShadow = true;
      g.add(beam);
    }
  } else if (def.style === 'stone-arch') {
    // Heritage sandstone arch spandrels underneath deck
    const archCount = 4;
    const archSpan = spanLen / archCount;
    for (let i = 0; i < archCount; i++) {
      const ax = -spanLen * 0.5 + (i + 0.5) * archSpan;
      const archRing = new THREE.Mesh(
        new THREE.TorusGeometry(archSpan * 0.38, 0.65, 8, 16, Math.PI),
        accentMat
      );
      archRing.position.set(ax, def.deckY - 4.4, def.width * 0.46);
      g.add(archRing);
      const archRing2 = archRing.clone();
      archRing2.position.z = -def.width * 0.46;
      g.add(archRing2);
    }
  }

  return g;
}

export function buildOpenWorld(
  scene: THREE.Scene,
  textures: TextureBundle,
  tracks: Record<string, TrackDefinition>,
  maxAniso: number
): WorldRefs {
  const worldGroup = new THREE.Group();
  scene.add(worldGroup);

  const ticketCounters: Array<{ cityId: CityId; pos: THREE.Vector3 }> = [];
  const streetLightMats: THREE.MeshStandardMaterial[] = [];
  const windowGlowMats: THREE.MeshStandardMaterial[] = [];

  // 0. Atmospheric Gradient Sky Dome + Glowing Sun Disc + Fluffy Clouds
  const skyGeo = new THREE.SphereGeometry(740, 32, 20);
  const skyTopMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      topColor: { value: new THREE.Color(0x0284c7) },
      bottomColor: { value: new THREE.Color(0xbae6fd) },
    },
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 topColor;
      uniform vec3 bottomColor;
      varying vec3 vWorldPos;
      void main() {
        float h = normalize(vWorldPos).y;
        float t = clamp(pow(max(h, 0.0), 0.6), 0.0, 1.0);
        gl_FragColor = vec4(mix(bottomColor, topColor, t), 1.0);
      }
    `,
  });
  const skyMesh = new THREE.Mesh(skyGeo, skyTopMat);
  scene.add(skyMesh);

  const sunDisc = new THREE.Mesh(
    new THREE.SphereGeometry(20, 20, 20),
    new THREE.MeshBasicMaterial({ color: 0xfef08a })
  );
  scene.add(sunDisc);

  const cloudsGroup = new THREE.Group();
  const cloudMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 1,
    metalness: 0,
    emissive: 0xe2e8f0,
    emissiveIntensity: 0.25,
  });
  const cloudGeo = new THREE.SphereGeometry(1, 10, 10);
  for (let i = 0; i < 30; i++) {
    const cg = new THREE.Group();
    const ang = (i / 30) * Math.PI * 2;
    const rad = 120 + (i % 5) * 48;
    cg.position.set(Math.cos(ang) * rad, 68 + (i % 3) * 16, Math.sin(ang) * rad);
    for (let p = 0; p < 4; p++) {
      const puff = new THREE.Mesh(cloudGeo, cloudMat);
      puff.position.set((p - 1.5) * 5.2, p % 2 === 0 ? 1.4 : 0, (p % 2) * 2.5);
      puff.scale.set(6.5 + (p % 2) * 3.0, 3.2, 5.0);
      cg.add(puff);
    }
    cloudsGroup.add(cg);
  }
  scene.add(cloudsGroup);

  // 1. High-Resolution Vertex-Colored Terrain (880x880, 240x240 segs with smooth riverbanks & hill plateau)
  const size = 880;
  const segs = 240;
  const terrainGeo = new THREE.PlaneGeometry(size, size, segs, segs);
  terrainGeo.rotateX(-Math.PI / 2);

  const posAttr = terrainGeo.attributes.position;
  const colors = new Float32Array(posAttr.count * 3);
  const col = new THREE.Color();

  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i);
    const y = terrainHeightAt(x, z);
    posAttr.setY(i, y);

    const dMetro = Math.hypot(x, z);
    const dVillage = Math.hypot(x + 190, z + 145);
    const dInd = Math.hypot(x + 190, z - 175);
    const dCoast = Math.hypot(x - 190, z - 175);

    if (y < -0.35) {
      col.setHex(0xd6b578); // Sandy riverbeds & sea beaches
    } else if (y > 5.0) {
      col.setHex(y > 9.5 ? 0x3f6212 : 0x4d7c0f);
    } else if (x > 90 && z > 90 && y < 0.7) {
      col.setHex(0xe7c687); // Golden Konkan beach sand
    } else if (dMetro < 48) {
      col.setHex(0x475569);
    } else if (dInd < 46) {
      col.setHex(0x57534e);
    } else if (dVillage < 58) {
      col.setHex(Math.sin(x * 0.12) * Math.cos(z * 0.12) > 0.2 ? 0x84cc16 : 0x4d7c0f);
    } else if (dCoast < 46) {
      col.setHex(0x65a30d);
    } else {
      col.setHex(0x3f6212);
    }

    colors[i * 3] = col.r;
    colors[i * 3 + 1] = col.g;
    colors[i * 3 + 2] = col.b;
  }

  terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  terrainGeo.computeVertexNormals();

  const terrainMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    map: textures.grass,
    bumpMap: textures.grass,
    bumpScale: 0.18,
    roughness: 0.9,
    metalness: 0.02,
  });
  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  worldGroup.add(terrainMesh);

  // 2. Physical Reflective Water Plane with Animated Wave Normal Map across all 5 Waterways & Sea!
  const waterGeo = new THREE.PlaneGeometry(900, 900, 1, 1);
  waterGeo.rotateX(-Math.PI / 2);
  textures.water.repeat.set(28, 28);
  const waterMat = new THREE.MeshPhysicalMaterial({
    map: textures.water,
    normalMap: textures.waterNormal,
    normalScale: new THREE.Vector2(0.95, 0.95),
    color: 0x0284c7,
    roughness: 0.14,
    metalness: 0.32,
    clearcoat: 0.92,
    clearcoatRoughness: 0.12,
    ior: 1.333,
    reflectivity: 0.95,
    transparent: true,
    opacity: 0.88,
  });
  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.position.set(0, WATER_LEVEL, 0);
  waterMesh.receiveShadow = true;
  worldGroup.add(waterMesh);

  // 3. Streetlamp emissive material (shared by bridges & roads)
  const lampBulbMat = new THREE.MeshStandardMaterial({
    color: 0xfef9c3,
    emissive: 0xfde047,
    emissiveIntensity: 0.25,
    roughness: 0.2,
  });
  streetLightMats.push(lampBulbMat);

  // 3B. Build ALL 5 Scenic 3D Water Bridges!
  WATER_BRIDGES.forEach((bDef) => {
    worldGroup.add(buildWaterBridgeMesh(bDef, lampBulbMat));
  });

  // 4. Highways crossing bridges & connecting all 5 distant cities
  const highwayCurves = getHighwayCurves();
  const roadMat = new THREE.MeshStandardMaterial({
    map: textures.road,
    bumpMap: textures.roadBump,
    bumpScale: 0.08,
    roughness: 0.78,
    metalness: 0.06,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  for (const curve of highwayCurves) {
    const len = curve.getLength();
    const roadGeo = buildSplineRibbon(curve, 8.5, Math.floor(len / 3.0), 0.12, Math.round(len / 10));
    const roadMesh = new THREE.Mesh(roadGeo, roadMat);
    roadMesh.receiveShadow = true;
    worldGroup.add(roadMesh);
  }

  // Metro central avenues around spawn, player house, and ticket counter
  const gridRoadMat = new THREE.MeshStandardMaterial({ color: 0x262930, roughness: 0.85 });
  for (const offset of [-10, 14]) {
    const rEW = new THREE.Mesh(new THREE.BoxGeometry(74, 0.12, 7.0), gridRoadMat);
    rEW.position.set(0, 0.06, offset);
    rEW.receiveShadow = true;
    worldGroup.add(rEW);
  }

  // 5. Five Separate Railway Tracks + OHE Masts
  const ballastMat = new THREE.MeshStandardMaterial({
    map: textures.ballast,
    bumpMap: textures.ballastBump,
    bumpScale: 0.22,
    roughness: 0.88,
    metalness: 0.08,
  });
  const railMat = new THREE.MeshStandardMaterial({ color: 0xb0bac5, roughness: 0.22, metalness: 0.92 });
  const mastMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.38, metalness: 0.82 });

  const oheMastMatrices: THREE.Matrix4[] = [];
  const dummy = new THREE.Object3D();
  const up = new THREE.Vector3(0, 1, 0);

  Object.values(tracks).forEach((track) => {
    const len = track.curve.getLength();
    const segsTrack = Math.min(480, Math.floor(len / 2.8));

    const balGeo = buildSplineRibbon(track.curve, 3.8, segsTrack, 0.06, Math.round(len / 3.2));
    const balMesh = new THREE.Mesh(balGeo, ballastMat);
    balMesh.receiveShadow = true;
    worldGroup.add(balMesh);

    const railGeo = buildRailPair(track.curve, segsTrack, 1.68);
    const railMesh = new THREE.Mesh(railGeo, railMat);
    worldGroup.add(railMesh);

    if (track.trainId === 'vande-bharat' || track.trainId === 'rajdhani' || track.trainId === 'local') {
      const mastCount = Math.floor(len / 26);
      for (let i = 0; i < mastCount; i++) {
        const t = i / mastCount;
        const pt = track.curve.getPointAt(t);
        const tan = track.curve.getTangentAt(t).normalize();
        const right = new THREE.Vector3().crossVectors(tan, up).normalize();
        dummy.position.copy(pt).addScaledVector(right, 2.25);
        dummy.rotation.set(0, Math.atan2(tan.x, tan.z), 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        oheMastMatrices.push(dummy.matrix.clone());
      }
    }
  });

  if (oheMastMatrices.length > 0) {
    const mastGeo = new THREE.BoxGeometry(0.18, 5.4, 0.18);
    mastGeo.translate(0, 2.7, 0);
    const mastInst = new THREE.InstancedMesh(mastGeo, mastMat, oheMastMatrices.length);
    oheMastMatrices.forEach((m, idx) => mastInst.setMatrixAt(idx, m));
    mastInst.instanceMatrix.needsUpdate = true;
    mastInst.computeBoundingSphere();
    worldGroup.add(mastInst);
  }

  // 6. Player's Own House ("আপন ঘর") right in Mahanagar Metro near starting plaza
  const [hx, hz] = PLAYER_HOUSE_POS;
  const hy = groundHeightAt(hx, hz);
  const playerHouse = buildPlayerHouse(textures);
  playerHouse.position.set(hx, hy, hz);
  playerHouse.rotation.y = -Math.PI / 2.2;
  worldGroup.add(playerHouse);
  const playerHouseDoorPos = new THREE.Vector3(hx - 3.2, hy, hz + 0.5);

  // 7. ALL 11 Indian Railway Stations + Prominent TICKET COUNTERS
  const platMat = new THREE.MeshStandardMaterial({
    map: textures.platform,
    bumpMap: textures.platBump,
    bumpScale: 0.06,
    roughness: 0.72,
    metalness: 0.05,
  });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.42, metalness: 0.35 });
  const pillarMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.35, metalness: 0.75 });
  const benchMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.6 });
  const tcSignMat = new THREE.MeshStandardMaterial({
    map: textures.ticketCounterSign,
    roughness: 0.35,
    emissive: 0xfacc15,
    emissiveIntensity: 0.18,
  });

  STATIONS.forEach((sc) => {
    const baseY = groundHeightAt(sc.x, sc.z);
    const stGroup = new THREE.Group();
    stGroup.position.set(sc.x, baseY, sc.z);

    const plat = new THREE.Mesh(new THREE.BoxGeometry(sc.length, 0.76, sc.width), platMat);
    plat.position.y = 0.38;
    plat.receiveShadow = true;
    plat.castShadow = true;
    stGroup.add(plat);

    const canopy = new THREE.Mesh(new THREE.BoxGeometry(sc.length * 0.68, 0.18, sc.width * 0.92), roofMat);
    canopy.position.y = 4.3;
    canopy.castShadow = true;
    stGroup.add(canopy);

    for (let px = -sc.length * 0.28; px <= sc.length * 0.28; px += 9) {
      const pil = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 3.6, 8), pillarMat);
      pil.position.set(px, 2.5, 0);
      stGroup.add(pil);

      // Platform Passenger Bench
      const bench = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.45, 0.6), benchMat);
      bench.position.set(px + 2.5, 0.95, 0);
      stGroup.add(bench);
    }

    const boardTex = createStationBoardTexture(sc.name, sc.bengaliTag, sc.code, maxAniso);
    textures.signBoards.set(sc.id, boardTex);
    const boardMat = new THREE.MeshStandardMaterial({ map: boardTex, roughness: 0.35 });

    for (const bx of [-sc.length * 0.38, sc.length * 0.38]) {
      const boardFrame = new THREE.Mesh(new THREE.BoxGeometry(4.8, 1.75, 0.18), boardMat);
      boardFrame.position.set(bx, 2.6, 0);
      stGroup.add(boardFrame);

      for (const postX of [-1.7, 1.7]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 2.2, 6), pillarMat);
        post.position.set(bx + postX, 1.5, 0);
        stGroup.add(post);
      }
    }

    // Prominent Indian Railways TICKET COUNTER Booth at every station
    const boothY = groundHeightAt(sc.boothX, sc.boothZ);
    const booth = new THREE.Group();
    booth.position.set(sc.boothX, boothY, sc.boothZ);

    const kioskBody = new THREE.Mesh(
      new THREE.BoxGeometry(5.2, 3.2, 3.6),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.65 })
    );
    kioskBody.position.y = 1.6;
    kioskBody.castShadow = true;
    booth.add(kioskBody);

    const kioskRoof = new THREE.Mesh(new THREE.BoxGeometry(6.0, 0.35, 4.4), roofMat);
    kioskRoof.position.y = 3.35;
    booth.add(kioskRoof);

    for (const sz of [1.88, -1.88]) {
      const ticketSign = new THREE.Mesh(new THREE.BoxGeometry(4.8, 1.1, 0.16), tcSignMat);
      ticketSign.position.set(0, 2.7, sz);
      if (sz < 0) ticketSign.rotation.y = Math.PI;
      booth.add(ticketSign);
    }

    const counterWin = new THREE.Mesh(
      new THREE.BoxGeometry(2.6, 1.1, 0.18),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.2 })
    );
    counterWin.position.set(0, 1.45, 1.82);
    booth.add(counterWin);

    const desk = new THREE.Mesh(
      new THREE.BoxGeometry(3.0, 0.14, 0.7),
      new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.6 })
    );
    desk.position.set(0, 0.95, 2.05);
    booth.add(desk);

    worldGroup.add(booth);
    ticketCounters.push({ cityId: sc.cityId, pos: new THREE.Vector3(sc.boothX, boothY, sc.boothZ + 2.2) });
    worldGroup.add(stGroup);
  });

  // 8. Landmarks & Buildings across all 5 Distant Cities
  const modernBuildingMat = new THREE.MeshPhysicalMaterial({
    map: textures.buildingModern,
    roughness: 0.25,
    metalness: 0.35,
    clearcoat: 0.65,
    clearcoatRoughness: 0.2,
  });
  const brickBuildingMat = new THREE.MeshStandardMaterial({
    map: textures.buildingBrick,
    bumpMap: textures.brickBump,
    bumpScale: 0.12,
    roughness: 0.78,
  });
  const nightWindowMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.25,
    roughness: 0.3,
  });
  windowGlowMats.push(nightWindowMat);

  // 8A. Metro Skyscrapers with Roof Parapets, Chillers, Spires & Lobby Canopies
  const metroTowers: Array<[number, number, number, number, number]> = [
    [-28, 6, 10, 26, 10],
    [-28, 26, 9, 20, 9],
    [32, -4, 11, 30, 11],
    [32, 26, 9, 22, 9],
    [0, 34, 14, 24, 10],
    [40, 14, 9, 17, 9],
  ];
  const beaconMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xef4444,
    emissiveIntensity: 1.8,
  });
  const metalTrimMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.3, metalness: 0.8 });

  for (const [bx, bz, w, h, d] of metroTowers) {
    const by = groundHeightAt(bx, bz);
    const tower = new THREE.Group();
    tower.position.set(bx, by, bz);

    const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), modernBuildingMat);
    body.position.y = h / 2;
    body.castShadow = true;
    body.receiveShadow = true;
    tower.add(body);

    const crown = new THREE.Mesh(
      new THREE.BoxGeometry(w * 0.78, 1.8, d * 0.78),
      new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.35, emissive: 0xf97316, emissiveIntensity: 0.22 })
    );
    crown.position.y = h + 0.9;
    tower.add(crown);

    const parapet = new THREE.Mesh(new THREE.BoxGeometry(w + 0.4, 0.55, d + 0.4), metalTrimMat);
    parapet.position.y = h + 0.15;
    tower.add(parapet);

    const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.14, 4.2, 6), metalTrimMat);
    spire.position.y = h + 3.8;
    tower.add(spire);

    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 8), beaconMat);
    beacon.position.y = h + 6.0;
    tower.add(beacon);

    const canopy = new THREE.Mesh(new THREE.BoxGeometry(w * 0.6, 0.25, 2.6), metalTrimMat);
    canopy.position.set(0, 3.2, -d * 0.5 - 1.1);
    tower.add(canopy);

    worldGroup.add(tower);
  }

  // Mahanagar Grand Heritage Terminus Portico & Dome beside Metro Plaza
  const terminus = new THREE.Group();
  terminus.position.set(-14, groundHeightAt(-14, -4), -4);
  const termMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.68 });
  const sandstoneMat = new THREE.MeshStandardMaterial({ color: 0xfde68a, roughness: 0.62 });
  const termWing = new THREE.Mesh(new THREE.BoxGeometry(16, 6.4, 4.6), termMat);
  termWing.position.y = 3.2;
  termWing.castShadow = true;
  termWing.receiveShadow = true;
  terminus.add(termWing);
  const termCornice = new THREE.Mesh(new THREE.BoxGeometry(16.6, 0.5, 5.0), sandstoneMat);
  termCornice.position.y = 6.5;
  terminus.add(termCornice);
  const termDome = new THREE.Mesh(new THREE.SphereGeometry(2.6, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.5), sandstoneMat);
  termDome.position.y = 6.7;
  termDome.castShadow = true;
  terminus.add(termDome);
  const termFinial = new THREE.Mesh(new THREE.ConeGeometry(0.25, 1.4, 8), beaconMat);
  termFinial.position.y = 9.8;
  terminus.add(termFinial);
  worldGroup.add(terminus);

  // Metro Clock Tower & Terminus Foot Overbridge
  const clockTower = new THREE.Group();
  clockTower.position.set(-10, groundHeightAt(-10, 22), 22);
  const ctBase = new THREE.Mesh(
    new THREE.BoxGeometry(3.4, 2.0, 3.4),
    new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.72 })
  );
  ctBase.position.y = 1.0;
  ctBase.castShadow = true;
  clockTower.add(ctBase);
  const ctShaft = new THREE.Mesh(
    new THREE.BoxGeometry(2.2, 8.5, 2.2),
    new THREE.MeshStandardMaterial({ color: 0xfde68a, roughness: 0.65 })
  );
  ctShaft.position.y = 6.2;
  ctShaft.castShadow = true;
  clockTower.add(ctShaft);
  const ctClockMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xfef08a,
    emissiveIntensity: 0.45,
  });
  for (const [cx, cz, ry] of [
    [0, 1.15, 0],
    [0, -1.15, Math.PI],
    [1.15, 0, Math.PI / 2],
    [-1.15, 0, -Math.PI / 2],
  ]) {
    const face = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.65, 0.08, 16), ctClockMat);
    face.rotation.x = Math.PI / 2;
    face.rotation.z = ry;
    face.position.set(cx, 8.8, cz);
    clockTower.add(face);
  }
  const ctSpire = new THREE.Mesh(
    new THREE.ConeGeometry(1.6, 2.8, 4),
    new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.5 })
  );
  ctSpire.rotation.y = Math.PI / 4;
  ctSpire.position.y = 11.8;
  clockTower.add(ctSpire);
  worldGroup.add(clockTower);

  // Mahanagar Terminus Foot Overbridge (FOB) spanning the tracks
  const fobMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45, metalness: 0.7 });
  const fobDeck = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.25, 28), fobMat);
  fobDeck.position.set(16, 5.6, -28);
  fobDeck.castShadow = true;
  worldGroup.add(fobDeck);
  const fobRoof = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.16, 28), roofMat);
  fobRoof.position.set(16, 7.8, -28);
  worldGroup.add(fobRoof);
  for (const fz of [-14.5, -28, -41.5]) {
    for (const fx of [14.6, 17.4]) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 5.8, 8), pillarMat);
      col.position.set(fx, 2.9, fz);
      worldGroup.add(col);
    }
  }

  // Chai Tapri (Tea Stall) near Metro Plaza
  const chaiStall = new THREE.Group();
  chaiStall.position.set(-16, groundHeightAt(-16, 8), 8);
  const stallBase = new THREE.Mesh(
    new THREE.BoxGeometry(3.2, 2.4, 2.4),
    new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.75 })
  );
  stallBase.position.y = 1.2;
  stallBase.castShadow = true;
  chaiStall.add(stallBase);
  const stallAwning = new THREE.Mesh(
    new THREE.BoxGeometry(3.8, 0.16, 3.0),
    new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.65 })
  );
  stallAwning.position.y = 2.55;
  chaiStall.add(stallAwning);
  worldGroup.add(chaiStall);

  // 8B. Rural Village (Khetpur at [-190, -145])
  const mudWallMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.92 });
  const terracottaMat = new THREE.MeshStandardMaterial({ color: 0xc2410c, roughness: 0.85 });
  for (const [vx, vz] of [
    [-176, -134],
    [-204, -134],
    [-176, -152],
    [-204, -152],
    [-190, -120],
    [-202, -74],
  ]) {
    const hy = groundHeightAt(vx, vz);
    const hut = new THREE.Group();
    hut.position.set(vx, hy, vz);
    const walls = new THREE.Mesh(new THREE.BoxGeometry(5.2, 2.9, 4.8), mudWallMat);
    walls.position.y = 1.45;
    walls.castShadow = true;
    hut.add(walls);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(4.2, 2.3, 4), terracottaMat);
    roof.rotation.y = Math.PI / 4;
    roof.position.y = 3.95;
    roof.castShadow = true;
    hut.add(roof);
    worldGroup.add(hut);
  }

  // 8C. Hill Station (Pahadpur at [195, -175])
  const hillRoofMat = new THREE.MeshStandardMaterial({ color: 0x0369a1, roughness: 0.55 });
  for (const [cx, cz] of [
    [178, -166],
    [212, -166],
    [180, -146],
    [210, -146],
    [164, -112],
  ]) {
    const cy = groundHeightAt(cx, cz);
    const cot = new THREE.Group();
    cot.position.set(cx, cy, cz);
    const body = new THREE.Mesh(new THREE.BoxGeometry(5.8, 4.0, 5.0), brickBuildingMat);
    body.position.y = 2.0;
    body.castShadow = true;
    cot.add(body);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(4.9, 2.6, 4), hillRoofMat);
    roof.rotation.y = Math.PI / 4;
    roof.position.y = 5.2;
    roof.castShadow = true;
    cot.add(roof);
    worldGroup.add(cot);
  }

  // 8D. Industrial Zone (Udyog Nagar at [-190, 175])
  const factoryMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.65, metalness: 0.45 });
  const siloMat = new THREE.MeshStandardMaterial({ color: 0xd1d5db, roughness: 0.35, metalness: 0.75 });
  const stackMat = new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.75 });
  for (const [fx, fz] of [
    [-212, 186],
    [-168, 192],
  ]) {
    const fy = groundHeightAt(fx, fz);
    const fac = new THREE.Group();
    fac.position.set(fx, fy, fz);
    const hall = new THREE.Mesh(new THREE.BoxGeometry(15, 8.5, 13), factoryMat);
    hall.position.y = 4.25;
    hall.castShadow = true;
    fac.add(hall);
    for (const sx of [-4, 4]) {
      const chimney = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 1.25, 18, 12), stackMat);
      chimney.position.set(sx, 9, -3.5);
      chimney.castShadow = true;
      fac.add(chimney);
    }
    worldGroup.add(fac);
  }
  for (let s = 0; s < 3; s++) {
    const sx = -205 + s * 8.0;
    const sz = 208;
    const silo = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.6, 12, 16), siloMat);
    silo.position.set(sx, groundHeightAt(sx, sz) + 6.0, sz);
    silo.castShadow = true;
    worldGroup.add(silo);
  }

  // 8E. Coastal Town (Samudrapur at [190, 175]) + Sea Lighthouse
  const lhX = 224;
  const lhZ = 198;
  const lhY = Math.max(0, groundHeightAt(lhX, lhZ));
  const lighthouse = new THREE.Group();
  lighthouse.position.set(lhX, lhY, lhZ);
  const lhTower = new THREE.Mesh(
    new THREE.CylinderGeometry(1.4, 2.2, 20, 16),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.5 })
  );
  lhTower.position.y = 10.0;
  lhTower.castShadow = true;
  lighthouse.add(lhTower);
  const lhBand = new THREE.Mesh(
    new THREE.CylinderGeometry(1.75, 2.0, 4.5, 16),
    new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.5 })
  );
  lhBand.position.y = 10.5;
  lighthouse.add(lhBand);
  const lhBeacon = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, 2.0, 12), nightWindowMat);
  lhBeacon.position.y = 21.0;
  lighthouse.add(lhBeacon);
  worldGroup.add(lighthouse);

  const villaColors = [0xfef08a, 0xbae6fd, 0xfecdd3, 0xa7f3d0];
  [
    [182, 198],
    [206, 202],
    [208, 174],
    [52, 198],
  ].forEach(([vx, vz], idx) => {
    const vy = groundHeightAt(vx, vz);
    const villa = new THREE.Group();
    villa.position.set(vx, vy, vz);
    const vBody = new THREE.Mesh(
      new THREE.BoxGeometry(6.2, 3.8, 5.4),
      new THREE.MeshStandardMaterial({ color: villaColors[idx % villaColors.length], roughness: 0.72 })
    );
    vBody.position.y = 1.9;
    vBody.castShadow = true;
    villa.add(vBody);
    const vRoof = new THREE.Mesh(new THREE.ConeGeometry(4.8, 2.0, 4), terracottaMat);
    vRoof.rotation.y = Math.PI / 4;
    vRoof.position.y = 4.8;
    villa.add(vRoof);
    worldGroup.add(villa);
  });

  // 9. Instanced Multi-Species Foliage (Broadleaf Village Trees, Layered Hill Pines & Coastal Palms)
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c4033, roughness: 0.9 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.82 });

  // 9A. Village & Riverbank Broadleaf Mango/Banyan Trees
  const broadleafList: Array<{ x: number; y: number; z: number; scale: number; tint: number }> = [];
  for (let i = 0; i < 42; i++) {
    const ang = (i / 42) * Math.PI * 2;
    const rad = 26 + (i % 4) * 10;
    const tx = -190 + Math.cos(ang) * rad;
    const tz = -145 + Math.sin(ang) * rad;
    const ty = terrainHeightAt(tx, tz);
    if (ty > 0) broadleafList.push({ x: tx, y: ty, z: tz, scale: 0.9 + (i % 3) * 0.22, tint: 0x15803d });
  }
  const trunkGeo = new THREE.CylinderGeometry(0.24, 0.38, 3.2, 8);
  trunkGeo.translate(0, 1.6, 0);
  const crownGeo = new THREE.DodecahedronGeometry(2.15, 1);
  crownGeo.scale(1.18, 0.95, 1.18);
  crownGeo.translate(0, 4.2, 0);
  const crownUpperGeo = new THREE.DodecahedronGeometry(1.55, 1);
  crownUpperGeo.translate(0.5, 5.4, 0.3);

  const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, broadleafList.length);
  const crownInst = new THREE.InstancedMesh(crownGeo, leafMat, broadleafList.length);
  const crownUpperInst = new THREE.InstancedMesh(crownUpperGeo, leafMat, broadleafList.length);
  const cTmp = new THREE.Color();

  broadleafList.forEach((tr, idx) => {
    dummy.position.set(tr.x, tr.y, tr.z);
    dummy.rotation.set(0, idx * 1.1, 0);
    dummy.scale.setScalar(tr.scale);
    dummy.updateMatrix();
    trunkInst.setMatrixAt(idx, dummy.matrix);
    crownInst.setMatrixAt(idx, dummy.matrix);
    crownUpperInst.setMatrixAt(idx, dummy.matrix);
    cTmp.setHex(tr.tint);
    crownInst.setColorAt(idx, cTmp);
    crownUpperInst.setColorAt(idx, cTmp.clone().offsetHSL(0.01, 0.04, 0.05));
  });
  [trunkInst, crownInst, crownUpperInst].forEach((m) => {
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
    m.computeBoundingSphere();
    m.castShadow = true;
  });
  worldGroup.add(trunkInst, crownInst, crownUpperInst);

  // 9B. Pahadpur Himalayan Multi-Tier Pine Trees
  const pineList: Array<{ x: number; y: number; z: number; scale: number; tint: number }> = [];
  for (let i = 0; i < 56; i++) {
    const ang = i * 2.39996;
    const rad = 24 + (i % 5) * 11;
    const tx = 195 + Math.cos(ang) * rad;
    const tz = -175 + Math.sin(ang) * rad;
    const ty = terrainHeightAt(tx, tz);
    if (ty > 1.5) pineList.push({ x: tx, y: ty, z: tz, scale: 0.95 + (i % 4) * 0.22, tint: 0x14532d });
  }
  const pTrunkGeo = new THREE.CylinderGeometry(0.18, 0.3, 3.0, 8);
  pTrunkGeo.translate(0, 1.5, 0);
  const pCone1 = new THREE.ConeGeometry(2.1, 3.2, 8);
  pCone1.translate(0, 3.8, 0);
  const pCone2 = new THREE.ConeGeometry(1.5, 2.8, 8);
  pCone2.translate(0, 5.5, 0);
  const pTrunkInst = new THREE.InstancedMesh(pTrunkGeo, trunkMat, pineList.length);
  const pCone1Inst = new THREE.InstancedMesh(pCone1, leafMat, pineList.length);
  const pCone2Inst = new THREE.InstancedMesh(pCone2, leafMat, pineList.length);

  pineList.forEach((tr, idx) => {
    dummy.position.set(tr.x, tr.y, tr.z);
    dummy.rotation.set(0, idx * 0.7, 0);
    dummy.scale.setScalar(tr.scale);
    dummy.updateMatrix();
    pTrunkInst.setMatrixAt(idx, dummy.matrix);
    pCone1Inst.setMatrixAt(idx, dummy.matrix);
    pCone2Inst.setMatrixAt(idx, dummy.matrix);
    cTmp.setHex(tr.tint);
    pCone1Inst.setColorAt(idx, cTmp);
    pCone2Inst.setColorAt(idx, cTmp.clone().offsetHSL(0, 0, 0.04));
  });
  [pTrunkInst, pCone1Inst, pCone2Inst].forEach((m) => {
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
    m.computeBoundingSphere();
    m.castShadow = true;
  });
  worldGroup.add(pTrunkInst, pCone1Inst, pCone2Inst);

  // 9C. Samudrapur Coastal Coconut Palm Trees
  const palmMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.72, side: THREE.DoubleSide });
  for (let i = 0; i < 22; i++) {
    const tx = 166 + (i % 4) * 14 + (i % 2) * 3;
    const tz = 178 + Math.floor(i / 4) * 10;
    const ty = terrainHeightAt(tx, tz);
    if (ty > -0.15) {
      const palm = new THREE.Group();
      palm.position.set(tx, ty, tz);
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.28, 6.2, 7), trunkMat);
      trunk.position.y = 3.1;
      trunk.rotation.z = (i % 2 === 0 ? 1 : -1) * 0.08;
      trunk.castShadow = true;
      palm.add(trunk);
      for (let f = 0; f < 6; f++) {
        const frond = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.08, 3.0), palmMat);
        const fa = (f / 6) * Math.PI * 2;
        frond.position.set(Math.sin(fa) * 1.15, 6.0, Math.cos(fa) * 1.15);
        frond.rotation.y = fa;
        frond.rotation.x = 0.28;
        frond.castShadow = true;
        palm.add(frond);
      }
      worldGroup.add(palm);
    }
  }

  // Streetlamps across Metro + 4 outer cities + Station plazas
  const lampPostGeo = new THREE.CylinderGeometry(0.1, 0.14, 5.2, 6);
  lampPostGeo.translate(0, 2.6, 0);
  const lampBulbGeo = new THREE.SphereGeometry(0.3, 8, 8);
  lampBulbGeo.translate(0, 5.3, 0);

  const lampCoords: Array<[number, number]> = [];
  for (let x = -28; x <= 28; x += 28) {
    lampCoords.push([x, -7], [x, 18]);
  }
  CITIES.slice(1).forEach((city) => {
    lampCoords.push([city.center[0] - 12, city.center[1] + 6]);
    lampCoords.push([city.center[0] + 12, city.center[1] + 6]);
  });

  const postInst = new THREE.InstancedMesh(lampPostGeo, mastMat, lampCoords.length);
  const bulbInst = new THREE.InstancedMesh(lampBulbGeo, lampBulbMat, lampCoords.length);
  lampCoords.forEach(([lx, lz], idx) => {
    dummy.position.set(lx, groundHeightAt(lx, lz), lz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    postInst.setMatrixAt(idx, dummy.matrix);
    bulbInst.setMatrixAt(idx, dummy.matrix);
  });
  postInst.instanceMatrix.needsUpdate = true;
  bulbInst.instanceMatrix.needsUpdate = true;
  postInst.computeBoundingSphere();
  bulbInst.computeBoundingSphere();
  worldGroup.add(postInst, bulbInst);

  return {
    waterMesh,
    skyTopMat,
    sunDisc,
    cloudsGroup,
    ticketCounters,
    playerHouseDoorPos,
    streetLightMats,
    windowGlowMats,
  };
}
