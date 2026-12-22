import * as THREE from 'three';
import { RoomEnvironment } from '../vendor/RoomEnvironment.js';
import { CAN } from './levels.js';
import { BALL_RADIUS, HAND, TARGET_Z } from './physics.js';
import { PALETTE, backdrop, ballSkin, bullseye, canLabel, canLid, stripes, wood } from './textures.js';

const CAMERA = { y: 4.4, z: 9 };
const VISIBLE_WIDTH = 6.8; // world units that must fit across the screen at the shelves
const MIN_VISIBLE_HEIGHT = 10.5;
const SLOW_FRAME = 1 / 40; // seconds
const QUALITY_WINDOW = 45; // frames measured before each quality change

/** Owns the Three.js scene: the booth, and the meshes that mirror the physics bodies. */
export class Stage {
  constructor(canvas) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.pixelRatio = Math.min(window.devicePixelRatio, 2);
    this.renderer.setPixelRatio(this.pixelRatio);
    this.frameTimes = [];
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#5b2a9d');
    this.camera = new THREE.PerspectiveCamera(50, 1, 0.1, 60);
    this.camera.position.set(0, CAMERA.y, CAMERA.z);
    this.raycaster = new THREE.Raycaster();
    this.targetPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -(TARGET_Z + 0.3));
    this.shake = 0;
    this.linked = [];
    this.confetti = [];

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.45;
    pmrem.dispose();

    this.createAssets();
    this.createLights();
    this.createBooth();
    this.createHandBall();
    this.createGuide();
    this.dynamicGroup = new THREE.Group();
    this.scene.add(this.dynamicGroup);
    this.resize();
  }

  createAssets() {
    const lid = new THREE.MeshStandardMaterial({ map: canLid(), metalness: 0.5, roughness: 0.35 });
    const canMaterials = (color, metalness) => [
      new THREE.MeshStandardMaterial({ map: canLabel(color), metalness, roughness: 0.32 }), lid, lid,
    ];
    this.cans = { gold: canMaterials('#ffb300', 0.3) };
    this.woods = {};
    for (const name of ['red', 'yellow', 'blue', 'pink']) this.cans[name] = canMaterials(PALETTE[name], 0.15);
    for (const name of ['red', 'yellow', 'blue', 'natural', 'purple']) {
      this.woods[name] = new THREE.MeshStandardMaterial({ map: wood(PALETTE[name]), roughness: 0.65 });
    }
    this.canGeometry = new THREE.CylinderGeometry(CAN.radius, CAN.radius, CAN.height, 28);
    this.ballGeometry = new THREE.SphereGeometry(BALL_RADIUS, 32, 20);
    this.ballMaterial = new THREE.MeshStandardMaterial({ map: ballSkin(), roughness: 0.4 });
    this.ropeMaterial = new THREE.MeshStandardMaterial({ color: PALETTE.cream, roughness: 0.9 });
    this.boxGeometry = new THREE.BoxGeometry(1, 1, 1);
  }

  createLights() {
    this.scene.add(new THREE.HemisphereLight('#fff6e0', '#a05ad0', 1.1));
    const sun = new THREE.DirectionalLight('#fff0cf', 2.4);
    sun.position.set(-5, 13, 8);
    sun.target.position.set(0, 3, -4);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    Object.assign(sun.shadow.camera, { left: -8, right: 8, top: 9, bottom: -8, near: 1, far: 32 });
    sun.shadow.bias = -0.0006;
    sun.shadow.normalBias = 0.03;
    this.scene.add(sun, sun.target);
  }

  mesh(geometry, material, parent, x = 0, y = 0, z = 0) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }

  box(w, h, d, material, parent, x, y, z) {
    const mesh = this.mesh(this.boxGeometry, material, parent, x, y, z);
    mesh.scale.set(w, h, d);
    return mesh;
  }

  createBooth() {
    const booth = new THREE.Group();
    this.scene.add(booth);
    const wall = this.mesh(new THREE.PlaneGeometry(22, 22), new THREE.MeshStandardMaterial({ map: backdrop(), roughness: 0.9 }), booth, 0, 5, -7.05);
    wall.castShadow = false;
    const floor = this.mesh(new THREE.PlaneGeometry(24, 12), new THREE.MeshStandardMaterial({ color: PALETTE.purple, roughness: 0.9 }), booth, 0, 0, -2);
    floor.rotation.x = -Math.PI / 2;

    const curtain = new THREE.MeshStandardMaterial({ map: stripes(PALETTE.pink, PALETTE.cream, 12), roughness: 0.9 });
    for (const side of [-1, 1]) {
      const panel = this.mesh(new THREE.PlaneGeometry(9, 14), curtain, booth, side * 6.6, 6, -2.8);
      panel.rotation.y = -side * Math.PI / 2;
      panel.castShadow = false;
      this.box(0.4, 14, 0.4, this.woods.yellow, booth, side * 6.4, 6, 1.6);
    }

    this.createAwning(booth);
    this.createPrizes(booth);

    // Counter in front of the player.
    this.box(16, 0.3, 1.9, this.woods.natural, booth, 0, HAND.y - BALL_RADIUS - 0.15, HAND.z - 0.1);
    this.box(16, 4, 1.5, this.woods.red, booth, 0, HAND.y - BALL_RADIUS - 2.3, HAND.z - 0.1);
  }

  createAwning(booth) {
    const count = 14;
    const width = 1.1;
    const colors = [PALETTE.red, PALETTE.cream].map((color) => new THREE.MeshStandardMaterial({ color, roughness: 0.8, side: THREE.DoubleSide }));
    const scallop = new THREE.Shape();
    scallop.moveTo(-width / 2, 1);
    scallop.lineTo(-width / 2, 0);
    scallop.absarc(0, 0, width / 2, Math.PI, Math.PI * 2, false);
    scallop.lineTo(width / 2, 1);
    const scallopGeometry = new THREE.ShapeGeometry(scallop, 12);
    const roofGeometry = new THREE.PlaneGeometry(width, 3.4);
    const bulb = new THREE.SphereGeometry(0.13, 12, 8);
    const bulbColors = ['#fff2a8', '#ff9ccb', '#9fe8ff'].map((color) => new THREE.MeshBasicMaterial({ color }));
    for (let i = 0; i < count; i++) {
      const x = (i - (count - 1) / 2) * width;
      this.mesh(scallopGeometry, colors[i % 2], booth, x, 9.0, 0.4).castShadow = false;
      const roof = this.mesh(roofGeometry, colors[i % 2], booth, x, 11.2, -0.8);
      roof.rotation.x = -0.75;
      roof.castShadow = false;
      this.mesh(bulb, bulbColors[i % 3], booth, x + width / 2, 8.85, 0.6).castShadow = false;
    }
  }

  createPrizes(booth) {
    this.box(9.6, 0.2, 1.1, this.woods.yellow, booth, 0, 8.3, -6.4);
    ['#ff7eb6', '#ffd23e', '#8f6bff', '#ff8a3d', '#58c7ff'].forEach((color, i) => {
      const bear = this.createBear(color);
      bear.position.set((i - 2) * 1.75, 8.4, -6.3);
      bear.rotation.y = (2 - i) * 0.12;
      booth.add(bear);
    });
  }

  createBear(color) {
    const bear = new THREE.Group();
    const fur = new THREE.MeshStandardMaterial({ color, roughness: 1 });
    const light = new THREE.MeshStandardMaterial({ color: PALETTE.cream, roughness: 1 });
    const dark = new THREE.MeshStandardMaterial({ color: '#2b1b33', roughness: 0.3 });
    const sphere = new THREE.SphereGeometry(1, 18, 14);
    const part = (material, x, y, z, rx, ry = rx, rz = rx) => this.mesh(sphere, material, bear, x, y, z).scale.set(rx, ry, rz);
    part(fur, 0, 0.5, 0, 0.48, 0.52, 0.42);
    part(light, 0, 0.48, 0.2, 0.32, 0.36, 0.28);
    part(fur, 0, 1.24, 0.04, 0.44, 0.4, 0.4);
    part(light, 0, 1.13, 0.36, 0.19, 0.15, 0.14);
    part(dark, 0, 1.19, 0.5, 0.06, 0.045, 0.04);
    for (const side of [-1, 1]) {
      part(fur, side * 0.33, 1.58, 0, 0.17, 0.17, 0.1);
      part(light, side * 0.33, 1.58, 0.07, 0.1, 0.1, 0.06);
      part(dark, side * 0.16, 1.32, 0.39, 0.05);
      part(fur, side * 0.5, 0.68, 0.12, 0.15, 0.3, 0.16);
      part(fur, side * 0.3, 0.12, 0.34, 0.19, 0.17, 0.3);
    }
    return bear;
  }

  createHandBall() {
    this.handBall = this.mesh(this.ballGeometry, this.ballMaterial, this.scene, HAND.x, HAND.y, HAND.z);
    this.handBall.rotation.set(0.5, 0.4, 0.3);
  }

  createGuide() {
    this.guide = new THREE.Group();
    const material = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.9 });
    const dot = new THREE.SphereGeometry(0.07, 10, 8);
    for (let i = 0; i < 14; i++) this.guide.add(new THREE.Mesh(dot, material));
    this.guide.visible = false;
    this.scene.add(this.guide);
  }

  showGuide(velocity, gravity, flightTime) {
    this.guide.visible = true;
    this.guide.children.forEach((dot, i) => {
      const t = ((i + 1) / this.guide.children.length) * flightTime;
      dot.position.set(HAND.x + velocity.x * t, HAND.y + velocity.y * t + (gravity * t * t) / 2, HAND.z + velocity.z * t);
    });
  }

  hideGuide() {
    this.guide.visible = false;
  }

  /** Replaces every moving mesh with the ones the given match needs. */
  loadMatch(match) {
    this.dynamicGroup.traverse((node) => node.userData.ownGeometry && node.geometry.dispose());
    this.dynamicGroup.clear();
    this.linked = [];
    this.confetti = [];
    match.shelves.forEach((shelf) => this.link(shelf.body, this.createShelf(shelf.def)));
    match.pieces.forEach((piece) => this.link(piece.body, this.createPiece(piece.def)));
    if (match.pendulum) this.link(match.pendulum.body, this.createPendulum(match.pendulum.def));
  }

  link(body, object) {
    this.dynamicGroup.add(object);
    const entry = {
      body, object,
      fromPosition: new THREE.Vector3().copy(body.translation()), toPosition: new THREE.Vector3().copy(body.translation()),
      fromRotation: new THREE.Quaternion().copy(body.rotation()), toRotation: new THREE.Quaternion().copy(body.rotation()),
    };
    this.linked.push(entry);
  }

  createShelf(def) {
    const shelf = new THREE.Group();
    this.box(def.w, 0.3, def.d, this.woods.natural, shelf, 0, -0.15, 0);
    this.box(def.w + 0.1, 0.36, 0.1, this.woods.purple, shelf, 0, -0.2, def.d / 2 + 0.05);
    if (def.y > 5) {
      const rope = new THREE.CylinderGeometry(0.04, 0.04, 8, 6);
      for (const side of [-1, 1]) this.mesh(rope, this.ropeMaterial, shelf, side * (def.w / 2 - 0.08), 4, -def.d / 2 + 0.08).userData.ownGeometry = true;
    } else {
      for (const side of [-1, 1]) this.box(0.3, def.y, 0.3, this.woods.yellow, shelf, side * (def.w / 2 - 0.4), -def.y / 2 - 0.3, 0);
    }
    return shelf;
  }

  createPiece(def) {
    if (def.kind === 'block') {
      const group = new THREE.Group();
      this.box(def.w, def.h, def.d, this.woods[def.color], group, 0, 0, 0);
      return group;
    }
    const materials = def.kind === 'goldCan' ? this.cans.gold : this.cans[def.color];
    const group = new THREE.Group();
    this.mesh(this.canGeometry, materials, group).rotation.y = -Math.PI / 4;
    return group;
  }

  createPendulum(def) {
    const pendulum = new THREE.Group();
    const rope = this.mesh(new THREE.CylinderGeometry(0.06, 0.06, def.length, 8), this.ropeMaterial, pendulum, 0, -def.length / 2, 0);
    const face = new THREE.MeshStandardMaterial({ map: bullseye(), roughness: 0.6 });
    const disc = this.mesh(new THREE.CylinderGeometry(0.85, 0.85, 0.28, 36), [this.woods.yellow, face, face], pendulum, 0, -def.length, 0);
    disc.rotation.x = Math.PI / 2;
    rope.userData.ownGeometry = true;
    disc.userData.ownGeometry = true;
    return pendulum;
  }

  addBall(body) {
    this.link(body, this.mesh(this.ballGeometry, this.ballMaterial, this.dynamicGroup));
  }

  /** Records body transforms after a physics step so frames can blend between steps. */
  capture() {
    for (const entry of this.linked) {
      entry.fromPosition.copy(entry.toPosition);
      entry.fromRotation.copy(entry.toRotation);
      entry.toPosition.copy(entry.body.translation());
      entry.toRotation.copy(entry.body.rotation());
    }
  }

  celebrate() {
    const geometry = new THREE.PlaneGeometry(0.16, 0.26);
    const materials = [PALETTE.red, PALETTE.yellow, PALETTE.blue, PALETTE.pink, PALETTE.cream]
      .map((color) => new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide }));
    for (let i = 0; i < 110; i++) {
      const piece = new THREE.Mesh(geometry, materials[i % materials.length]);
      piece.position.set((Math.random() - 0.5) * 8, 8.5 + Math.random() * 5, -1 + Math.random() * 3);
      this.dynamicGroup.add(piece);
      this.confetti.push({ piece, fall: 2 + Math.random() * 2, spin: 2 + Math.random() * 6, sway: Math.random() * 6 });
    }
  }

  /** Lowers the resolution, and finally the shadows, on devices that cannot keep up. */
  adaptQuality(delta) {
    this.frameTimes.push(delta);
    if (this.frameTimes.length < QUALITY_WINDOW) return;
    const median = this.frameTimes.sort((a, b) => a - b)[QUALITY_WINDOW >> 1];
    this.frameTimes = [];
    if (median < SLOW_FRAME) return;
    if (this.pixelRatio > 1) {
      this.pixelRatio = Math.max(1, this.pixelRatio - 0.5);
      this.renderer.setPixelRatio(this.pixelRatio);
    } else if (this.renderer.shadowMap.autoUpdate) {
      this.renderer.shadowMap.autoUpdate = false;
      this.scene.traverse((node) => { if (node.isLight) node.castShadow = false; });
    }
  }

  render(blend, delta) {
    for (const { object, fromPosition, toPosition, fromRotation, toRotation } of this.linked) {
      object.position.lerpVectors(fromPosition, toPosition, blend);
      object.quaternion.slerpQuaternions(fromRotation, toRotation, blend);
    }
    for (const { piece, fall, spin, sway } of this.confetti) {
      piece.position.y -= fall * delta;
      piece.position.x += Math.sin(piece.position.y * 2 + sway) * delta;
      piece.rotation.x += spin * delta;
      piece.rotation.y += spin * 0.6 * delta;
    }
    this.shake = Math.max(0, this.shake - delta * 0.6);
    this.camera.position.set((Math.random() - 0.5) * this.shake, CAMERA.y + (Math.random() - 0.5) * this.shake, CAMERA.z);
    this.renderer.render(this.scene, this.camera);
  }

  /** World point on the shelves' plane under a screen position. */
  screenToTarget(x, y) {
    const point = new THREE.Vector2((x / this.width) * 2 - 1, 1 - (y / this.height) * 2);
    this.raycaster.setFromCamera(point, this.camera);
    return this.raycaster.ray.intersectPlane(this.targetPlane, new THREE.Vector3());
  }

  worldToScreen(position) {
    const point = new THREE.Vector3().copy(position).project(this.camera);
    return { x: ((point.x + 1) / 2) * this.width, y: ((1 - point.y) / 2) * this.height };
  }

  resize() {
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.camera.aspect = this.width / this.height;
    const visibleHeight = Math.max(MIN_VISIBLE_HEIGHT, VISIBLE_WIDTH / this.camera.aspect);
    this.camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(visibleHeight / 2 / (CAMERA.z - TARGET_Z)));
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(this.width, this.height, false);
  }
}
