// Раскладываем готовые поддеревья Markmap, не поворачивая текст узлов.
const RADIAL_GAP = 36;
const FAN_HANDLE = RADIAL_GAP / 3;
const RADIAL_CIRCLE_OFFSET = 7;
const RADIAL_DIRECTIONS = [[], [[1, 0]], [[1, 0], [-1, 0]],
  [[1, 0], [-0.5, Math.sqrt(3) / 2], [-0.5, -Math.sqrt(3) / 2]], [[1, 0], [0, 1], [-1, 0], [0, -1]]];

function radialDirections(count, bearing = 0) {
  const rays = RADIAL_DIRECTIONS[count];
  if (!bearing) return rays;
  return rays?.map(([x, y]) => {
    if (bearing === 1) return [-y || 0, x];
    if (bearing === 2) return [-x || 0, -y || 0];
    return [y, -x || 0];
  });
}

function radialFlow([dx, dy]) {
  return Math.abs(dx) >= Math.abs(dy) ? [Math.sign(dx), 0] : [0, Math.sign(dy)];
}

function graphNodes(d, nodes = []) {
  nodes.push(d);
  if (!d.payload.fold) for (const c of d.children) graphNodes(c, nodes);
  return nodes;
}

const emptyGraphBounds = () => ({ x1: Infinity, y1: Infinity, x2: -Infinity, y2: -Infinity });

function includeGraphPoint(b, x, y) {
  b.x1 = Math.min(b.x1, x); b.x2 = Math.max(b.x2, x);
  b.y1 = Math.min(b.y1, y); b.y2 = Math.max(b.y2, y);
}

function graphBounds(nodes, b = emptyGraphBounds()) {
  for (const { state: { rect: r, size, flow }, children } of nodes) {
    const dy = children.length ? flow?.[1] : 0, clearance = RADIAL_CIRCLE_OFFSET + 7;
    b.x1 = Math.min(b.x1, r.x); b.x2 = Math.max(b.x2, r.x + r.width);
    b.y1 = Math.min(b.y1, r.y - (dy < 0 ? clearance : 0));
    b.y2 = Math.max(b.y2, r.y + size[1] + (dy > 0 ? clearance : 0));
  }
  return b;
}

// Rectangular sibling lanes leave room for the entire subtree; x is parent-relative until placement.
function packRadialColumn(d, dy, edge) {
  const { rect, size } = d.state;
  rect.y = dy > 0 ? edge : edge - size[1];
  let width = 0;
  if (!d.payload.fold) {
    const next = edge + dy * (size[1] + RADIAL_GAP);
    for (const c of d.children) {
      const span = packRadialColumn(c, dy, next);
      c.state.rect.x = width + span / 2;
      width += span + RADIAL_GAP;
    }
    width = Math.max(0, width - RADIAL_GAP);
    for (const c of d.children) c.state.rect.x -= width / 2;
  }
  return Math.max(rect.width, width);
}

function placeRadialColumn(d, x) {
  d.state.rect.x = x - d.state.rect.width / 2;
  if (!d.payload.fold) for (const c of d.children) placeRadialColumn(c, x + c.state.rect.x);
}

function layoutRays(d, bounds = emptyGraphBounds()) {
  if (d.payload.fold) return;
  const bushes = new Map();
  d.children.forEach((child, i) => {
    const id = child.payload.bush ?? i;
    if (!bushes.has(id)) bushes.set(id, []);
    bushes.get(id).push(child);
  });
  const directions = radialDirections(bushes.size, d.payload.ref?.bearing);
  if (!directions?.length) return;
  const { rect: r, size } = d.state;
  const cx = r.x + r.width / 2, cy = r.y + size[1] / 2;
  [...bushes.keys()].sort((a, b) => a - b).forEach((id, i) => {
    const ray = directions[i], [dx, dy] = ray, children = bushes.get(id);
    const fan = children.length > 1;
    const flow = radialFlow(ray), [fx, fy] = flow;
    const side = fy ? -fy : fx, sx = -side * dy, sy = side * dx;
    let span = 0;
    const branches = children.map((child) => {
      const { rect: c, size } = child.state;
      const x = c.x + c.width / 2, y = c.y + size[1] / 2;
      const nodes = graphNodes(child);
      if (fy) {
        packRadialColumn(child, fy, fy > 0 ? c.y : c.y + size[1]);
        placeRadialColumn(child, x);
      }
      for (const { state } of nodes) {
        state.flow = flow;
        if (fx < 0) {
          state.rect.x = 2 * x - state.rect.x - state.rect.width;
          state.mirrored = true;
        }
      }
      const b = graphBounds(nodes);
      const min = (nx, ny) => nx * ((nx < 0 ? b.x2 : b.x1) - x) + ny * ((ny < 0 ? b.y2 : b.y1) - y);
      let lane = 0;
      if (fan) {
        lane = span - min(sx, sy);
        span = lane - min(-sx, -sy) + RADIAL_GAP;
      }
      return { child, nodes, x, y, min, lane };
    });
    const middle = fan ? (span - RADIAL_GAP) / 2 : 0;
    let front = Infinity;
    for (const { min } of branches) front = Math.min(front, min(dx, dy));
    let dist = (fan ? 2 : 1) * RADIAL_GAP + Math.abs(dx) * r.width / 2 + Math.abs(dy) * size[1] / 2 - front;
    // В секторе луча должны остаться и поддеревья, и точки разветвления перед ними.
    for (const [ox, oy] of directions) {
      const nx = dx - ox, ny = dy - oy;
      if (!nx && !ny) continue;
      const projection = dx * nx + dy * ny, across = sx * nx + sy * ny;
      for (const { min, lane } of branches) {
        const edge = fan ? Math.min(min(nx, ny), (front - FAN_HANDLE) * projection) : min(nx, ny);
        dist = Math.max(dist, (RADIAL_GAP - edge - (lane - middle) * across) / projection);
      }
    }
    const junction = dist + front - RADIAL_GAP;
    if (fan) {
      includeGraphPoint(bounds, cx + dx * junction, cy + dy * junction);
      includeGraphPoint(bounds, cx + dx * (junction + FAN_HANDLE), cy + dy * (junction + FAN_HANDLE));
    }
    branches.forEach(({ child, nodes, x, y, lane }, j) => {
      const tx = cx + dx * dist + sx * (lane - middle) - x;
      const ty = cy + dy * dist + sy * (lane - middle) - y;
      for (const { state: { rect } } of nodes) { rect.x += tx; rect.y += ty; }
      child.state.ray = ray;
      if (fan) {
        child.state.fan = { junction, entry: front, trunk: j === 0 };
        const entry = dist + front;
        includeGraphPoint(bounds, cx + dx * entry + sx * (lane - middle), cy + dy * entry + sy * (lane - middle));
        includeGraphPoint(bounds, cx + dx * (entry - FAN_HANDLE) + sx * (lane - middle),
          cy + dy * (entry - FAN_HANDLE) + sy * (lane - middle));
      }
    });
  });
}

function resetRadialState(d) {
  d.state.flow = d.state.ray = d.state.fan = null;
  d.state.mirrored = false;
  for (const c of d.children) resetRadialState(c);
}

function layoutGraphs(data, vertical, state) {
  if (!data.payload.forest && !data.payload.radial) return;
  resetRadialState(data);
  const graphs = data.payload.forest ? data.children : [data];
  const notes = data.payload.forest && (data.payload.ref.note || data.payload.ref.notes?.length);
  const bounds = notes ? graphBounds([data]) : emptyGraphBounds();
  let x = notes ? bounds.x2 + RADIAL_GAP : 0;
  for (const d of graphs) {
    const nodes = graphNodes(d);
    const b = data.payload.forest ? emptyGraphBounds() : bounds;
    if (!vertical && d.payload.radial) layoutRays(d, b);
    graphBounds(nodes, b);
    if (data.payload.forest) {
      const tx = x - b.x1;
      const ty = vertical ? -b.y1 : -(d.state.rect.y + d.state.size[1] / 2);
      for (const { state: { rect } } of nodes) { rect.x += tx; rect.y += ty; }
      x += b.x2 - b.x1 + 2 * RADIAL_GAP;
      includeGraphPoint(bounds, b.x1 + tx, b.y1 + ty);
      includeGraphPoint(bounds, b.x2 + tx, b.y2 + ty);
    }
  }
  state.rect = bounds;
}

function graphLink({ source, target }, lineWidth) {
  const a = source.state.rect, b = target.state.rect;
  if (target.state.ray) {
    const [dx, dy] = target.state.ray;
    const point = ({ state: { rect: r, size } }, along) =>
      `${r.x + r.width / 2 + dx * along},${r.y + size[1] / 2 + dy * along}`;
    const edge = (node, sign) => {
      const { rect: r, size } = node.state;
      const dist = Math.min(dx ? r.width / 2 / Math.abs(dx) : Infinity, dy ? size[1] / 2 / Math.abs(dy) : Infinity);
      return point(node, sign * dist);
    };
    const fan = target.state.fan;
    if (!fan) return `M${edge(source, 1)}L${edge(target, -1)}`;
    const joint = point(source, fan.junction);
    return `${fan.trunk ? `M${edge(source, 1)}L` : 'M'}${joint}`
      + `C${point(source, fan.junction + FAN_HANDLE)} ${point(target, fan.entry - FAN_HANDLE)} ${point(target, fan.entry)}L${edge(target, -1)}`;
  }
  const dy = source.state.flow?.[1];
  if (dy) {
    const ax = a.x + a.width / 2, ay = a.y + (dy > 0 ? source.state.size[1] : 0) + dy * RADIAL_CIRCLE_OFFSET;
    const bx = b.x + b.width / 2, by = b.y + (dy < 0 ? target.state.size[1] : 0);
    const mid = (ay + by) / 2;
    return `M${ax},${ay}C${ax},${mid} ${bx},${mid} ${bx},${by}`;
  }
  if (target.state.mirrored) {
    const mid = (a.x + b.x + b.width) / 2;
    const ay = a.y + a.height + lineWidth(source) / 2, by = b.y + b.height + lineWidth(target) / 2;
    return `M${a.x},${ay}C${mid},${ay},${mid},${by},${b.x + b.width},${by}`;
  }
}
