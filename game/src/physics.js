import RAPIER from '../vendor/rapier.js';
import { CAN } from './levels.js';

export const STEP = 1 / 60;
export const GRAVITY = -14;
export const TARGET_Z = -4;
export const BALL_RADIUS = 0.36;
export const HAND = { x: 0, y: 3.15, z: 5 };

const BLOCK_DENSITY = 0.9;
const BALL_MASS = 1.5;
const CAN_MASS = { can: 0.32, goldCan: 1.5 };
const IMPACT_THRESHOLD = 18;

export const initPhysics = () => RAPIER.init();

const lerp = (a, b, t) => a + (b - a) * t;
const wave = (motion, time) => Math.sin((time / motion.period) * Math.PI * 2 + (motion.phase || 0));

/** Velocity that takes a ball from the hand to `target`; more power means a flatter, harder throw. */
export function throwVelocity(target, power) {
  const flightTime = lerp(0.95, 0.42, power);
  return {
    x: (target.x - HAND.x) / flightTime,
    y: (target.y - HAND.y) / flightTime - (GRAVITY * flightTime) / 2,
    z: (target.z - HAND.z) / flightTime,
  };
}

/** Physics and rules of a single attempt at a level. Knows nothing about rendering. */
export class Match {
  constructor(level) {
    this.level = level;
    this.time = 0;
    this.ballsLeft = level.balls;
    this.lastThrowAt = -Infinity;
    this.world = new RAPIER.World({ x: 0, y: GRAVITY, z: 0 });
    this.world.timestep = STEP;
    this.world.integrationParameters.numSolverIterations = 8;
    this.events = new RAPIER.EventQueue(true);
    this.materials = new Map(); // collider handle -> material name, used to pick impact sounds
    this.pieces = [];
    this.balls = [];
    this.shelves = [];
    this.addRoom();
    level.shelves.forEach((shelf) => this.addShelf(shelf));
    if (level.pendulum) this.addPendulum(level.pendulum);
    this.targets = this.pieces.filter((piece) => piece.isTarget);
  }

  addCollider(desc, body, material) {
    const collider = this.world.createCollider(desc, body);
    this.materials.set(collider.handle, material);
    return collider;
  }

  addRoom() {
    const floor = RAPIER.ColliderDesc.cuboid(20, 0.5, 20).setTranslation(0, -0.5, 0).setFriction(0.9);
    const backWall = RAPIER.ColliderDesc.cuboid(20, 12, 0.5).setTranslation(0, 10, -7.6).setRestitution(0.2);
    this.addCollider(floor, undefined, 'floor');
    this.addCollider(backWall, undefined, 'wood');
  }

  addShelf(def) {
    const body = this.world.createRigidBody(
      RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(this.shelfX(def), def.y, TARGET_Z),
    );
    const top = RAPIER.ColliderDesc.cuboid(def.w / 2, 0.15, def.d / 2).setTranslation(0, -0.15, 0).setFriction(0.8);
    this.addCollider(top, body, 'wood');
    const shelf = { def, body };
    this.shelves.push(shelf);
    def.pieces.forEach((piece) => this.addPiece(piece, shelf));
  }

  addPiece(def, shelf) {
    const height = def.kind === 'block' ? def.h : CAN.height;
    const body = this.world.createRigidBody(
      RAPIER.RigidBodyDesc.dynamic()
        .setTranslation(this.shelfX(shelf.def) + def.x, shelf.def.y + def.y + height / 2, TARGET_Z + def.z)
        .setAngularDamping(0.4)
        .setCcdEnabled(true),
    );
    if (def.kind === 'block') {
      const desc = RAPIER.ColliderDesc.cuboid(def.w / 2, def.h / 2, def.d / 2)
        .setDensity(BLOCK_DENSITY).setFriction(0.6).setRestitution(0.1);
      this.addCollider(this.withEvents(desc), body, 'wood');
    } else {
      const desc = RAPIER.ColliderDesc.cylinder(CAN.height / 2, CAN.radius)
        .setMass(CAN_MASS[def.kind]).setFriction(0.5).setRestitution(0.25);
      this.addCollider(this.withEvents(desc), body, 'metal');
    }
    this.pieces.push({ def, body, shelf, isTarget: def.kind !== 'block', fallen: false });
  }

  addPendulum(def) {
    const body = this.world.createRigidBody(
      RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(def.x, def.y, def.z),
    );
    const disc = RAPIER.ColliderDesc.cylinder(0.14, 0.85)
      .setRotation({ x: Math.SQRT1_2, y: 0, z: 0, w: Math.SQRT1_2 })
      .setTranslation(0, -def.length, 0).setRestitution(0.5);
    this.addCollider(disc, body, 'wood');
    this.pendulum = { def, body };
  }

  withEvents(desc) {
    return desc.setActiveEvents(RAPIER.ActiveEvents.CONTACT_FORCE_EVENTS).setContactForceEventThreshold(IMPACT_THRESHOLD);
  }

  shelfX(def) {
    return def.move ? def.move.amplitude * wave(def.move, this.time) : 0;
  }

  throwBall(target, power) {
    if (this.ballsLeft <= 0) return null;
    this.ballsLeft--;
    this.lastThrowAt = this.time;
    const velocity = throwVelocity(target, power);
    const body = this.world.createRigidBody(
      RAPIER.RigidBodyDesc.dynamic()
        .setTranslation(HAND.x, HAND.y, HAND.z)
        .setLinvel(velocity.x, velocity.y, velocity.z)
        .setAngvel({ x: -8 * power - 2, y: 0, z: -velocity.x * 0.6 })
        .setCcdEnabled(true),
    );
    const desc = RAPIER.ColliderDesc.ball(BALL_RADIUS).setMass(BALL_MASS).setFriction(0.6).setRestitution(0.35);
    this.addCollider(this.withEvents(desc), body, 'ball');
    const ball = { body, knocked: 0 };
    this.balls.push(ball);
    return ball;
  }

  /** Advances one fixed step. Returns the impacts and the targets that fell during it. */
  step() {
    this.time += STEP;
    for (const { def, body } of this.shelves) {
      if (def.move) body.setNextKinematicTranslation({ x: this.shelfX(def), y: def.y, z: TARGET_Z });
    }
    if (this.pendulum) {
      const { def, body } = this.pendulum;
      const half = (def.angle * wave(def, this.time)) / 2;
      body.setNextKinematicRotation({ x: 0, y: 0, z: Math.sin(half), w: Math.cos(half) });
    }
    this.world.step(this.events);

    const impacts = [];
    this.events.drainContactForceEvents((event) => {
      impacts.push({
        force: event.totalForceMagnitude(),
        materials: [this.materials.get(event.collider1()), this.materials.get(event.collider2())],
      });
    });
    const fallen = this.targets.filter((piece) => !piece.fallen && this.isOffShelf(piece));
    fallen.forEach((piece) => { piece.fallen = true; });
    return { impacts, fallen };
  }

  isOffShelf({ body, shelf }) {
    return body.translation().y < shelf.def.y - 0.1;
  }

  get targetsLeft() {
    return this.targets.filter((piece) => !piece.fallen).length;
  }

  get isWon() {
    return this.targetsLeft === 0;
  }

  /** Lost once the last ball has been thrown and nothing can fall any more. */
  get isLost() {
    if (this.isWon || this.ballsLeft > 0) return false;
    const elapsed = this.time - this.lastThrowAt;
    if (elapsed < 2.5) return false;
    return elapsed > 7 || !this.pieces.some((piece) => this.isTumbling(piece));
  }

  isTumbling({ body, shelf, fallen }) {
    if (fallen) return false;
    const v = body.linvel();
    const shelfSpeed = shelf.body.linvel();
    return Math.hypot(v.x - shelfSpeed.x, v.y, v.z) > 0.25;
  }

  dispose() {
    this.events.free();
    this.world.free();
  }
}
