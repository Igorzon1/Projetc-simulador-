import { startPatrol, incoming } from './patrol.js'
import { longGun, handgun } from './longGun.js'
import { balance } from './balance.js'
import { captureGround, moveGround } from './ground.js'
import { mark, kneelFits, strength, rehearse, grip, grasp } from './downed.js'
import { weapons } from './arsenal.js'
import { read, direct, decisive, foresee, jolt, buckling } from './stagger.js'
import { addMuscle, tense, relax, weaken, pull } from './muscle.js'
import {
  takeDamage,
  headwear,
  prepareWardrobe,
  resetActor,
  animateActor,
  wound,
  gripSide,
} from './people.js'
import * as C from 'cannon-es'
import {
  T,
  world,
  sceneFX,
  v,
  box,
  cyl,
  sphere,
  mesh,
  loft,
  group,
  mat,
  paint,
  cast,
  batch,
  shadow,
  blob,
  PI,
  half,
  clamp,
} from './engine.js'
import { here, enter } from './place.js'
import { Solver, idle } from './solver.js'
import { enrol } from './soldier.js'
export const sim = new C.World({ gravity: new C.Vec3(0, -9.81, 0), allowSleep: true })
sim.solver = new Solver()
sim.solver.iterations = 25
sim.broadphase = new C.SAPBroadphase(sim)
sim.defaultContactMaterial.friction = 0.59
sim.defaultContactMaterial.restitution = 0.025
sim.defaultContactMaterial.contactEquationStiffness = 1.2e6
// Whoever is in the active place. The others wait in `everyone`.
export const targets = []
const everyone = [],
  lookup = new Map()
// Loose objects and limbs that are present, in that order.
let bodies = []
const V = (x = 0, y = 0, z = 0) => new C.Vec3(x, y, z)
const cv = (a) => V(a.x, a.y, a.z)
const orange = mat(0xef7625, 'grain', 1.57, 4, 0.34),
  edge = mat(0xf4a348, 'grain', 1.48, 4, 0.34),
  charcoal = mat(0x262727, 'grain', 1.43, 4, 0.11),
  rubber = mat(0x171d20, 'grain', 1.32, 4, 0.27),
  steel = mat(0x656765, 'steel', 1.1, 4, 0.49),
  white = mat(0xfaf1ca, 'grain', 1.46, 4, 0.11)
const code = paint(256, 256, (c) => {
  c.fillStyle = '#171b1e'
  c.fillRect(0, 0, 256, 256)
  c.fillStyle = '#fef2c1'
  c.beginPath()
  c.moveTo(128, 128)
  c.arc(128, 128, 115, 0, half)
  c.lineTo(128, 128)
  c.arc(128, 128, 115, PI, 3 * half)
  c.fill()
})
const check = mat(0xffffff, code, 1, 4, 0.07)
function disc(g, x, y, z, r, turn = 0) {
  let o = mesh(g, new T.CircleGeometry(r, 32), check, x, y, z)
  o.rotation.y = turn
}
function hinge(a, b, point, axis, angle, twist = 0.2) {
  const A = a.body,
    B = b.body
  const ax = cv(axis).unit(),
    joint = cv(point)
  const link = new C.ConeTwistConstraint(A, B, {
    pivotA: A.pointToLocalFrame(joint),
    pivotB: B.pointToLocalFrame(joint),
    axisA: A.vectorToLocalFrame(ax),
    axisB: B.vectorToLocalFrame(ax),
    angle,
    twistAngle: twist,
    collideConnected: false,
    maxForce: 90000,
  })
  // Cannon chooses a tangent separately for each local axis. At some
  // headings neither tangent is long enough to satisfy the twist stop.
  // Express one shared unit vector from the bind pose in both bone frames.
  const reference = Math.abs(ax.y) > 0.9 ? cv(v(1, 0, 0).applyQuaternion(a.target.rot)) : V(0, 1, 0)
  const tangent = ax.cross(reference).cross(ax).unit()
  const refA = A.vectorToLocalFrame(tangent),
    refB = B.vectorToLocalFrame(tangent)
  const update = link.update.bind(link)
  link.update = () => {
    if (idle(A, B)) return
    update()
    A.vectorToWorldFrame(refA, link.twistEquation.axisA)
    B.vectorToWorldFrame(refB, link.twistEquation.axisB)
  }
  sim.addConstraint(link)
  return link
}
// One flexion axis with a unilateral angular stop. The two reference
// vectors line up halfway through the allowed arc, not at the rest pose.
function flex(a, b, point, rot, knee) {
  const A = a.body,
    B = b.body,
    joint = cv(point)
  const side = v(1, 0, 0)
    .applyQuaternion(rot)
    .multiplyScalar(knee ? 1 : -1)
  const axis = cv(side),
    rest = knee ? 0.314 : 0.28,
    min = knee ? 0.025 : 0.035,
    max = knee ? 2.32 : 2.45
  const link = new C.HingeConstraint(A, B, {
    pivotA: A.pointToLocalFrame(joint),
    pivotB: B.pointToLocalFrame(joint),
    axisA: A.vectorToLocalFrame(axis),
    axisB: B.vectorToLocalFrame(axis),
    collideConnected: false,
    maxForce: 90000,
  })
  const ref = A.vectorToLocalFrame(cv(v(0, 1, 0).applyAxisAngle(side, (max + min) * 0.5 - rest)))
  const other = B.vectorToLocalFrame(V(0, 1, 0))
  const stop = new C.RotationalEquation(A, B, { maxForce: 90000 })
  stop.maxForce = 0
  stop.maxAngle = (max - min) * 0.5
  link.equations.push(stop)
  const update = link.update.bind(link)
  link.update = () => {
    if (idle(A, B)) return
    update()
    A.vectorToWorldFrame(ref, stop.axisA)
    B.vectorToWorldFrame(other, stop.axisB)
  }
  sim.addConstraint(link)
  return link
}
function register(o) {
  let { g, w, h, d, mass, cylinder, target } = o
  let shape = cylinder ? new C.Cylinder(w / 2, w / 2, h, 16) : new C.Box(V(w / 2, h / 2, d / 2))
  const body = new C.Body({
    mass,
    shape,
    position: cv(g.position),
    linearDamping: 0.11,
    angularDamping: 0.59,
    sleepSpeedLimit: 0.22,
    sleepTimeLimit: 0.55,
  })
  body.quaternion.copy(g.quaternion)
  o.body = body
  o.start = body.position.clone()
  o.rotation = body.quaternion.clone()
  const [sw, sd] = [w * 2.85 + 0.17, d * 2.79 + 0.17]
  o.sh = target ? blob(sw, sd) : shadow(0, 0, sw, sd)
  g.traverse((child) => {
    if (child.isMesh) lookup.set(child, o)
  })
  if (target) {
    body.actor = target
    body.collisionFilterGroup = 2
    target.parts.push(o)
    body.type = C.Body.STATIC
  }
  body.sleep()
  return o
}
// `bare` leaves out everything that is drawn. A `soldier` has a skin instead
// of clothes, and no hat: the helmet is part of the head.
function dummy(x, z, turn, id, { bare, soldier } = {}) {
  let target = { id, bare, fallen: false, parts: [] }
  everyone.push(target)
  const rot = new T.Quaternion().setFromAxisAngle(v(0, 1, 0), turn)
  target.rot = rot
  function pos(X, Y, Z = 0) {
    return v(X, Y, Z)
      .applyQuaternion(rot)
      .add(v(x, 0, z))
  }
  function segment(name, X, Y, Z, w, h, d, mass, sculpt, tilt = 0, pitch = 0) {
    const g = group(world)
    g.position.copy(pos(X, Y, Z))
    g.quaternion.copy(rot).multiply(new T.Quaternion().setFromEuler(new T.Euler(pitch, 0, tilt)))
    if (!bare && !soldier) sculpt(g)
    return register({ name, g: cast(batch(g)), w, h, d, mass, target })
  }
  const head = segment('Cabeça', 0, 1.684, 0.028, 0.202, 0.255, 0.218, 4.7, (g) => {
    loft(
      g,
      orange,
      [
        [-0.13, 0.002, 0.002, 0.039],
        [-0.125, 0.064, 0.067, 0.025],
        [-0.1, 0.079, 0.082, 0.023],
        [-0.065, 0.09, 0.103, 0.007],
        [-0.033, 0.099, 0.106, 0],
        [0.023, 0.103, 0.115, -0.005],
        [0.073, 0.094, 0.107, -0.008],
        [0.104, 0.071, 0.086, -0.012],
        [0.123, 0.044, 0.05, -0.015],
        [0.13, 0.002, 0.002],
      ],
      28,
      0.82,
    )
    for (let s of [-1, 1]) {
      cyl(g, charcoal, s * 0.098, -0.014, 0, 0.04, 0.022).rotation.z = half
      disc(g, s * 0.11, -0.014, 0, 0.035, s * half)
    }
    disc(g, 0, 0.049, 0.111, 0.032)

    cyl(g, rubber, 0, -0.137, -0.009, 0.064, 0.069)
  })
  const torso = segment('Tórax', 0, 1.345, 0, 0.373, 0.384, 0.231, 20, (g) => {
    loft(
      g,
      orange,
      [
        [-0.196, 0.091, 0.078],
        [-0.181, 0.141, 0.104],
        [-0.111, 0.161, 0.112],
        [-0.028, 0.19, 0.128],
        [0.04, 0.201, 0.131],
        [0.118, 0.196, 0.109],
        [0.153, 0.169, 0.098],
        [0.19, 0.083, 0.081],
        [0.195, 0, 0],
      ],
      24,
      0.69,
    )
    cyl(g, rubber, 0, 0.18, 0, 0.084, 0.022)
    cyl(g, steel, 0, 0.202, 0, 0.058, 0.019)
    for (let i = 0; i < 3; i++) {
      const r = 0.105 - i * 0.032
      let ring = mesh(g, new T.RingGeometry(r - 0.009, r, 48), rubber, 0, 0.012, 0.134 + i * 0.0005)
    }
    mesh(g, new T.CircleGeometry(0.021, 20), white, 0, 0.012, 0.137)
    disc(g, 0.114, 0.095, 0.108, 0.021)
    for (let s of [-1, 1]) {
      box(g, rubber, s * 0.096, -0.127, 0.108, 0.064, 0.014, 0.011, 0.003)
      sphere(g, rubber, s * 0.187, 0.094, 0, 0.077, 0.081, 0.079)
    }
  })
  const middle = segment('Abdômen', 0, 1.078, 0, 0.267, 0.154, 0.192, 6.5, (g) => {
    cyl(g, rubber, 0, 0, 0, 0.118, 0.19).scale.x = 1.15
    for (let i = -2; i < 3; i++) cyl(g, charcoal, 0, i * 0.031, 0, 0.121, 0.016).scale.x = 1.18
    box(g, orange, 0, 0, 0.111, 0.154, 0.106, 0.025, 0.011)
    disc(g, 0, 0, 0.126, 0.038)
  })
  const hip = segment('Quadril', 0, 0.921, 0, 0.321, 0.169, 0.201, 8, (g) => {
    loft(
      g,
      orange,
      [
        [-0.104, 0, 0],
        [-0.084, 0.105, 0.078],
        [-0.064, 0.145, 0.093],
        [0.024, 0.171, 0.112],
        [0.066, 0.163, 0.105],
        [0.086, 0.147, 0.094],
        [0.087, 0.003, 0.003],
      ],
      20,
      0.78,
    )
    cyl(g, rubber, 0, 0.062, 0, 0.11, 0.036).scale.x = 1.518
    box(g, steel, 0, 0.055, 0.107, 0.091, 0.045, 0.022, 0.009)
  })
  const up = v(0, 1, 0)
  const flesh = (link, parent, child, kind, side) => addMuscle(target, link, parent, child, kind, side)
  flesh(hinge(torso, head, pos(0, 1.55, 0.013), up, 0.71, 0.81), torso, head, 'neck')
  flesh(hinge(torso, middle, pos(0, 1.16), up, 0.44, 0.38), torso, middle, 'trunk')
  flesh(hinge(middle, hip, pos(0, 0.993), up, 0.39, 0.41), middle, hip, 'trunk')
  for (let s of [-1, 1]) {
    const footZ = s * 0.064 * (id === 2 ? -1 : 1)
    const thigh = segment(
      'Coxa',
      s * 0.136,
      0.675,
      0.03 + footZ * 0.31,
      0.143,
      0.38,
      0.167,
      6.75,
      (g) => {
        sphere(g, rubber, 0, 0.175, 0, 0.082, 0.079, 0.084)
        loft(
          g,
          orange,
          [
            [-0.17, 0.008, 0.008],
            [-0.157, 0.065, 0.069],
            [-0.105, 0.074, 0.08],
            [0.055, 0.092, 0.102],
            [0.136, 0.091, 0.098],
            [0.167, 0.077, 0.082],
            [0.17, 0.002, 0.003],
          ],
          18,
          0.88,
        )
        cyl(g, rubber, 0, -0.097, 0, 0.081, 0.031).scale.z = 1.11
        disc(g, 0, 0.061, 0.105, 0.035)
      },
      s * 0.17,
      -0.16 - footZ * 0.82,
    )
    const shin = segment(
      'Perna',
      s * 0.194,
      0.304,
      0.031 + footZ * 0.75,
      0.116,
      0.391,
      0.135,
      4.1,
      (g) => {
        sphere(g, rubber, 0, 0.168, 0, 0.071, 0.075, 0.073)
        box(g, charcoal, 0, 0.167, 0.055, 0.096, 0.093, 0.046, 0.021)
        cyl(g, orange, 0, -0.012, 0, 0.07, 0.284, 0.05)
        cyl(g, charcoal, 0, -0.13, 0, 0.054, 0.033)
        cyl(g, edge, 0, 0.071, 0, 0.068, 0.016)
        cyl(g, rubber, 0, -0.171, 0, 0.05, 0.078)
        disc(g, 0, 0.17, 0.08, 0.031)
      },
      s * 0.108,
      0.155 - footZ * 1.37,
    )
    const foot = segment('Pé', s * 0.217, 0.064, 0.048 + footZ, 0.136, 0.123, 0.273, 1.65, (g) => {
      box(g, rubber, 0, -0.026, 0, 0.136, 0.073, 0.272, 0.027)
      box(g, charcoal, 0, 0.016, -0.019, 0.13, 0.08, 0.226, 0.032)
      box(g, orange, 0, 0.008, 0.082, 0.125, 0.05, 0.095, 0.022)
      box(g, steel, 0, -0.029, 0.133, 0.094, 0.016, 0.008, 0.003)
    })
    flesh(hinge(hip, thigh, pos(s * 0.105, 0.86), up, 1.21, 0.41), hip, thigh, 'hip', s)
    flesh(
      flex(thigh, shin, pos(s * 0.17, 0.48, 0.066 + footZ * 0.54), rot, true),
      thigh,
      shin,
      'knee',
      s,
    )
    flesh(hinge(shin, foot, pos(s * 0.217, 0.121, footZ), up, 0.52, 0.3), shin, foot, 'ankle', s)
    const upper = segment(
      'Braço',
      s * 0.264,
      1.293,
      0.012,
      0.122,
      0.319,
      0.133,
      2.76,
      (g) => {
        sphere(g, rubber, 0, 0.14, 0, 0.075)
        cyl(g, orange, 0, -0.009, 0, 0.076, 0.232, 0.057)
        cyl(g, edge, 0, 0.092, 0, 0.077, 0.018)
        cyl(g, charcoal, 0, -0.088, 0, 0.063, 0.038)
        disc(g, 0, 0.035, 0.074, 0.039)
      },
      s * 0.187,
      -0.084,
    )
    const lower = segment(
      'Antebraço',
      s * 0.307,
      1.008,
      0.072,
      0.113,
      0.26,
      0.122,
      2,
      (g) => {
        sphere(g, rubber, 0, 0.137, 0, 0.066)
        cyl(g, orange, 0, 0, 0, 0.062, 0.212, 0.042)
        cyl(g, steel, 0, 0.092, 0, 0.063, 0.021)
        cyl(g, rubber, 0, -0.107, 0, 0.047, 0.045)
      },
      s * 0.088,
      -0.367,
    )
    const palm = segment(
      'Mão',
      s * 0.31,
      0.819,
      0.144,
      0.097,
      0.147,
      0.104,
      1.06,
      (g) => {
        box(g, charcoal, 0, 0, 0, 0.089, 0.143, 0.097, 0.031)
        box(g, orange, s * 0.029, 0.012, 0, 0.045, 0.098, 0.088, 0.018)
        for (let i = -1; i <= 1; i++) box(g, rubber, 0, -0.043, i * 0.029, 0.085, 0.055, 0.026, 0.011)
      },
      -s * 0.19,
      -0.31,
    )
    const socket = hinge(
      torso,
      upper,
      pos(s * 0.226, 1.436),
      v(s, 0, 0).applyQuaternion(rot),
      1.91,
      1.03,
    )
    flesh(socket, torso, upper, 'shoulder', s)
    flesh(flex(upper, lower, pos(s * 0.294, 1.14, 0.026), rot, false), upper, lower, 'elbow', s)
    hinge(lower, palm, pos(s * 0.32, 0.89, 0.121), up, 0.57, 0.39)
  }
  target.origin = v(x, 0, z)
  target.spawn = target.origin.clone()
  target.bindRot = rot.clone()
  target.inv = rot.clone().invert()
  target.bindInv = target.inv.clone()
  target.weapon = weaponProp(target)
  target.home = target.parts.map((o) =>
    o.g.position.clone().sub(target.origin).applyQuaternion(target.inv),
  )
  const hat = !bare && !soldier && headwear(id)
  if (hat) {
    target.hat = hat
    hat.owner = target
    hat.sh = shadow(0, 0, hat.w * 2.1, hat.d * 2.1)
    hat.body = new C.Body({
      mass: 0.23,
      shape: id === 0 ? new C.Cylinder(0.102, 0.17, hat.h, 12) : new C.Box(V(0.104, 0.054, 0.122)),
      collisionFilterGroup: 4,
      collisionFilterMask: 1,
      angularDamping: 0.45,
      linearDamping: 0.32,
      sleepSpeedLimit: 0.17,
      sleepTimeLimit: 0.38,
    })
    lookup.set(hat.g, hat)
  }
  if (soldier) enrol(target)
  prepareWardrobe(target)
  for (const o of target.parts)
    o.uniform.traverse((m) => {
      if (m.isMesh) lookup.set(m, o)
    })
  return target
}
// A prop has no trigger or projectile logic. While held it follows the
// hands. On release it becomes a separate rigid body with a central pivot.
let pistol = null
function weaponProp(a, small = false) {
  const pump = a.id === 1 && !small,
    // Only the player has one.
    sniper = a.id === 3 && !small
  const offset = small ? v(0, 0.04, -0.07) : v(0, 0.042, pump ? -0.179 : -0.122)
  const g = new T.Group()
  const model = small ? (pistol ??= handgun()).clone() : longGun(pump)
  model.position.copy(offset).negate()
  g.add(model)
  const d = small ? 0.21 : sniper ? 1.16 : pump ? 1.005 : 0.898
  const prop = {
    carrier: a,
    name: small ? 'Pistola' : sniper ? 'Sniper' : pump ? 'Escopeta' : 'Fuzil',
    small,
    g: cast(g),
    offset,
    h: small ? 0.14 : 0.19,
    sh: small ? shadow(0, 0, 0.26, 0.24) : shadow(0, 0, 0.77, 0.62),
    loose: false,
    body: new C.Body({
      mass: small ? 0.9 : 3.22,
      shape: new C.Box(V(small ? 0.02 : 0.04, small ? 0.07 : 0.095, d * 0.5)),
      collisionFilterGroup: 8,
      collisionFilterMask: 1,
      angularDamping: 0.59,
      linearDamping: 0.37,
      sleepSpeedLimit: 0.18,
      sleepTimeLimit: 0.44,
    }),
  }
  lookup.set(g, prop)
  return prop
}

function dropWeapon(a, direction, factor, direct) {
  const prop = a.weapon
  if (!a.patrol || prop.loose) return
  const b = prop.body
  prop.loose = true
  a.patrol.disarmedAt = a.time
  // A pistol can be knocked away before it has left the hip.
  prop.g.visible = prop.sh.visible = true
  b.position.copy(prop.g.position)
  b.quaternion.copy(prop.g.quaternion)
  b.aabbNeedsUpdate = true
  b.velocity.copy(a.parts[1].momentum)
  b.velocity.vadd(cv(direction).scale((direct ? 1.4 : 0.28) * factor), b.velocity)
  b.velocity.vadd(cv(v(-0.52, 0, 0.32).applyQuaternion(a.rot)), b.velocity)
  b.angularVelocity.set(1.4, -2.8, a.lean * 3.8)
  sim.addBody(b)
  b.wakeUp()
  sync(prop)
}
// Whoever attacks and is left without the long weapon has a pistol at the
// hip. The other one stays where it fell.
export function drawSidearm(a) {
  a.dropped = a.weapon
  a.weapon = a.sidearm ??= weaponProp(a, true)
  // The right one (-1) unless that arm is wounded.
  a.weapon.side = a.arm === -1 || a.hurt.armL ? 1 : -1
  a.weapon.sh.visible = false
  a.weapon.g.visible = false
  world.add(a.weapon.g)
}
// Opens the hand of someone who is down. Still at the belt, it stays there.
export function letGo(a, direction = v(0, 0, 1).applyQuaternion(a.rot), factor = 0.3) {
  const { hold } = a
  a.hold = null
  if (hold?.draw > 0.4) dropWeapon(a, direction, factor, false)
}
// On the way down the long weapon stays behind, also when the balance was
// lost long after the shot. A pistol goes along in a firm hand.
function keepGrip(a, direction, factor) {
  if (!a.patrol || a.weapon.loose) return
  if (!a.weapon.small || !a.hp) return dropWeapon(a, direction, factor, false)
  a.hold = grip(a, a.patrol.draw ?? 1)
  a.hold.turn.copy(a.weapon.g.quaternion)
  a.hold.aim = a.patrol.aim || 0
}
const ARMS = [7, 8, 9, 13, 14, 15]
// Whether that bone belongs to the arm with the pistol.
const holds = (a, { rigIndex: i }) => ARMS.includes(i) && (i < 10 ? -1 : 1) === gripSide(a)
// What makes an attacker let go: a solid hit on an arm that holds the weapon,
// or a grave wound high on the body. The training people drop it on any arm.
function losesGrip(a, o, shot) {
  if (a.collapse) return !a.hp || !a.weapon.small || holds(a, o) || a.temper.grit < 0.35
  if (!a.patrol?.brain) return a.kind === 'arm'
  const i = o.rigIndex
  if (!ARMS.includes(i)) return i < 2 && (a.hp <= 15 || (a.hp <= 29 && Math.abs(shot.x) > 0.45))
  // One hand is enough for the pistol.
  if (a.weapon.small && !holds(a, o)) return false
  return shot.edge < 0.85
}
// A bullet on the weapon itself, with nobody behind that point.
function jar(a, point, direction, factor) {
  const hands = a.weapon.small ? [gripSide(a) < 0 ? 9 : 15] : [9, 15]
  if (hands.some((i) => a.parts[i].g.position.distanceTo(point) < 0.1))
    return dropWeapon(a, direction, factor, true)
  const p = a.patrol
  p.kick = 2.2
  p.aim *= 0.3
  p.burst = 0
  p.gap = Math.max(p.gap, 0.4)
}
export function initPhysics(onLand) {
  let ground = new C.Body({ mass: 0, shape: new C.Plane() })
  ground.quaternion.setFromEuler(-half, 0, 0)
  sim.addBody(ground)
  if (onLand)
    ground.addEventListener('collide', ({ body, contact }) => {
      const a = body.actor
      if (!a?.fallen || !a.human || sim.time < a.landing) return
      const speed = Math.abs(contact.getImpactVelocityAlongNormal())
      if (speed < 1.55 || body.mass < 2) return
      const pt = body.position.vadd(body === contact.bi ? contact.ri : contact.rj)
      a.landing = sim.time + 0.22
      onLand(v(pt.x, 0.023, pt.z), clamp((speed * Math.sqrt(body.mass)) / 10, 0.3, 1))
    })
  dummy(0, 0, 0, 0)
  dummy(-1.93, -2.93, 0.39, 1)
  dummy(2.218, -1.71, -0.49, 2)
  everyone.forEach(sideline)
  // At the belt from the start, so nothing is made in the middle of a fall.
  for (const a of everyone.slice(0, CAST)) belongings(a)
  moveTo(here, true)
  rehearse(targets[0], roomFor)
}
// Keeps the joints of someone who is not in the scene yet.
function sideline(a) {
  a.links = sim.constraints.filter((c) => c.bodyA.actor === a)
  a.links.forEach((c) => sim.removeConstraint(c))
  return a
}
// Bodies of a place are made the first time someone goes there.
function furnish(p) {
  const block = ({ x, y, z, w, h, d }) =>
    new C.Body({ mass: 0, position: V(x, y, z), shape: new C.Box(V(w / 2, h / 2, d / 2)) })
  p.bodies = [...p.solids, ...p.limits].map(block)
  for (const wall of p.barricades) {
    wall.body = block({ ...wall, y: wall.h / 2 })
    wall.name = 'Barreira'
    wall.fixed = true
    lookup.set(wall.g, wall)
  }
  for (const o of p.movables) {
    o.name = o.cylinder ? 'Barril' : 'Caixa'
    register(o)
    p.glow.add(o.sh)
  }
}
function present(a, here) {
  for (const o of a.parts) {
    if (here) {
      world.add(o.g)
      sim.addBody(o.body)
    } else {
      o.g.removeFromParent()
      sim.removeBody(o.body)
    }
    o.sh.visible = here
  }
  if (a.skin) here ? world.add(a.skin) : a.skin.removeFromParent()
  if (here) a.links.forEach((c) => sim.addConstraint(c))
  else a.links.forEach((c) => sim.removeConstraint(c))
}
const CAST = 3
// Leaves the active place and enters another, with or without the cast.
export function moveTo(p, people) {
  resetPhysics()
  for (const a of targets) present(a, false)
  for (const b of [...(here.bodies || []), ...bodies.filter((o) => !o.target).map((o) => o.body)])
    sim.removeBody(b)
  enter(p)
  if (!p.bodies) furnish(p)
  for (const b of [...p.bodies, ...p.movables.map((o) => o.body)]) sim.addBody(b)
  targets.length = 0
  if (people) targets.push(...everyone.slice(0, CAST))
  for (const a of targets) present(a, true)
  bodies = [...p.movables, ...targets.flatMap((a) => a.parts)]
  resetPhysics()
}
function sync(o) {
  let { g, body, sh, h } = o
  g.position.copy(body.position)
  g.quaternion.copy(body.quaternion)
  sh.position.x = body.position.x
  sh.position.z = body.position.z
  let a = clamp(body.position.y - h / 2, 0, 2)
  sh.material.opacity = (o.target ? 0.71 : 0.93) * Math.exp(-a * 4.71)
  sh.scale.setScalar(1 + a * 0.66)
}
function loseHat(a, direction, force, direct = false) {
  const hat = a.hat
  if (!hat || hat.loose) return
  hat.loose = true
  const { g, body: b } = hat
  const head = a.parts[0]
  world.attach(g)
  hat.sh.visible = true
  b.position.copy(g.position)
  b.quaternion.copy(g.quaternion)
  b.aabbNeedsUpdate = true
  // It clears the actor's head before colliding with the other limbs.
  b.collisionFilterMask = 1
  hat.clearAt = sim.time + 0.245
  const side = head.body.vectorToWorldFrame(V(a.lean, 0, 0))
  b.velocity.copy(head.momentum)
  b.velocity.scale(0.58, b.velocity)
  b.velocity.vadd(cv(direction).scale(clamp(force, 0.45, 1.4) * (direct ? 3.25 : 1.26)), b.velocity)
  b.velocity.vadd(side.scale(direct ? 0.32 : 0.86), b.velocity)
  b.velocity.y = direct ? 1.46 : 0.91
  b.angularVelocity.set(direct ? -8 : -4.5, 2.4, a.lean * 4.6)
  sim.addBody(b)
  b.wakeUp()
  sync(hat)
}
export function resetPhysics(human = false, armed = false) {
  for (const wall of here.barricades) {
    wall.g.visible = wall.sh.visible = armed
    if (armed && !wall.body.world) sim.addBody(wall.body)
    if (!armed && wall.body?.world) sim.removeBody(wall.body)
  }
  for (const t of targets) {
    t.origin.copy(t.spawn)
    t.rot.copy(t.bindRot)
    t.inv.copy(t.bindInv)
    stand(t, human || armed)
    if (armed) {
      startPatrol(t)
      world.add(t.weapon.g)
    }
  }
  bodies.forEach(settle)
  updateActors(0)
  sim.broadphase.dirty = true
}
// Back on their feet, unhurt, with the hat on and nothing in the hands.
function stand(t, human) {
  relax(t)
  t.tip = t.landed = 0
  fasten(t)
  resetActor(t, human)
  putAway(t.weapon)
  if (t.dropped) {
    putAway((t.weapon = t.dropped))
    t.dropped = null
  }
  t.heel = null
  const hat = t.hat
  if (!hat) return
  if (hat.loose) sim.removeBody(hat.body)
  hat.loose = false
  hat.sh.visible = false
  hat.g.removeFromParent()
  hat.g.position.set(0, hat.height, 0)
  hat.g.quaternion.identity()
  if (t.human) t.parts[0].g.add(hat.g)
}
function putAway(weapon) {
  if (weapon.loose) sim.removeBody(weapon.body)
  weapon.loose = false
  weapon.previous = null
  weapon.sh.visible = false
  weapon.g.removeFromParent()
}
function settle(o) {
  let b = o.body
  b.position.copy(o.start)
  b.quaternion.copy(o.rotation)
  b.velocity.setZero()
  b.angularVelocity.setZero()
  b.force.setZero()
  b.torque.setZero()
  b.aabbNeedsUpdate = true
  if (o.target) {
    b.type = C.Body.STATIC
    b.invMass = 0
  }
  b.sleep()
  sync(o)
}
// One person walks into the scene, or is taken out of it. `ready` gives them
// something to do before the first pose.
export function arrive(a, at, yaw, ready) {
  dismiss(a)
  targets.push(a)
  bodies.push(...a.parts)
  present(a, true)
  a.origin.copy(at).setY(0)
  a.rot.setFromAxisAngle(v(0, 1, 0), yaw)
  a.inv.copy(a.rot).invert()
  stand(a, true)
  a.parts.forEach(settle)
  if (ready) ready(a)
  if (a.patrol && !a.weapon.loose) world.add(a.weapon.g)
  a.gravity = Math.abs(sim.gravity.y)
  animateActor(a, 0)
  for (const o of a.parts) sync(o)
  sim.broadphase.dirty = true
  return a
}
export function dismiss(a) {
  const i = targets.indexOf(a)
  if (i < 0) return
  stand(a, true)
  present(a, false)
  targets.splice(i, 1)
  bodies = bodies.filter((o) => o.target !== a)
}
// Those who only come to the yard, made the first time someone goes there.
// The number decides the weapon, the stance and the face.
const RANKS = [0, 1, 2, 0, 2, 1]
const soldiers = []
export function squadOf(n) {
  while (soldiers.length < n) {
    const a = dummy(0, 0, 0, RANKS[soldiers.length % RANKS.length], { soldier: true })
    everyone.pop()
    soldiers.push(offstage(sideline(a)))
  }
  return soldiers.slice(0, n)
}
function offstage(a) {
  for (const o of a.parts) {
    o.g.removeFromParent()
    sim.removeBody(o.body)
    o.sh.visible = false
  }
  a.weapon.sh.visible = false
  if (a.hat) a.hat.sh.visible = false
  return a
}
// Someone wounded on the ground runs out of strength.
export function expire(a) {
  a.hp = 0
  letGo(a)
  if (a.ground) giveWay(a)
}
// Bodies that are in the way go into the floor.
export function sinkInto(a, depth) {
  for (const o of a.parts) {
    const b = o.body
    b.type = C.Body.STATIC
    b.invMass = 0
    b.position.y -= depth
    b.aabbNeedsUpdate = true
    sync(o)
  }
  sim.broadphase.dirty = true
}
// The bones behind the player's own fall. Only the weapon that drops from
// the hands is drawn.
let double = null
function standIn() {
  const a = offstage(sideline(dummy(0, 0, 0, 0, { bare: true })))
  everyone.splice(everyone.indexOf(a), 1)
  // By number of the weapon. The pistol stays in the hand.
  a.kit = [null, a.weapon, weaponProp({ id: 1 }), weaponProp({ id: 3 })]
  for (const prop of a.kit.slice(2)) {
    prop.carrier = a
    prop.sh.visible = false
  }
  return a
}
// What someone wears and carries, the pistol included, and what falls from the
// hands of the player. Made ahead of time so nothing stops in a fight.
export function belongings(a) {
  a.sidearm ??= weaponProp(a, true)
  a.sidearm.sh.visible = false
  const things = [...a.parts, a.weapon, a.sidearm, a.hat].filter(Boolean).map((o) => o.g)
  return a.skin ? [...things, a.skin] : things
}
export function spareKit() {
  double ??= standIn()
  return double.kit.slice(1).map((prop) => prop.g)
}
export function dismissPlayer() {
  if (double) dismiss(double)
}
// Takes over from the player on foot. `pace` is the speed it was moving at,
// `held` the weapon in the hands, `hit` and `direction` the last bullet.
export function dropPlayer({ at, yaw, duck, pace, held, hit, direction }) {
  const a = (double ??= standIn())
  dismiss(a)
  a.weapon = a.kit[held.id] || a.kit[1]
  arrive(a, at, yaw + PI, () => {
    // Only what the pose reads. Nobody walks with this one.
    a.patrol = { posed: true, recovering: true, duck, walk: 0, weaving: 0, bob: 0, peek: 0, aim: 0 }
    a.weapon.loose = true
  })
  a.hp = 1
  a.pace = pace.clone()
  if (held.id) {
    const { g, offset } = a.weapon
    a.weapon.loose = false
    g.quaternion.copy(held.turn)
    g.position.copy(offset).applyQuaternion(held.turn).add(held.at)
    // The one with the player's own parts, which goes back to the hands later.
    g.children[0].visible = !held.model
    if (held.model) {
      held.model.position.copy(offset).negate()
      g.add(held.model)
    }
    world.add(g)
  } else a.weapon.sh.visible = false
  // The part of the body closest to where the bullet passed.
  const wanted = { head: [0], body: [1, 2, 3], leg: [4, 5, 10, 11] }[hit.part]
  let o = null
  for (const i of wanted) {
    const d = a.parts[i].g.position.distanceTo(hit.point)
    if (!o || d < o.d) o = { d, part: a.parts[i] }
  }
  const { part } = o
  const point = hit.point.clone()
  point.y = clamp(point.y, part.g.position.y - part.h * 0.4, part.g.position.y + part.h * 0.4)
  applyHit({ obj: part, point, normal: direction.clone().negate() }, direction, 1, 100)
  return a
}
export function updateActors(dt) {
  for (const a of targets) {
    if (!a.human) continue
    a.gravity = Math.abs(sim.gravity.y)
    if (a.ground && a.hp > 0 && dt > 0) {
      moveGround(a, dt)
      if (a.hold) grasp(a, dt)
    } else if (!a.fallen) {
      animateActor(a, dt)
      if (a.sway?.over) topple(a)
    } else continue
    for (const o of a.parts) sync(o)
    sim.broadphase.dirty = true
  }
}
export function alertActors(source = v(0, 1.64, 5)) {
  for (const a of targets) {
    // Whoever attacks minds the shots in enemy.js.
    if (!a.human || a.fallen || a.patrol?.brain) continue
    incoming(a, source)
    if (a.alert > 0.85 && a.since > 0.8) a.alert = 0
  }
}
function activate(a) {
  for (const p of a.parts) {
    const b = p.body
    b.type = C.Body.DYNAMIC
    b.updateMassProperties()
    b.updateInertiaWorld(true)
    b.wakeUp()
    if (a.human) {
      b.velocity.copy(p.momentum)
      b.angularVelocity.copy(p.spin)
    }
  }
}
// Is there space for this pose? Compares every bone with what stands around
// and with whoever else is lying there.
const GIRTH = 0.075
function roomFor(a, pos) {
  const inside = ({ aabb, aabbNeedsUpdate }, p) =>
    p.x > aabb.lowerBound.x - GIRTH &&
    p.x < aabb.upperBound.x + GIRTH &&
    p.y > aabb.lowerBound.y - GIRTH &&
    p.y < aabb.upperBound.y + GIRTH &&
    p.z > aabb.lowerBound.z - GIRTH &&
    p.z < aabb.upperBound.z + GIRTH
  for (const body of [...(here.bodies || []), ...[...here.barricades, ...here.movables].map((o) => o.body)]) {
    if (!body?.world) continue
    if (body.aabbNeedsUpdate) body.updateAABB()
    if (pos.some((p) => inside(body, p))) return false
  }
  for (const b of targets) {
    if (b === a) continue
    for (const i of [0, 1, 3, 5, 11])
      if (pos.some((p) => p.distanceTo(b.parts[i].g.position) < 0.24)) return false
  }
  return true
}
// Sitting or kneeling bends some joints further than a falling body may. When
// the ragdoll takes over, those limits start where the pose is and close in.
function loosen(a) {
  fasten(a)
  for (const c of sim.constraints) {
    if (c.bodyB.actor !== a || !c.twistEquation) continue
    c.update()
    // Every update copies these limits to the equations.
    for (const [eq, key] of [
      [c.coneEquation, 'angle'],
      [c.twistEquation, 'twistAngle'],
    ]) {
      const now = Math.acos(clamp(eq.axisA.dot(eq.axisB), -1, 1))
      if (now <= c[key]) continue
      a.loose.push({ c, key, limit: c[key] })
      c[key] = now + 0.02
    }
  }
}
function tighten(a, dt) {
  if (!a.loose?.length) return
  for (const l of a.loose) l.c[l.key] = Math.max(l.limit, l.c[l.key] - 2.2 * dt)
  a.loose = a.loose.filter((l) => l.c[l.key] > l.limit)
}
function fasten(a) {
  for (const l of a.loose || []) l.c[l.key] = l.limit
  a.loose = []
}
// Back to the ragdoll from a posture on the floor. Whoever still has strength
// doesn't go limp at once.
function giveWay(a) {
  const { posture } = a.ground
  a.ground = null
  activate(a)
  loosen(a)
  if (!a.hp || (posture !== 'kneel' && posture !== 'sit')) return
  tense(a, { ...buckling(a), roll: 0 })
}
// Still alive, but the last step didn't reach far enough.
function topple(a) {
  const { side, speed, weak } = a.sway
  a.fallen = true
  a.collapse = {
    duration: 0,
    knee: 0,
    side,
    plan: { ...a.sway, brace: 1, fade: 0.9, tone: { ...a.sway.tone, armL: 0.7, armR: 0.7 }, weak },
    impulses: [],
    direction: v(speed.x, 0, speed.z).applyQuaternion(a.rot).normalize(),
    factor: 0.4,
  }
}
function supportGround(a, direct) {
  relax(a)
  a.tip = 0
  captureGround(a, sim.constraints, roomFor, direct)
  for (const { body: b } of a.parts) {
    b.type = C.Body.STATIC
    b.invMass = 0
    b.sleep()
  }
  sim.broadphase.dirty = true
}
function release(a) {
  const { knee, impulses, direction, factor, plan, sit = 0 } = a.collapse
  if (knee || factor >= 0.65 || impulses.length > 1) loseHat(a, direction, factor)
  const stepped = !!a.sway
  a.collapse = a.sway = null
  keepGrip(a, direction, factor)
  activate(a)
  tense(a, plan)
  const chest = a.parts[1].body
  const pelvis = a.parts[3].body
  const response = a.reaction
  // Preserve some of the incoming stride when the feet lose purchase.
  const drift = cv(response.motion.clone().applyQuaternion(a.rot)).scale(0.38)
  drift.y = 0
  // A stagger already carries its own speed.
  if (!stepped) for (const { body } of a.parts) body.velocity.vadd(drift, body.velocity)
  if (knee) {
    // The torso continues across the yielding leg as support shifts.
    const unbalance = pelvis.vectorToWorldFrame(
      V(response.side, 0, (response.forward - 0.8) * 1.45 - 1.1 * sit),
    )
    chest.applyImpulse(unbalance.scale(6.4), V(0, 0.12, 0))
    pelvis.applyImpulse(unbalance.scale(3.2))
  }
  for (const { body, local, impulse } of impulses) {
    body.applyImpulse(impulse.scale(plan.punch), body.vectorToWorldFrame(local))
    limitSpin(body)
  }
}
// A strong character with a light wound goes down on one knee in control.
function kneelDown(a) {
  loseHat(a, a.collapse.direction, a.collapse.factor * 0.6)
  keepGrip(a, a.collapse.direction, a.collapse.factor * 0.6)
  a.collapse = a.sway = null
  supportGround(a, 'kneel')
}
function limitSpin(b) {
  if (b.angularVelocity.lengthSquared() > 196) {
    b.angularVelocity.normalize()
    b.angularVelocity.scale(14, b.angularVelocity)
  }
}
export function stepPhysics(dt) {
  for (const a of targets) {
    // Ground friction varies with the contact patch. Keep the short
    // withdrawal local to the foot and stop it once the heel is clear.
    if (a.heel) {
      const h = a.heel
      const retreat = h.origin.vsub(h.body.position).dot(h.front)
      h.age += dt
      if (h.age >= 0.16) a.heel = null
      else {
        const targetSpeed = clamp((h.distance - retreat) * 17, 0, 1.7)
        const speed = -h.body.velocity.dot(h.front)
        const change = clamp(targetSpeed - speed, -33 * dt, 68 * dt)
        if (change > 0 && retreat < h.distance && h.age < 0.12)
          h.body.applyImpulse(h.front.scale(-change * h.body.mass).vadd(V(0, change * 1.48, 0)))
        else if (change < 0 && retreat > h.distance * 0.65)
          h.body.applyImpulse(h.front.scale(-change * h.body.mass))
      }
    }
    if (!a.collapse) continue
    // Someone who falls while running keeps going for a moment.
    if (a.pace) a.origin.addScaledVector(a.pace, dt)
    animateActor(a, dt)
    for (const o of a.parts) sync(o)
    sim.broadphase.dirty = true
    if (a.since >= a.collapse.duration || a.sway?.over) {
      if (a.collapse.kneel && kneelFits(a, roomFor)) kneelDown(a)
      else release(a)
    }
  }
  for (const a of targets) {
    pull(a, dt)
    tighten(a, dt)
  }
  sim.step(dt)
  // Sleep a grounded, quiet articulated body as a unit. Per-bone sleep
  // alone can pin a limb while its neighbours still correct the joint.
  for (const a of targets) {
    if (!a.fallen || a.collapse || a.parts.every((p) => p.body.sleepState === C.Body.SLEEPING)) continue
    const still = a.parts.every(
      ({ body: b }) => b.velocity.lengthSquared() < 0.0049 && b.angularVelocity.lengthSquared() < 0.25,
    )
    a.quiet = still ? a.quiet + dt : 0
    // A resting body can rock on a folded elbow or a crate. Check the
    // entire core over a longer window instead of waiting for every
    // fingertip to be quiet in the same frame.
    const core = a.parts.slice(0, 4)
    const resting = core.every(
      ({ body: b }) => b.velocity.lengthSquared() < 0.052 && b.angularVelocity.lengthSquared() < 1.44,
    )
    a.supported = resting ? a.supported + dt : 0
    if (
      (a.quiet >= 0.36 || a.supported >= 0.69) &&
      // Contacts with the floor disappear as individual limbs sleep.
      (a.parts.some((p) => p.body.sleepState === C.Body.SLEEPING) ||
        sim.contacts.some(
          (c) => (c.bi.actor === a && c.bj.actor !== a) || (c.bj.actor === a && c.bi.actor !== a),
        ))
    ) {
      for (const part of a.parts) part.body.sleep()
      a.quiet = 0
    }
  }
  for (const { weapon, dropped } of targets) {
    if (weapon.loose) sync(weapon)
    if (dropped) sync(dropped)
  }
  for (const { hat } of targets)
    if (hat?.loose) {
      if (sim.time > hat.clearAt) hat.body.collisionFilterMask = -1
      sync(hat)
    }
  for (let o of bodies) if (o.body.type === C.Body.DYNAMIC) sync(o)
  // Rolling over with the pistol in the hand.
  for (const a of targets)
    if (a.hold && !a.ground && !a.collapse) {
      a.hold.aim *= Math.exp(-dt * 6)
      a.hold.level *= Math.exp(-dt * 6)
      grasp(a, dt)
    }
  for (const a of targets) {
    if (!a.human || !a.fallen || !a.hp || a.collapse || a.ground) continue
    const chest = a.parts[1].body,
      hip = a.parts[3].body
    const low = chest.position.y < 0.57 && hip.position.y < 0.54
    const stable = [chest, hip].every(
      (b) => b.velocity.lengthSquared() < 0.12 && b.angularVelocity.lengthSquared() < 3.24,
    )
    const supported =
      a.parts.some(({ body: b }) => b.sleepState === C.Body.SLEEPING) ||
      sim.contacts.some(
        (c) => (c.bi.actor === a && c.bj.actor !== a) || (c.bj.actor === a && c.bi.actor !== a),
      )
    // Propped against a wall or a crate they never get as low as that.
    a.leant = !low && hip.position.y < 0.75 && stable && supported ? a.leant + dt : 0
    a.floorTime = (low || a.leant > 0.6) && stable && supported ? a.floorTime + dt : 0
    if (a.floorTime >= 0.17 || a.parts.every((p) => p.body.sleepState === C.Body.SLEEPING))
      supportGround(a)
  }
}
function owner(node) {
  while (node && !lookup.has(node)) node = node.parent
  return lookup.get(node)
}
// The weapon and the forearms cross in front of the chest. For those who
// attack, a shot at the middle of the body goes through to the body.
function behind(hits, direction) {
  const h = hits[0],
    obj = owner(h.object)
  const held = obj?.carrier && !obj.loose,
    a = held ? obj.carrier : ARMS.includes(obj?.rigIndex) && obj.target
  if (!a || !a.patrol?.brain || a.fallen) return [h, obj]
  let arm = held ? null : [h, obj]
  for (const next of hits) {
    if (next.distance > h.distance + 0.5) break
    const o = owner(next.object)
    if (o?.target !== a) continue
    if (ARMS.includes(o.rigIndex)) arm ??= [next, o]
    else if (!arm || o.rigIndex > 3 || direct(read(o, next, direction))) return [next, o]
  }
  return arm || [h, obj]
}
// How far from the middle of its group each thing reaches. Nothing moves
// inside of the groups, so once is enough.
const extents = new WeakMap(),
  middle = v()
function extent(o, m) {
  o.updateMatrix()
  const own = m.clone().multiply(o.matrix)
  let r = 0
  if (o.isMesh) {
    if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere()
    const { center, radius } = o.geometry.boundingSphere
    r = middle.copy(center).applyMatrix4(own).length() + radius * own.getMaxScaleOnAxis()
  }
  for (const child of o.children) r = Math.max(r, extent(child, own))
  return r
}
const still = new T.Matrix4()
function within(ray, g) {
  let reach = 0.02
  for (const child of g.children) {
    if (!extents.has(child)) extents.set(child, extent(child, still) + 0.02)
    reach = Math.max(reach, extents.get(child))
  }
  const { origin, direction } = ray.ray,
    along = clamp(middle.subVectors(g.position, origin).dot(direction), 0, ray.far)
  return middle.addScaledVector(direction, -along).lengthSq() < reach * reach
}
// Whether the ray passes through the box around a piece of the scenery.
const way = new T.Box3(),
  end = v()
function crosses(ray, { area }) {
  return !area || (ray.far < 1e4 ? way.intersectsBox(area) : ray.ray.intersectsBox(area))
}
// Without `people` only the scenery and the loose cargo count.
export function hitTest(ray, people = true) {
  const objects = (people ? bodies : here.movables).map((o) => o.g)
  for (const wall of here.barricades) if (wall.g.visible) objects.push(wall.g)
  if (people) {
    for (const { patrol, weapon, dropped } of targets) {
      if (patrol && weapon.g.visible) objects.push(weapon.g)
      if (dropped) objects.push(dropped.g)
    }
    for (const { hat } of targets) if (hat?.loose) objects.push(hat.g)
  }
  // A bullet has a long list of things to compare with, and is close to one
  // or two of them. Only those are looked at in detail.
  const close = objects.filter((g) => within(ray, g))
  for (const g of close) g.updateMatrixWorld()
  if (ray.far < 1e4) way.setFromPoints([ray.ray.origin, ray.ray.at(ray.far, end)])
  for (const o of here.statics) if (crosses(ray, o.userData)) close.push(o)
  const hits = ray.intersectObjects(close, true)
  if (!hits.length) return null
  const [h, obj] = behind(hits, ray.ray.direction)
  const normal = h.face.normal.clone().transformDirection(h.object.matrixWorld)
  return { ...h, obj, normal, label: obj ? obj.name : normal.y > 0.8 ? 'Piso' : 'Estrutura' }
}
// The first shot in a place would also pay for sorting its walls and for the
// first search. Everything is still asleep here, so nothing moves.
export function limber() {
  const ray = new T.Raycaster(here.start.clone(), v(0, 0, -1), 0, 2)
  for (let i = 0; i < 240; i++) {
    ray.ray.direction.set(Math.sin(i), -0.1, Math.cos(i))
    ray.far = i % 8 ? 2 : Infinity
    hitTest(ray)
  }
  sim.step(1 / 120)
}
export function applyHit(hit, direction, factor, damage = 37, gun = weapons[0], central = true) {
  const o = hit.obj
  if (!o || o.fixed) return false
  const target = o.target,
    b = o.body
  if (o.carrier) {
    if (!o.loose && o.carrier.patrol?.brain && !o.carrier.fallen)
      jar(o.carrier, hit.point, direction, factor)
    else if (!o.loose) {
      o.carrier.hold = null
      dropWeapon(o.carrier, direction, factor, true)
    }
    else {
      b.wakeUp()
      b.applyImpulse(cv(direction).scale(2 * factor), cv(hit.point).vsub(b.position))
      limitSpin(b)
    }
    return false
  }
  if (o.owner) {
    if (!o.loose) loseHat(o.owner, direction, factor, true)
    else {
      b.wakeUp()
      b.applyImpulse(cv(direction).scale(0.5 * factor), cv(hit.point).vsub(b.position))
      limitSpin(b)
    }
    return false
  }
  const leg = ['Coxa', 'Perna', 'Pé'].includes(o.name)
  const impulse = target ? Math.min(o.mass * (leg ? 2.45 : 3.35), leg ? 12 : 24) : o.cylinder ? 23 : 8
  const first = target && !target.fallen
  const shot = target?.human ? read(o, hit, direction) : null,
    fatal = !!shot && decisive(o, shot, gun, central)
  if (target?.human) mark(target, o, shot, sim.time)
  if (first && target.human) {
    target.alert = 8
    const load = gun.legLoad * (central ? 1 : 0.5)
    wound(target, o, hit, direction, damage, factor, load, shot, fatal)
    if (o.rigIndex === 0) loseHat(target, direction, factor)
    if (losesGrip(target, o, shot)) dropWeapon(target, direction, factor, false)
    if (!target.collapse) return false
    target.fallen = true
    target.collapse.duration *= clamp(Math.sqrt(9.81 / Math.abs(sim.gravity.y)), 0.72, 1.75)
    target.collapse.impulses = []
    target.collapse.direction = direction.clone()
    target.collapse.factor = factor
    // One foot gone and nothing else. Not everyone falls flat.
    const slow = target.parts[3].momentum.length() < 0.9 && !target.pace
    target.collapse.kneel =
      target.hp > 0 &&
      ['foot', 'ankle', 'thigh'].includes(target.sore.spot) &&
      slow &&
      !(target.hurt.legL && target.hurt.legR) &&
      !target.collapse.sit &&
      strength(target) > 0.6 &&
      target.temper.grit > (target.sore.spot === 'thigh' ? 0.75 : 0.42)
  } else if (target?.human && target.hp > 0) {
    // A downed NPC may still have health. Each pellet transfers damage
    // once, without restarting the collapse or standing the actor up.
    takeDamage(target, o, damage, fatal)
    target.floorTime = target.landed = 0
    if (target.hold && (!target.hp || strength(target) < 0.3 || holds(target, o)))
      letGo(target, direction, factor)
    if (target.ground) giveWay(target)
  }
  if (target?.collapse) {
    // Keep the hit in bone coordinates while the last support step plays.
    // Pellets in a single volley share that step and each transfer momentum.
    const fall = target.collapse
    if (target.sway) {
      if (first) return true
      const plan = foresee(target, o, shot, direction, factor, true)
      jolt(target, plan, direction, factor, leg ? (o.rigIndex < 10 ? -1 : 1) : 0)
      if (!fatal) return false
      // The next one through the head switches everything off.
      Object.assign(fall.plan, plan, { tone: plan.hold ? {} : plan.tone, punch: 0.8 })
      fall.duration = target.since
    }
    if (o.name === 'Pé' && (o.rigIndex < 10 ? -1 : 1) === fall.knee) target.foot = fall.knee
    const impulseScale = (fall.knee ? 0.43 : 1.12) * factor
    fall.impulses.push({
      body: b,
      local: b.pointToLocalFrame(cv(hit.point)).scale(0.78),
      impulse: cv(direction).scale(impulse * impulseScale),
    })
    if (target.since > 0.055) release(target)
    return first
  }
  if (first) {
    target.fallen = true
    activate(target)
    const chest = target.parts[1].body,
      pelvis = target.parts[3].body
    const sign = target.parts.indexOf(o) < 10 ? -1 : 1
    const lateral = pelvis.vectorToWorldFrame(V(1, 0, 0))
    const front = pelvis.vectorToWorldFrame(V(0, 0, 1))
    const contact = cv(hit.point).vsub(chest.position)
    const side = clamp(contact.dot(lateral), -0.26, 0.26)
    const response = (target.reaction = balance(
      target,
      leg,
      leg ? sign : side < 0 ? -1 : 1,
      factor,
      true,
    ))
    const sway = response.side
    if (leg) {
      // Loss of support on one side. The ankle can move while the
      // opposite foot remains loaded. No forced torso rotation.
      const i = sign < 0 ? 4 : 10
      const flexion = clamp(factor, 0.34, 1.35)
      if (o.name === 'Pé') {
        // Free the heel before the thigh turns. The opposite foot bears
        // the load while the torso tips over the forward edge of support.
        const ankle = target.parts[i + 2].body
        target.heel = {
          body: ankle,
          front,
          origin: ankle.position.clone(),
          age: 0,
          distance: (0.1 + 0.085 * flexion) * response.step,
        }
        ankle.applyImpulse(front.scale(-2.45 * flexion).vadd(V(0, 2.65 * flexion, 0)))
        target.parts[i + 1].body.applyImpulse(front.scale(-3.6 * flexion), V(0, -0.13, 0))
        target.parts[i].body.applyImpulse(front.scale(3.2 * flexion), V(0, -0.13, 0))
        chest.applyImpulse(
          front.scale(10.55 + 3.25 * response.forward).vadd(lateral.scale(sway * 8)),
          V(0, 0.12, 0),
        )
        pelvis.applyImpulse(front.scale(5.7 + 1.45 * response.forward).vadd(lateral.scale(sway * 5.6)))
      } else {
        target.parts[i].body.applyImpulse(front.scale(4 * flexion), V(0, -0.15, 0))
        target.parts[i + 1].body.applyImpulse(front.scale(-4.5 * flexion), V(0, -0.14, 0))
        pelvis.applyImpulse(
          lateral.scale(sway * 5.7 * flexion).vadd(front.scale(-2.4)),
          lateral.scale(sign * 0.1),
        )
        chest.applyImpulse(front.scale(4.6 * response.forward).vadd(lateral.scale(sway * 6.2)))
      }
    } else {
      let d = cv(direction)
      d.y *= 0.25
      chest.applyImpulse(
        d.scale(25 * factor).vadd(lateral.scale(7.8 * sway)),
        lateral.scale(side * 0.72 + 0.22 * response.turn),
      )
      pelvis.applyImpulse(d.scale(6 * factor))
    }
    for (const i of [7, 13]) {
      const sideSign = i === 7 ? -1 : 1
      target.parts[i].body.applyImpulse(
        lateral
          .scale(sideSign * (leg ? 2.7 : 1.6) * response.reach)
          .vadd(front.scale(1.9 * response.forward + sideSign * 6 * response.turn)),
        V(0, -0.13, 0),
      )
    }
  }
  if (target) {
    if (target.tension) weaken(target, o, fatal)
    for (const part of target.parts) part.body.wakeUp()
    target.quiet = target.supported = 0
  } else b.wakeUp()
  const offset = cv(hit.point).vsub(b.position)
  offset.scale(0.78, offset)
  b.applyImpulse(cv(direction).scale(impulse * factor), offset)
  limitSpin(b)
  return !!first
}
export function downCount() {
  return targets.filter((t) => t.fallen).length
}
function pushOutBox(pos, x, z, hx, hz, radius) {
  const cx = clamp(pos.x, x - hx, x + hx)
  const cz = clamp(pos.z, z - hz, z + hz)
  const dx = pos.x - cx
  const dz = pos.z - cz
  const d2 = dx * dx + dz * dz
  if (d2 >= radius * radius) return
  if (d2 > 1e-8) {
    const d = Math.sqrt(d2)
    pos.x = cx + (dx / d) * radius
    pos.z = cz + (dz / d) * radius
  } else {
    const left = pos.x - (x - hx)
    const right = x + hx - pos.x
    const back = pos.z - (z - hz)
    const front = z + hz - pos.z
    const m = Math.min(left, right, back, front)
    if (m === left) pos.x = x - hx - radius
    else if (m === right) pos.x = x + hx + radius
    else if (m === back) pos.z = z - hz - radius
    else pos.z = z + hz + radius
  }
}
export function resolvePlayerCollision(pos, radius = 0.35, others = targets) {
  const { floor, solids, barricades, movables } = here
  pos.x = clamp(pos.x, floor.minX, floor.maxX)
  pos.z = clamp(pos.z, floor.minZ, floor.maxZ)
  for (let pass = 0; pass < 2; pass++) {
    for (const s of solids) {
      if (s.y - s.h * 0.5 > 1.7 || s.y + s.h * 0.5 < 0) continue
      pushOutBox(pos, s.x, s.z, s.w * 0.5, s.d * 0.5, radius)
    }
    for (const wall of barricades) {
      if (!wall.g.visible) continue
      pushOutBox(pos, wall.x, wall.z, wall.w * 0.5, wall.d * 0.5, radius)
    }
    for (const prop of movables) {
      if (!prop.body) continue
      const p = prop.body.position
      if (p.y > 1.6) continue
      if (prop.cylinder) {
        const r = prop.w * 0.5 + radius
        const dx = pos.x - p.x
        const dz = pos.z - p.z
        const d2 = dx * dx + dz * dz
        if (d2 < r * r) {
          const d = Math.sqrt(d2) || 1
          pos.x = p.x + (dx / d) * r
          pos.z = p.z + (dz / d) * r
        }
      } else {
        pushOutBox(pos, p.x, p.z, prop.w * 0.5, prop.d * 0.5, radius)
      }
    }
    // The player has a visible body now and walks around anyone standing.
    for (const a of others) {
      if (a.fallen) continue
      const p = a.parts[3].g.position,
        r = radius + 0.24,
        d = Math.hypot(pos.x - p.x, pos.z - p.z)
      if (d >= r || d < 1e-4) continue
      pos.x = p.x + ((pos.x - p.x) / d) * r
      pos.z = p.z + ((pos.z - p.z) / d) * r
    }
    pos.x = clamp(pos.x, floor.minX, floor.maxX)
    pos.z = clamp(pos.z, floor.minZ, floor.maxZ)
  }
  return pos
}
