/**
 * G0355 – Melody Maze
 * Grid pathfinding (A* / BFS) for click/tap navigation and solvability verification.
 */

const DIRS = [
  { dx: 1, dy: 0 },
  { dx: -1, dy: 0 },
  { dx: 0, dy: 1 },
  { dx: 0, dy: -1 },
];

/**
 * Find shortest grid path from (startX, startY) to (goalX, goalY).
 * @param {number} width
 * @param {number} height
 * @param {(x:number, y:number)=>boolean} isWalkable
 * @param {number} startX
 * @param {number} startY
 * @param {number} goalX
 * @param {number} goalY
 * @returns {{x:number, y:number}[] | null}
 */
export function findGridPath(width, height, isWalkable, startX, startY, goalX, goalY) {
  if (startX === goalX && startY === goalY) return [];
  if (goalX < 0 || goalY < 0 || goalX >= width || goalY >= height) return null;
  if (!isWalkable(goalX, goalY)) return null;

  const total = width * height;
  const gScore = new Float64Array(total).fill(Infinity);
  const fScore = new Float64Array(total).fill(Infinity);
  const cameFrom = new Int32Array(total).fill(-1);
  const closed = new Uint8Array(total);

  const startIdx = startY * width + startX;
  const goalIdx = goalY * width + goalX;
  gScore[startIdx] = 0;
  fScore[startIdx] = Math.abs(goalX - startX) + Math.abs(goalY - startY);

  const open = [startIdx];

  while (open.length > 0) {
    let bestPos = 0;
    for (let i = 1; i < open.length; i++) {
      if (fScore[open[i]] < fScore[open[bestPos]]) bestPos = i;
    }
    const current = open[bestPos];
    if (current === goalIdx) {
      const path = [];
      let cur = goalIdx;
      while (cur !== startIdx && cur !== -1) {
        path.push({ x: cur % width, y: Math.floor(cur / width) });
        cur = cameFrom[cur];
      }
      path.reverse();
      return path;
    }

    open.splice(bestPos, 1);
    closed[current] = 1;

    const cx = current % width;
    const cy = Math.floor(current / width);

    for (const { dx, dy } of DIRS) {
      const nx = cx + dx;
      const ny = cy + dy;
      if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
      if (!isWalkable(nx, ny)) continue;

      const nIdx = ny * width + nx;
      if (closed[nIdx]) continue;

      const tentativeG = gScore[current] + 1;
      if (tentativeG < gScore[nIdx]) {
        cameFrom[nIdx] = current;
        gScore[nIdx] = tentativeG;
        fScore[nIdx] = tentativeG + Math.abs(goalX - nx) + Math.abs(goalY - ny);
        if (!open.includes(nIdx)) open.push(nIdx);
      }
    }
  }

  return null;
}

/**
 * Flood-fill reachability check from a starting coordinate.
 */
export function getReachableSet(width, height, isWalkable, startX, startY) {
  const visited = new Set();
  const queue = [{ x: startX, y: startY }];
  visited.add(`${startX},${startY}`);

  let head = 0;
  while (head < queue.length) {
    const { x, y } = queue[head++];
    for (const { dx, dy } of DIRS) {
      const nx = x + dx;
      const ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
      const key = `${nx},${ny}`;
      if (visited.has(key)) continue;
      if (!isWalkable(nx, ny)) continue;
      visited.add(key);
      queue.push({ x: nx, y: ny });
    }
  }
  return visited;
}
