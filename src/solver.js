import * as C from 'cannon-es'
// The same method and the same results as the solver of the library, in the
// same order, but what stays the same between iterations is worked out once
// and kept in plain arrays. It is most of the cost of someone falling.
const STRIDE = 20
let rows = new Float64Array(STRIDE * 512),
  terms = new Float64Array(6 * 512),
  ends = new Int32Array(2 * 512),
  speeds = new Float64Array(6 * 64),
  slots = new Int32Array(256)
const involved = [],
  spun = new C.Vec3()
const still = (b) => b.type !== C.Body.DYNAMIC || b.sleepState === C.Body.SLEEPING
// Joints of those who stand or rest have nothing to solve.
export const idle = (a, b) => still(a) && still(b)

function slot(b) {
  let k = slots[b.index]
  if (k < 0) {
    k = slots[b.index] = involved.length
    involved.push(b)
    b.updateSolveMassProperties()
  }
  return k * 6
}
export class Solver extends C.GSSolver {
  addEquation(eq) {
    if (!idle(eq.bi, eq.bj)) super.addEquation(eq)
  }
  solve(dt, world) {
    const { equations, tolerance, iterations } = this,
      n = equations.length,
      count = world.bodies.length
    if (!n) return 0
    if (rows.length < n * STRIDE) {
      rows = new Float64Array(n * STRIDE * 2)
      terms = new Float64Array(n * 12)
      ends = new Int32Array(n * 4)
    }
    if (slots.length < count) slots = new Int32Array(count * 2)
    slots.fill(-1, 0, count)
    involved.length = 0
    for (let j = 0; j < n; j++) {
      const eq = equations[j]
      ends[j * 2] = slot(eq.bi)
      ends[j * 2 + 1] = slot(eq.bj)
    }
    if (speeds.length < involved.length * 6) speeds = new Float64Array(involved.length * 12)
    speeds.fill(0, 0, involved.length * 6)
    // A row: linear and angular part of each body, the turn each one gets and
    // both masses. The numbers of the equation itself go in `terms`.
    for (let j = 0, r = 0; j < n; j++, r += STRIDE) {
      const eq = equations[j],
        { bi, bj, jacobianElementA: A, jacobianElementB: B } = eq
      const b = eq.computeB(dt)
      rows[r] = A.spatial.x
      rows[r + 1] = A.spatial.y
      rows[r + 2] = A.spatial.z
      rows[r + 3] = A.rotational.x
      rows[r + 4] = A.rotational.y
      rows[r + 5] = A.rotational.z
      rows[r + 6] = B.spatial.x
      rows[r + 7] = B.spatial.y
      rows[r + 8] = B.spatial.z
      rows[r + 9] = B.rotational.x
      rows[r + 10] = B.rotational.y
      rows[r + 11] = B.rotational.z
      bi.invInertiaWorldSolve.vmult(A.rotational, spun)
      rows[r + 12] = spun.x
      rows[r + 13] = spun.y
      rows[r + 14] = spun.z
      let c = bi.invMassSolve + bj.invMassSolve
      c += spun.dot(A.rotational)
      bj.invInertiaWorldSolve.vmult(B.rotational, spun)
      rows[r + 15] = spun.x
      rows[r + 16] = spun.y
      rows[r + 17] = spun.z
      c += spun.dot(B.rotational)
      rows[r + 18] = bi.invMassSolve
      rows[r + 19] = bj.invMassSolve
      const e = j * 6
      terms[e] = b
      terms[e + 1] = 1 / (c + eq.eps)
      terms[e + 2] = eq.eps
      terms[e + 3] = 0
      terms[e + 4] = eq.minForce
      terms[e + 5] = eq.maxForce
    }
    const R = rows,
      W = speeds,
      E = terms
    let iter = 0
    for (; iter < iterations; iter++) {
      let total = 0
      for (let j = 0, r = 0, e = 0; j < n; j++, r += STRIDE, e += 6) {
        const a = ends[j * 2],
          b = ends[j * 2 + 1],
          push = E[e + 3],
          least = E[e + 4],
          most = E[e + 5]
        const now =
          R[r] * W[a] +
          R[r + 1] * W[a + 1] +
          R[r + 2] * W[a + 2] +
          (R[r + 3] * W[a + 3] + R[r + 4] * W[a + 4] + R[r + 5] * W[a + 5]) +
          (R[r + 6] * W[b] +
            R[r + 7] * W[b + 1] +
            R[r + 8] * W[b + 2] +
            (R[r + 9] * W[b + 3] + R[r + 10] * W[b + 4] + R[r + 11] * W[b + 5]))
        let d = E[e + 1] * (E[e] - now - E[e + 2] * push)
        if (push + d < least) d = least - push
        else if (push + d > most) d = most - push
        E[e + 3] += d
        total += d > 0 ? d : -d
        const p = R[r + 18] * d,
          q = R[r + 19] * d
        W[a] += p * R[r]
        W[a + 1] += p * R[r + 1]
        W[a + 2] += p * R[r + 2]
        W[a + 3] += d * R[r + 12]
        W[a + 4] += d * R[r + 13]
        W[a + 5] += d * R[r + 14]
        W[b] += q * R[r + 6]
        W[b + 1] += q * R[r + 7]
        W[b + 2] += q * R[r + 8]
        W[b + 3] += d * R[r + 15]
        W[b + 4] += d * R[r + 16]
        W[b + 5] += d * R[r + 17]
      }
      if (total * total < tolerance * tolerance) break
    }
    for (let i = 0, k = 0; i < involved.length; i++, k += 6) {
      const { velocity: v, angularVelocity: w, linearFactor: f, angularFactor: g } = involved[i]
      v.x += W[k] * f.x
      v.y += W[k + 1] * f.y
      v.z += W[k + 2] * f.z
      w.x += W[k + 3] * g.x
      w.y += W[k + 4] * g.y
      w.z += W[k + 5] * g.z
    }
    const inverse = 1 / dt
    for (let j = 0; j < n; j++) equations[j].multiplier = E[j * 6 + 3] * inverse
    return iter
  }
}
