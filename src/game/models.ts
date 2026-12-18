import * as THREE from 'three';
import { TRAIN_SPECS } from './worldData';
import { TrainId, VehicleType } from './types';
import { TextureBundle } from './textures';

export interface ArticulatedCharacter {
  group: THREE.Group;
  leftArm: THREE.Mesh;
  rightArm: THREE.Mesh;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
  head: THREE.Group;
}

export type CharacterRole = 'player' | 'passenger' | 'tte' | 'rpf' | 'npc';

/**
 * Builds an articulated 3D character with bottom-center pivot at y=0 and an expressive 3D face.
 * Varied clothing, skin tones, and role-specific Indian uniforms (TTE black coat/red tie, RPF khaki).
 */
export function createCharacter(
  role: CharacterRole,
  variant = 0,
  faceTex?: THREE.CanvasTexture
): ArticulatedCharacter {
  const group = new THREE.Group();

  const skinPalette = [0x8d5524, 0xc68642, 0xa5694f, 0x6f4222];
  const shirtPalette = [0x2563eb, 0xea580c, 0x16a34a, 0xd97706, 0x9333ea, 0xe11d48, 0x0d9488];
  const pantPalette = [0x1e293b, 0x334155, 0x475569, 0x3f2e21];

  const skinColor = skinPalette[variant % skinPalette.length];
  let torsoColor = shirtPalette[variant % shirtPalette.length];
  let legColor = pantPalette[variant % pantPalette.length];

  if (role === 'player') {
    torsoColor = 0xf97316; // vibrant saffron-orange jacket over dark jeans
    legColor = 0x1e293b;
  } else if (role === 'tte') {
    torsoColor = 0x111827; // Iconic TTE Black Coat
    legColor = 0x0f172a;
  } else if (role === 'rpf') {
    torsoColor = 0xa17c47; // Indian RPF Khaki Uniform
    legColor = 0x856436;
  }

  const skinMat = new THREE.MeshStandardMaterial({ color: skinColor, roughness: 0.65, metalness: 0.04 });
  const torsoMat = new THREE.MeshStandardMaterial({ color: torsoColor, roughness: 0.62, metalness: 0.08 });
  const legMat = new THREE.MeshStandardMaterial({ color: legColor, roughness: 0.82, metalness: 0.04 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.35, metalness: 0.25 });

  // Rounded athletic torso + shoulder cap
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.18, 0.34, 6, 12), torsoMat);
  torso.scale.set(1.22, 1, 0.78);
  torso.position.y = 1.07;
  torso.castShadow = true;
  torso.receiveShadow = true;
  group.add(torso);

  // Neck
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.075, 0.14, 10), skinMat);
  neck.position.y = 1.36;
  group.add(neck);

  // Role details on torso
  if (role === 'tte') {
    const shirt = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 0.32, 0.27),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.55 })
    );
    shirt.position.set(0, 1.15, 0.02);
    group.add(shirt);

    const tie = new THREE.Mesh(
      new THREE.BoxGeometry(0.055, 0.28, 0.28),
      new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.45 })
    );
    tie.position.set(0, 1.12, 0.025);
    group.add(tie);

    const badge = new THREE.Mesh(
      new THREE.BoxGeometry(0.1, 0.04, 0.28),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.9, roughness: 0.2 })
    );
    badge.position.set(0.13, 1.22, 0.02);
    group.add(badge);
  } else if (role === 'rpf') {
    const belt = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22, 0.22, 0.07, 12),
      new THREE.MeshStandardMaterial({ color: 0x3b2314, roughness: 0.4, metalness: 0.25 })
    );
    belt.scale.set(1.06, 1, 0.72);
    belt.position.set(0, 0.84, 0);
    group.add(belt);
  }

  // Head group with crisp UV face (+Z front) & ears
  const head = new THREE.Group();
  head.position.set(0, 1.54, 0);

  const headGeo = new THREE.BoxGeometry(0.32, 0.32, 0.32);
  let headMat: THREE.Material | THREE.Material[] = skinMat;
  if (faceTex) {
    const faceMat = new THREE.MeshStandardMaterial({ map: faceTex, roughness: 0.58, metalness: 0.04 });
    headMat = [skinMat, skinMat, skinMat, skinMat, faceMat, skinMat];
  }
  const cranium = new THREE.Mesh(headGeo, headMat);
  cranium.castShadow = true;
  head.add(cranium);

  // Ears & 3D nose bridge
  const earGeo = new THREE.SphereGeometry(0.05, 8, 8);
  for (const ex of [-0.165, 0.165]) {
    const ear = new THREE.Mesh(earGeo, skinMat);
    ear.position.set(ex, 0, -0.01);
    head.add(ear);
  }
  const nose = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.065, 0.045), skinMat);
  nose.position.set(0, -0.01, 0.168);
  head.add(nose);

  const hair = new THREE.Mesh(
    new THREE.BoxGeometry(0.34, 0.11, 0.34),
    new THREE.MeshStandardMaterial({ color: 0x171717, roughness: 0.88 })
  );
  hair.position.y = 0.145;
  head.add(hair);

  if (role === 'rpf') {
    const cap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.19, 0.17, 0.1, 14),
      new THREE.MeshStandardMaterial({ color: 0x713f12, roughness: 0.65 })
    );
    cap.position.y = 0.21;
    head.add(cap);
    const visor = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.03, 0.15),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.25, metalness: 0.3 })
    );
    visor.position.set(0, 0.17, 0.16);
    head.add(visor);
  }
  group.add(head);

  // Smooth Capsule Arms
  const armGeo = new THREE.CapsuleGeometry(0.062, 0.38, 5, 10);
  armGeo.translate(0, -0.22, 0);
  const leftArm = new THREE.Mesh(armGeo, torsoMat);
  leftArm.position.set(-0.3, 1.28, 0);
  leftArm.castShadow = true;
  group.add(leftArm);

  const rightArm = new THREE.Mesh(armGeo, torsoMat);
  rightArm.position.set(0.3, 1.28, 0);
  rightArm.castShadow = true;
  group.add(rightArm);

  const handGeo = new THREE.SphereGeometry(0.058, 8, 8);
  const lHand = new THREE.Mesh(handGeo, skinMat);
  lHand.position.set(0, -0.45, 0);
  leftArm.add(lHand);
  const rHand = new THREE.Mesh(handGeo, skinMat);
  rHand.position.set(0, -0.45, 0);
  rightArm.add(rHand);

  if (role === 'tte') {
    const clipboard = new THREE.Mesh(
      new THREE.BoxGeometry(0.22, 0.03, 0.3),
      new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.65 })
    );
    clipboard.position.set(0, -0.46, 0.13);
    rightArm.add(clipboard);
  } else if (role === 'rpf') {
    const baton = new THREE.Mesh(
      new THREE.CylinderGeometry(0.024, 0.024, 0.68, 10),
      new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.45 })
    );
    baton.rotation.x = Math.PI / 2.6;
    baton.position.set(0, -0.46, 0.25);
    rightArm.add(baton);
  }

  // Smooth Capsule Legs
  const legGeo = new THREE.CapsuleGeometry(0.082, 0.5, 5, 10);
  legGeo.translate(0, -0.34, 0);
  const leftLeg = new THREE.Mesh(legGeo, legMat);
  leftLeg.position.set(-0.12, 0.77, 0);
  leftLeg.castShadow = true;
  group.add(leftLeg);

  const rightLeg = new THREE.Mesh(legGeo, legMat);
  rightLeg.position.set(0.12, 0.77, 0);
  rightLeg.castShadow = true;
  group.add(rightLeg);

  const shoeGeo = new THREE.BoxGeometry(0.18, 0.1, 0.27);
  const lShoe = new THREE.Mesh(shoeGeo, shoeMat);
  lShoe.position.set(0, -0.71, 0.03);
  leftLeg.add(lShoe);
  const rShoe = new THREE.Mesh(shoeGeo, shoeMat);
  rShoe.position.set(0, -0.71, 0.03);
  rightLeg.add(rShoe);

  return { group, leftArm, rightArm, leftLeg, rightLeg, head };
}

/**
 * Builds the Player's Own Detailed Indian Bungalow ("APNA GHAR") with compound wall, balcony, tank, and porch lamps.
 */
export function buildPlayerHouse(textures: TextureBundle): THREE.Group {
  const house = new THREE.Group();

  const wallMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.72 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.6 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.65 });
  const doorMat = new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.5 });
  const winGlowMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.55,
    roughness: 0.2,
  });

  // Raised stone plinth
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(10.8, 0.36, 9.4), trimMat);
  plinth.position.y = 0.18;
  plinth.receiveShadow = true;
  house.add(plinth);

  // Main living block with brick/window texture on side walls
  const mainBody = new THREE.Mesh(new THREE.BoxGeometry(9.6, 4.4, 7.6), wallMat);
  mainBody.position.set(0, 2.55, -0.4);
  mainBody.castShadow = true;
  mainBody.receiveShadow = true;
  house.add(mainBody);

  // Upper cornice trim
  const cornice = new THREE.Mesh(new THREE.BoxGeometry(10.1, 0.24, 8.1), trimMat);
  cornice.position.set(0, 4.78, -0.4);
  house.add(cornice);

  // Sloped terracotta roof
  const roof = new THREE.Mesh(new THREE.ConeGeometry(7.7, 2.6, 4), roofMat);
  roof.rotation.y = Math.PI / 4;
  roof.position.set(0, 6.1, -0.4);
  roof.castShadow = true;
  house.add(roof);

  // Authentic rooftop black water tank
  const tank = new THREE.Mesh(
    new THREE.CylinderGeometry(0.65, 0.65, 1.15, 14),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.5 })
  );
  tank.position.set(2.8, 5.45, -2.5);
  tank.castShadow = true;
  house.add(tank);

  // Front veranda overhang & decorative pillars
  const verandaRoof = new THREE.Mesh(new THREE.BoxGeometry(9.9, 0.26, 2.6), trimMat);
  verandaRoof.position.set(0, 3.3, 4.0);
  verandaRoof.castShadow = true;
  house.add(verandaRoof);

  for (const px of [-4.2, -1.5, 1.5, 4.2]) {
    const pil = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.19, 3.0, 12), wallMat);
    pil.position.set(px, 1.8, 4.8);
    pil.castShadow = true;
    house.add(pil);
  }

  // Front Wooden Door + Brass Handle + Porch Lamp
  const door = new THREE.Mesh(new THREE.BoxGeometry(1.5, 2.4, 0.16), doorMat);
  door.position.set(0, 1.55, 3.42);
  house.add(door);

  const porchLamp = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 10), winGlowMat);
  porchLamp.position.set(0, 3.05, 4.85);
  house.add(porchLamp);

  // Glowing Front Windows with recessed dark frames
  for (const wx of [-2.8, 2.8]) {
    const frame = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.45, 0.12), doorMat);
    frame.position.set(wx, 2.1, 3.4);
    house.add(frame);
    const win = new THREE.Mesh(new THREE.BoxGeometry(1.55, 1.2, 0.16), winGlowMat);
    win.position.set(wx, 2.1, 3.43);
    house.add(win);
  }

  // Bold "APNA GHAR · YOUR HOUSE" nameplate above veranda
  const sign = new THREE.Mesh(
    new THREE.BoxGeometry(4.8, 1.35, 0.18),
    new THREE.MeshStandardMaterial({ map: textures.houseSign, roughness: 0.35 })
  );
  sign.position.set(0, 4.15, 3.55);
  house.add(sign);

  // Compound Wall Posts & Paved Driveway beside house
  const drive = new THREE.Mesh(
    new THREE.BoxGeometry(4.4, 0.08, 10.2),
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.78 })
  );
  drive.position.set(-7.3, 0.04, 0.6);
  drive.receiveShadow = true;
  house.add(drive);

  for (const gx of [-5.2, 5.2]) {
    const gatePost = new THREE.Mesh(new THREE.BoxGeometry(0.55, 1.6, 0.55), wallMat);
    gatePost.position.set(gx, 0.8, 5.5);
    gatePost.castShadow = true;
    house.add(gatePost);
    const gOrb = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 10), winGlowMat);
    gOrb.position.set(gx, 1.78, 5.5);
    house.add(gOrb);
  }

  return house;
}

export function animateCharacter(char: ArticulatedCharacter, speed: number, time: number) {
  if (speed > 0.35) {
    const freq = Math.min(14, 6 + speed * 0.9);
    const amp = Math.min(0.85, 0.35 + speed * 0.05);
    const swing = Math.sin(time * freq) * amp;
    char.leftLeg.rotation.x = swing;
    char.rightLeg.rotation.x = -swing;
    char.leftArm.rotation.x = -swing * 0.85;
    char.rightArm.rotation.x = swing * 0.85;
  } else {
    char.leftLeg.rotation.x *= 0.82;
    char.rightLeg.rotation.x *= 0.82;
    char.leftArm.rotation.x *= 0.82;
    char.rightArm.rotation.x *= 0.82;
  }
}

export interface TrainAssembly {
  id: TrainId;
  locoGroup: THREE.Group;
  coachGroups: THREE.Group[];
  headlightSpot: THREE.SpotLight | null;
  headlightMat: THREE.MeshStandardMaterial;
  interiorLightMats: THREE.MeshStandardMaterial[];
  steamEmitterLocalPos: THREE.Vector3 | null;
}

function buildBogie(width: number, zOffset: number): THREE.Group {
  const bogie = new THREE.Group();
  bogie.position.set(0, 0.35, zOffset);
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.55, metalness: 0.7 });
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.25, metalness: 0.9 });

  const frame = new THREE.Mesh(new THREE.BoxGeometry(width * 0.78, 0.24, 2.2), frameMat);
  bogie.add(frame);

  const wheelGeo = new THREE.CylinderGeometry(0.36, 0.36, 0.14, 16);
  wheelGeo.rotateZ(Math.PI / 2);
  for (const wz of [-0.75, 0.75]) {
    for (const wx of [-0.82, 0.82]) {
      const w = new THREE.Mesh(wheelGeo, wheelMat);
      w.position.set(wx, -0.02, wz);
      bogie.add(w);
    }
  }
  return bogie;
}

/**
 * Builds one of the 5 playable and rideable Indian trains:
 * 1 detailed Locomotive + 3 walkable Coaches (or Cargo Flatcars + Guard Brake Van for Goods).
 */
export function buildTrainAssembly(trainId: TrainId, textures: TextureBundle): TrainAssembly {
  const spec = TRAIN_SPECS[trainId];
  const locoGroup = new THREE.Group();

  const bodyMat = new THREE.MeshStandardMaterial({
    color: spec.primaryColor,
    roughness: 0.35,
    metalness: 0.45,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: spec.secondaryColor,
    roughness: 0.4,
    metalness: 0.35,
  });
  const darkMetal = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.45,
    metalness: 0.8,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    roughness: 0.22,
    metalness: 0.92,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0f172a,
    roughness: 0.1,
    metalness: 0.2,
    transparent: true,
    opacity: 0.65,
  });
  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xfef08a,
    emissiveIntensity: 0.8,
    roughness: 0.2,
  });

  const L = spec.coachLength;
  const W = spec.coachWidth;
  const H = spec.coachHeight;

  // Underframe & Bogies
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(W * 0.96, 0.36, L), darkMetal);
  chassis.position.y = 0.64;
  chassis.castShadow = true;
  locoGroup.add(chassis);
  locoGroup.add(buildBogie(W, -L * 0.32));
  locoGroup.add(buildBogie(W, L * 0.32));

  let steamEmitterLocalPos: THREE.Vector3 | null = null;

  if (trainId === 'vande-bharat') {
    // Sleek Aerodynamic Vande Bharat Nose via ExtrudeGeometry
    const sideProfile = new THREE.Shape();
    sideProfile.moveTo(-L * 0.5, 0.8);
    sideProfile.lineTo(L * 0.28, 0.8);
    sideProfile.lineTo(L * 0.52, 1.3);
    sideProfile.lineTo(L * 0.36, 2.75);
    sideProfile.lineTo(L * 0.16, 3.6);
    sideProfile.lineTo(-L * 0.5, 3.6);
    sideProfile.closePath();

    const extrudeGeo = new THREE.ExtrudeGeometry(sideProfile, {
      depth: W * 0.94,
      bevelEnabled: true,
      bevelThickness: 0.14,
      bevelSize: 0.1,
      bevelSegments: 3,
    });
    // Extrude is in XY extruded along Z -> rotate so profile is along Z and width along X
    extrudeGeo.translate(0, 0, -(W * 0.94) / 2);
    extrudeGeo.rotateY(-Math.PI / 2);

    const hull = new THREE.Mesh(extrudeGeo, bodyMat);
    hull.castShadow = true;
    hull.receiveShadow = true;
    locoGroup.add(hull);

    // Saffron & Blue Side Stripes
    for (const sx of [-W * 0.49, W * 0.49]) {
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.45, L * 0.85), accentMat);
      stripe.position.set(sx, 1.45, -0.5);
      locoGroup.add(stripe);

      const windowBand = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.78, L * 0.74), glassMat);
      windowBand.position.set(sx, 2.35, -0.8);
      locoGroup.add(windowBand);
    }
    // Panoramic Cab Windshield
    const windshield = new THREE.Mesh(new THREE.BoxGeometry(W * 0.78, 0.72, 0.2), glassMat);
    windshield.position.set(0, 2.35, L * 0.39);
    windshield.rotation.x = -0.52;
    locoGroup.add(windshield);

    // Roof Pantograph
    const panto = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.5, 1.4), darkMetal);
    panto.position.set(0, 3.85, -1.8);
    locoGroup.add(panto);
  } else if (trainId === 'heritage') {
    // Darjeeling / Nilgiri Steam Heritage Locomotive
    const cab = new THREE.Mesh(new THREE.BoxGeometry(W * 0.92, 2.4, 3.6), bodyMat);
    cab.position.set(0, 2.0, -L * 0.28);
    cab.castShadow = true;
    locoGroup.add(cab);

    const cabRoof = new THREE.Mesh(new THREE.BoxGeometry(W * 1.0, 0.2, 3.9), accentMat);
    cabRoof.position.set(0, 3.28, -L * 0.28);
    locoGroup.add(cabRoof);

    // Cylindrical Steam Boiler
    const boiler = new THREE.Mesh(
      new THREE.CylinderGeometry(1.05, 1.05, L * 0.52, 20),
      new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.35, metalness: 0.5 })
    );
    boiler.rotation.x = Math.PI / 2;
    boiler.position.set(0, 2.0, L * 0.14);
    boiler.castShadow = true;
    locoGroup.add(boiler);

    // Brass Boiler Bands
    for (const bz of [-0.5, 1.2, 2.9]) {
      const band = new THREE.Mesh(new THREE.TorusGeometry(1.07, 0.04, 8, 24), brassMat);
      band.position.set(0, 2.0, bz);
      locoGroup.add(band);
    }

    // Tall Chimney Smokestack
    const chimney = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.22, 1.25, 14), darkMetal);
    chimney.position.set(0, 3.45, L * 0.32);
    locoGroup.add(chimney);

    const chimneyRim = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.05, 8, 16), brassMat);
    chimneyRim.rotation.x = Math.PI / 2;
    chimneyRim.position.set(0, 4.05, L * 0.32);
    locoGroup.add(chimneyRim);

    // Red Cowcatcher
    const cowcatcher = new THREE.Mesh(
      new THREE.ConeGeometry(1.3, 1.1, 4),
      new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.5 })
    );
    cowcatcher.rotation.x = Math.PI / 2;
    cowcatcher.rotation.y = Math.PI / 4;
    cowcatcher.position.set(0, 0.9, L * 0.48);
    locoGroup.add(cowcatcher);

    steamEmitterLocalPos = new THREE.Vector3(0, 4.2, L * 0.32);
  } else if (trainId === 'goods') {
    // WDG-4 Heavy Freight Hood Locomotive
    const cab = new THREE.Mesh(new THREE.BoxGeometry(W * 0.92, 2.7, 3.4), bodyMat);
    cab.position.set(0, 2.15, L * 0.25);
    cab.castShadow = true;
    locoGroup.add(cab);

    const longHood = new THREE.Mesh(new THREE.BoxGeometry(W * 0.68, 2.25, L * 0.58), accentMat);
    longHood.position.set(0, 1.92, -L * 0.16);
    longHood.castShadow = true;
    locoGroup.add(longHood);

    const hazardBeam = new THREE.Mesh(
      new THREE.BoxGeometry(W * 0.98, 0.38, 0.35),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.4 })
    );
    hazardBeam.position.set(0, 0.85, L * 0.5);
    locoGroup.add(hazardBeam);

    const cabWindow = new THREE.Mesh(new THREE.BoxGeometry(W * 0.78, 0.68, 0.15), glassMat);
    cabWindow.position.set(0, 2.6, L * 0.39);
    locoGroup.add(cabWindow);
  } else {
    // Rajdhani WAP-7 or Local Passenger EMU Box Cab
    const hull = new THREE.Mesh(new THREE.BoxGeometry(W * 0.95, H - 0.5, L * 0.96), bodyMat);
    hull.position.y = 0.8 + (H - 0.5) / 2;
    hull.castShadow = true;
    locoGroup.add(hull);

    // Distinct livery stripe
    for (const sx of [-W * 0.485, W * 0.485]) {
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.48, L * 0.94), accentMat);
      stripe.position.set(sx, 1.65, 0);
      locoGroup.add(stripe);
    }

    const frontFace = new THREE.Mesh(new THREE.BoxGeometry(W * 0.9, 1.15, 0.25), accentMat);
    frontFace.position.set(0, 2.0, L * 0.48);
    locoGroup.add(frontFace);

    const cabWin = new THREE.Mesh(new THREE.BoxGeometry(W * 0.75, 0.72, 0.16), glassMat);
    cabWin.position.set(0, 2.6, L * 0.49);
    locoGroup.add(cabWin);

    // Pantograph on roof
    const panto = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.45, 1.4), darkMetal);
    panto.position.set(0, H + 0.5, 0);
    locoGroup.add(panto);
  }

  // Twin Glowing Headlights on Loco Front
  for (const hx of [-0.65, 0.65]) {
    const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.15, 12), headlightMat);
    lamp.rotation.x = Math.PI / 2;
    lamp.position.set(hx, 1.38, L * 0.49);
    locoGroup.add(lamp);
  }

  // Optional SpotLight for night driving (kept to 1 per active/player train or disabled on software GL)
  const headlightSpot = new THREE.SpotLight(0xfffbeb, 0, 55, Math.PI / 5, 0.45, 1.2);
  headlightSpot.position.set(0, 2.0, L * 0.49);
  headlightSpot.target.position.set(0, 0.5, L * 0.5 + 22);
  locoGroup.add(headlightSpot);
  locoGroup.add(headlightSpot.target);

  // Build Coaches behind the Locomotive
  const coachGroups: THREE.Group[] = [];
  const interiorLightMats: THREE.MeshStandardMaterial[] = [];

  for (let c = 0; c < spec.coachCount; c++) {
    const coach = new THREE.Group();
    coach.add(buildBogie(W, -L * 0.34));
    coach.add(buildBogie(W, L * 0.34));

    const underframe = new THREE.Mesh(new THREE.BoxGeometry(W * 0.96, 0.3, L), darkMetal);
    underframe.position.y = 0.6;
    coach.add(underframe);

    if (trainId === 'goods' && c < spec.coachCount - 1) {
      // Shipping Container Cargo Flatcars
      const containerTex = c % 2 === 0 ? textures.containerRed : textures.containerBlue;
      const containerMat = new THREE.MeshStandardMaterial({
        map: containerTex,
        roughness: 0.55,
        metalness: 0.35,
      });
      const container = new THREE.Mesh(new THREE.BoxGeometry(W * 0.85, 2.45, L * 0.86), containerMat);
      container.position.y = 2.0;
      container.castShadow = true;
      container.receiveShadow = true;
      coach.add(container);
    } else {
      // WALKABLE PASSENGER COACH (and Guard Brake Van on last car of Goods Train)
      const floorMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.85 });
      const floor = new THREE.Mesh(new THREE.BoxGeometry(W * 0.94, 0.14, L), floorMat);
      floor.position.y = 0.78;
      floor.receiveShadow = true;
      coach.add(floor);

      // Curved Roof Shell + AC Pods on passenger coaches
      const roof = new THREE.Mesh(new THREE.BoxGeometry(W * 0.98, 0.22, L), bodyMat);
      roof.position.y = H + 0.55;
      roof.castShadow = true;
      coach.add(roof);

      const roofArch = new THREE.Mesh(
        new THREE.CylinderGeometry(W * 0.44, W * 0.44, L * 0.98, 14, 1, false, 0, Math.PI),
        bodyMat
      );
      roofArch.rotation.z = Math.PI / 2;
      roofArch.rotation.y = Math.PI / 2;
      roofArch.scale.set(0.32, 1, 1);
      roofArch.position.y = H + 0.65;
      coach.add(roofArch);

      for (const az of [-L * 0.25, L * 0.25]) {
        const acPod = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.24, 1.8), darkMetal);
        acPod.position.set(0, H + 0.82, az);
        coach.add(acPod);
      }

      // Interior LED Light Strip
      const ceilLightMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: 0xfef9c3,
        emissiveIntensity: 0.4,
        roughness: 0.3,
      });
      interiorLightMats.push(ceilLightMat);
      const lightBar = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.06, L * 0.85), ceilLightMat);
      lightBar.position.y = H + 0.42;
      coach.add(lightBar);

      // Lower side walls (waist height so windows above are open/glazed!)
      for (const sx of [-W * 0.47, W * 0.47]) {
        const lowerWall = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.05, L - 3.2), bodyMat);
        lowerWall.position.set(sx, 1.32, 0);
        lowerWall.castShadow = true;
        coach.add(lowerWall);

        const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.28, L - 3.2), accentMat);
        stripe.position.set(sx, 1.45, 0);
        coach.add(stripe);

        const upperWall = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.55, L), bodyMat);
        upperWall.position.set(sx, H + 0.16, 0);
        coach.add(upperWall);

        for (let pz = -L * 0.36; pz <= L * 0.36; pz += 2.2) {
          const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.25, 0.32), bodyMat);
          pillar.position.set(sx, 2.45, pz);
          coach.add(pillar);
        }

        const winGlass = new THREE.Mesh(
          new THREE.BoxGeometry(0.04, 1.1, L - 3.6),
          new THREE.MeshStandardMaterial({
            color: 0xbae6fd,
            transparent: true,
            opacity: 0.22,
            roughness: 0.08,
            metalness: 0.45,
          })
        );
        winGlass.position.set(sx, 2.4, 0);
        coach.add(winGlass);
      }

      // End bulkheads with centered open vestibule gangway (1.15m wide) for walking between coaches!
      for (const ez of [-L * 0.49, L * 0.49]) {
        for (const side of [-1, 1]) {
          const endPanel = new THREE.Mesh(
            new THREE.BoxGeometry((W - 1.25) / 2, H - 0.35, 0.14),
            bodyMat
          );
          endPanel.position.set(side * (0.625 + (W - 1.25) / 4), 0.85 + (H - 0.35) / 2, ez);
          coach.add(endPanel);
        }
      }

      const seatColor = trainId === 'vande-bharat' ? 0x0284c7 : trainId === 'rajdhani' ? 0x991b1b : 0x1d4ed8;
      const seatMat = new THREE.MeshStandardMaterial({ color: seatColor, roughness: 0.82 });
      const rackMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.75, roughness: 0.3 });

      for (let sz = -L * 0.34; sz <= L * 0.34; sz += 2.3) {
        for (const side of [-1, 1]) {
          const seatBase = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.42, 0.65), seatMat);
          seatBase.position.set(side * (W * 0.5 - 0.58), 1.05, sz);
          coach.add(seatBase);

          const seatBack = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.65, 0.14), seatMat);
          seatBack.position.set(side * (W * 0.5 - 0.58), 1.5, sz - 0.28);
          coach.add(seatBack);
        }
      }

      for (const side of [-1, 1]) {
        const rack = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.06, L - 3.6), rackMat);
        rack.position.set(side * (W * 0.5 - 0.42), 2.75, 0);
        coach.add(rack);
      }
    }

    coachGroups.push(coach);
  }

  return {
    id: trainId,
    locoGroup,
    coachGroups,
    headlightSpot,
    headlightMat,
    interiorLightMats,
    steamEmitterLocalPos,
  };
}

export interface VehicleAssembly {
  group: THREE.Group;
  wheels: THREE.Mesh[];
  headlightMat: THREE.MeshStandardMaterial;
  policeLights?: { red: THREE.Mesh; blue: THREE.Mesh };
}

/**
 * Builds high-detail composite Indian road vehicles with clearcoat car paint, taillights, chrome mirrors, and spoked wheels.
 */
export function buildVehicleAssembly(type: VehicleType): VehicleAssembly {
  const group = new THREE.Group();
  const wheels: THREE.Mesh[] = [];

  const tireMat = new THREE.MeshStandardMaterial({ color: 0x171717, roughness: 0.85, metalness: 0.08 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.18, metalness: 0.92 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0f172a,
    roughness: 0.06,
    metalness: 0.2,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
  });
  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xfef08a,
    emissiveIntensity: 0.65,
    roughness: 0.15,
  });
  const taillightMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xef4444,
    emissiveIntensity: 0.85,
    roughness: 0.25,
  });

  const addWheel = (x: number, y: number, z: number, radius = 0.34, width = 0.22) => {
    const wGeo = new THREE.CylinderGeometry(radius, radius, width, 20);
    wGeo.rotateZ(Math.PI / 2);
    const w = new THREE.Mesh(wGeo, tireMat);
    w.position.set(x, y, z);
    w.castShadow = true;
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.56, radius * 0.56, width + 0.02, 12), rimMat);
    hub.rotation.z = Math.PI / 2;
    w.add(hub);
    group.add(w);
    wheels.push(w);
  };

  let policeLights: { red: THREE.Mesh; blue: THREE.Mesh } | undefined;

  if (type === 'auto') {
    const greenMat = new THREE.MeshPhysicalMaterial({ color: 0x15803d, roughness: 0.28, metalness: 0.25, clearcoat: 0.85 });
    const yellowMat = new THREE.MeshPhysicalMaterial({ color: 0xfacc15, roughness: 0.28, metalness: 0.2, clearcoat: 0.85 });
    const canopyMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.85 });

    const base = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.54, 2.38), greenMat);
    base.position.y = 0.55;
    base.castShadow = true;
    group.add(base);

    const apron = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.72, 0.65), yellowMat);
    apron.position.set(0, 0.78, 0.95);
    apron.rotation.x = -0.18;
    group.add(apron);

    const canopy = new THREE.Mesh(new THREE.BoxGeometry(1.34, 0.72, 1.88), canopyMat);
    canopy.position.set(0, 1.48, -0.18);
    canopy.castShadow = true;
    group.add(canopy);

    const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.56, 0.08), glassMat);
    windshield.position.set(0, 1.35, 0.82);
    windshield.rotation.x = -0.22;
    group.add(windshield);

    const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.12, 12), headlightMat);
    lamp.rotation.x = Math.PI / 2;
    lamp.position.set(0, 0.72, 1.3);
    group.add(lamp);

    for (const tx of [-0.48, 0.48]) {
      const tail = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.12, 0.08), taillightMat);
      tail.position.set(tx, 0.64, -1.2);
      group.add(tail);
    }

    addWheel(0, 0.26, 1.0, 0.26, 0.18);
    addWheel(-0.66, 0.26, -0.78, 0.26, 0.18);
    addWheel(0.66, 0.26, -0.78, 0.26, 0.18);
  } else if (type === 'bullet' || type === 'sportbike') {
    const tankColor = type === 'bullet' ? 0x111827 : 0xdc2626;
    const tankMat = new THREE.MeshPhysicalMaterial({ color: tankColor, roughness: 0.16, metalness: 0.6, clearcoat: 1.0 });
    const chromeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.14, metalness: 0.95 });

    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.42, 1.48), chromeMat);
    frame.position.y = 0.56;
    frame.castShadow = true;
    group.add(frame);

    const engine = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.32, 0.38), chromeMat);
    engine.position.set(0, 0.5, 0.05);
    group.add(engine);

    const tank = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.38, 6, 12), tankMat);
    tank.rotation.x = Math.PI / 2;
    tank.position.set(0, 0.88, 0.2);
    tank.castShadow = true;
    group.add(tank);

    const seat = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.14, 0.68),
      new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.78 })
    );
    seat.position.set(0, 0.82, -0.35);
    group.add(seat);

    const fork = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.85, 10), chromeMat);
    fork.position.set(0, 0.72, 0.72);
    fork.rotation.x = -0.3;
    group.add(fork);

    const handleBar = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.06, 0.08), chromeMat);
    handleBar.position.set(0, 1.08, 0.56);
    group.add(handleBar);

    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 12), headlightMat);
    lamp.position.set(0, 0.94, 0.86);
    group.add(lamp);

    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.09, 0.08), taillightMat);
    tail.position.set(0, 0.82, -0.74);
    group.add(tail);

    const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.065, 1.08, 10), chromeMat);
    exhaust.rotation.x = Math.PI / 2;
    exhaust.position.set(0.2, 0.38, -0.35);
    group.add(exhaust);

    addWheel(0, 0.34, 0.78, 0.34, 0.14);
    addWheel(0, 0.34, -0.72, 0.34, 0.16);
  } else {
    const isTaxi = type === 'taxi';
    const isPolice = type === 'police';
    const bodyColor = isTaxi ? 0x111827 : isPolice ? 0xf8fafc : 0xb91c1c;
    const roofColor = isTaxi ? 0xfacc15 : isPolice ? 0x1d4ed8 : 0x1e293b;

    const bodyMat = new THREE.MeshPhysicalMaterial({
      color: bodyColor,
      roughness: 0.22,
      metalness: 0.45,
      clearcoat: 0.95,
      clearcoatRoughness: 0.1,
    });
    const roofMat = new THREE.MeshPhysicalMaterial({
      color: roofColor,
      roughness: 0.28,
      metalness: 0.35,
      clearcoat: 0.8,
    });

    const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.7, 4.15), bodyMat);
    chassis.position.y = 0.68;
    chassis.castShadow = true;
    chassis.receiveShadow = true;
    group.add(chassis);

    const cabin = new THREE.Mesh(
      new THREE.BoxGeometry(1.74, 0.68, type === 'suv' || isPolice ? 2.45 : 2.08),
      roofMat
    );
    cabin.position.set(0, 1.35, -0.25);
    cabin.castShadow = true;
    group.add(cabin);

    const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.64, 0.56, 0.12), glassMat);
    windshield.position.set(0, 1.32, 0.86);
    windshield.rotation.x = -0.28;
    group.add(windshield);

    const rearGlass = new THREE.Mesh(new THREE.BoxGeometry(1.64, 0.52, 0.12), glassMat);
    rearGlass.position.set(0, 1.32, -1.26);
    group.add(rearGlass);

    // Side Mirrors
    for (const mx of [-1.02, 1.02]) {
      const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.11, 0.14), bodyMat);
      mirror.position.set(mx, 1.12, 0.72);
      group.add(mirror);
    }

    // Taxi roof sign
    if (isTaxi) {
      const taxiSign = new THREE.Mesh(
        new THREE.BoxGeometry(0.65, 0.2, 0.24),
        new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xfacc15, emissiveIntensity: 0.7 })
      );
      taxiSign.position.set(0, 1.78, 0.1);
      group.add(taxiSign);
    }

    // Chrome bumpers & grille
    const bumperMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.18, metalness: 0.94 });
    const fBump = new THREE.Mesh(new THREE.BoxGeometry(1.98, 0.18, 0.16), bumperMat);
    fBump.position.set(0, 0.42, 2.12);
    group.add(fBump);

    const rBump = new THREE.Mesh(new THREE.BoxGeometry(1.98, 0.16, 0.14), bumperMat);
    rBump.position.set(0, 0.42, -2.1);
    group.add(rBump);

    if (type === 'suv' || isPolice) {
      const spare = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.22, 16), tireMat);
      spare.rotation.x = Math.PI / 2;
      spare.position.set(0, 0.88, -2.15);
      group.add(spare);
    }

    if (isPolice) {
      const redBeacon = new THREE.Mesh(
        new THREE.BoxGeometry(0.38, 0.16, 0.24),
        new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 1.8 })
      );
      redBeacon.position.set(-0.28, 1.76, -0.1);
      group.add(redBeacon);

      const blueBeacon = new THREE.Mesh(
        new THREE.BoxGeometry(0.38, 0.16, 0.24),
        new THREE.MeshStandardMaterial({ color: 0x3b82f6, emissive: 0x3b82f6, emissiveIntensity: 1.8 })
      );
      blueBeacon.position.set(0.28, 1.76, -0.1);
      group.add(blueBeacon);
      policeLights = { red: redBeacon, blue: blueBeacon };
    }

    for (const hx of [-0.65, 0.65]) {
      const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.18, 0.1), headlightMat);
      lamp.position.set(hx, 0.72, 2.08);
      group.add(lamp);

      const tail = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.16, 0.1), taillightMat);
      tail.position.set(hx, 0.74, -2.08);
      group.add(tail);
    }

    const r = type === 'suv' || isPolice ? 0.42 : 0.35;
    addWheel(-0.92, r, 1.28, r);
    addWheel(0.92, r, 1.28, r);
    addWheel(-0.92, r, -1.28, r);
    addWheel(0.92, r, -1.28, r);
  }

  return { group, wheels, headlightMat, policeLights };
}
