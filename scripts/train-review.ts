import { writeFileSync } from 'node:fs'
import { generate } from '../evaluation/review-batches'
import { forImport } from '../src/core/match'
import { reviewSignals, signalNames } from '../src/core/reviewSignals'

// Logistic gradient boosting with shallow CART trees, integer signal bins and L2 leaf shrinkage.
const train = generate('train').flatMap(({ data, truth }) => {
  const read = reviewSignals(data)
  return forImport(data)
    .filter((r) => r.status === 'Review')
    .map((r) => ({
      x: read(r).values,
      y: Number(data.payments[r.p!].id !== truth[r.i!]),
    }))
})
const n = train.length,
  cols = signalNames.map((_, k) => Int16Array.from(train, (row) => row.x[k] + 1))
const count = train.reduce((s, t) => s + t.y, 0)
const round = (v: number) => +v.toFixed(7)
const base = round(Math.log(count / (n - count)))
const pred = new Float64Array(n).fill(base),
  g = new Float64Array(n),
  h = new Float64Array(n)
const treeCount = 64,
  depth = 3,
  shrinkage = 0.12,
  lambda = 4,
  minLeaf = 55,
  bins = 122
const quality = (v: number, w: number) => (v * v) / (w + lambda)
// Preorder nodes store feature, split bin (unshifted) and right child. Left child is next.
function grow(ids: number[], level: number, tree: number[][]) {
  let G = 0,
    H = 0
  for (const i of ids) {
    G += g[i]
    H += h[i]
  }
  let gain = 1e-7,
    split = -1,
    feature = -1
  if (level < depth && ids.length >= minLeaf * 2) {
    const C = new Uint32Array(bins),
      U = new Float64Array(bins),
      V = new Float64Array(bins)
    for (let f = 0; f < cols.length; f++) {
      const col = cols[f]
      C.fill(0)
      U.fill(0)
      V.fill(0)
      for (const i of ids) {
        const b = col[i]
        C[b]++
        U[b] += g[i]
        V[b] += h[i]
      }
      let c = 0,
        u = 0,
        v = 0
      for (let b = 0; b < bins - 1; b++) {
        if (!C[b]) continue
        c += C[b]
        u += U[b]
        v += V[b]
        if (c < minLeaf || ids.length - c < minLeaf) continue
        const value = quality(u, v) + quality(G - u, H - v) - quality(G, H)
        if (value > gain + 1e-8) {
          gain = value
          split = b
          feature = f
        }
      }
    }
  }
  if (feature < 0) {
    const update = round((shrinkage * G) / (H + lambda))
    tree.push([update])
    for (const i of ids) pred[i] += update
    return
  }
  const branch = [feature, split - 1, 0],
    left: number[] = [],
    right: number[] = []
  tree.push(branch)
  for (const i of ids) (cols[feature][i] <= split ? left : right).push(i)
  grow(left, level + 1, tree)
  branch[2] = tree.length
  grow(right, level + 1, tree)
}
const trees: number[][][] = [],
  ids = train.map((_, i) => i)
for (let k = 0; k < treeCount; k++) {
  for (let i = 0; i < n; i++) {
    const p = 1 / (1 + Math.exp(-pred[i]))
    g[i] = train[i].y - p
    h[i] = p * (1 - p)
  }
  const tree: number[][] = []
  grow(ids, 0, tree)
  trees.push(tree)
}
console.log({ batches: 960, proposals: n, errors: count, treeCount, depth })
writeFileSync('src/core/review-trees.json', JSON.stringify({ signalNames, base, trees }) + '\n')
