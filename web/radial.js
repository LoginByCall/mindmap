// Раскладываем готовые поддеревья Markmap, не поворачивая текст узлов.
const RADIAL_GAP = 36;
const VERTICAL_BUSH_GAP = 24;
const FAN_HANDLE = RADIAL_GAP / 3;
const RADIAL_DIRECTIONS = [[1, 0], [-1, 0], [0, -1], [0, 1]];
const STEM = 16, INDENT = 32, VGAP = 10;

// Пустые номера не занимают места на карте: направления идут по занятым номерам.
function groupBushes(children, idOf) {
  const groups = [];
  children.forEach((child, i) => { (groups[idOf(child, i)] ||= []).push(child); });
  return groups.filter(Boolean);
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
  for (const { state: { rect: r, size } } of nodes) {
    b.x1 = Math.min(b.x1, r.x); b.x2 = Math.max(b.x2, r.x + r.width);
    b.y1 = Math.min(b.y1, r.y); b.y2 = Math.max(b.y2, r.y + size[1]);
  }
  return b;
}

function layoutOutline(d) {
  let edge = 0, x2 = 0;
  function walk(node, left) {
    const { rect, size } = node.state;
    rect.x = left;
    rect.height = size[1];
    rect.y = edge;
    x2 = Math.max(x2, left + rect.width);
    edge += rect.height + VGAP;
    if (!node.payload.fold) for (const c of node.children) walk(c, left + INDENT);
  }
  walk(d, 0);
  return { x1: 0, y1: 0, x2, y2: edge - VGAP };
}

function layoutRays(d) {
  if (d.payload.fold) return;
  const groups = groupBushes(d.children, (child, i) => child.payload.bush ?? i);
  const directions = RADIAL_DIRECTIONS.slice(0, groups.length);
  const { rect: r, size } = d.state;
  const cx = r.x + r.width / 2, cy = r.y + size[1] / 2;
  const sideBounds = [];
  groups.forEach((children, i) => {
    const ray = directions[i], [dx, dy] = ray;
    const fan = children.length > 1;
    const sx = Math.abs(dy), sy = Math.abs(dx);
    let span = 0;
    const branches = children.map((child) => {
      const { rect: c, size } = child.state;
      const x = c.x + c.width / 2, y = c.y + size[1] / 2;
      const nodes = graphNodes(child);
      for (const { state } of nodes) {
        state.flow = ray;
        if (dx < 0) {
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
      return { child, nodes, x, y, b, min, lane };
    });
    const middle = fan ? (span - RADIAL_GAP) / 2 : 0;
    let front = Infinity;
    for (const { min } of branches) front = Math.min(front, min(dx, dy));
    const gap = dy ? VERTICAL_BUSH_GAP : RADIAL_GAP;
    let dist = (fan ? 2 : 1) * gap + (dy ? size[1] : r.width) / 2 - front;
    // Ширина вертикального куста влияет на отступ только там, где он может встретиться с боковым.
    if (dy) for (const { b, x, y, lane } of branches) {
      const tx = cx + lane - middle - x;
      for (const side of sideBounds) {
        const edge = (dy < 0 ? cy - side.y1 : side.y2 - cy) + gap;
        if (b.x1 + tx < side.x2 + gap && b.x2 + tx > side.x1 - gap) {
          const near = dy < 0 ? y - b.y2 : b.y1 - y;
          dist = Math.max(dist, edge - near);
        }
        const entryX = x + tx;
        if (fan && Math.min(cx, entryX) < side.x2 + gap && Math.max(cx, entryX) > side.x1 - gap) {
          dist = Math.max(dist, edge - front + gap);
        }
      }
    }
    const junction = dist + front - gap;
    const side = dx && emptyGraphBounds();
    branches.forEach(({ child, nodes, x, y, b, lane }, j) => {
      const tx = cx + dx * dist + sx * (lane - middle) - x;
      const ty = cy + dy * dist + sy * (lane - middle) - y;
      for (const { state: { rect } } of nodes) { rect.x += tx; rect.y += ty; }
      child.state.ray = ray;
      if (fan) child.state.fan = { junction, entry: front, trunk: j === 0 };
      if (side) {
        includeGraphPoint(side, b.x1 + tx, b.y1 + ty);
        includeGraphPoint(side, b.x2 + tx, b.y2 + ty);
      }
    });
    if (side) {
      if (fan) includeGraphPoint(side, cx + dx * junction, cy);
      sideBounds.push(side);
    }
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
    if (!vertical && d.payload.radial) layoutRays(d);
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

const underlineY = ({ state: { rect } }, width) => rect.y + rect.height + width / 2;

function horizontalCurve(ax, ay, bx, by) {
  const mid = (ax + bx) / 2;
  return `M${ax},${ay}C${mid},${ay},${mid},${by},${bx},${by}`;
}

function graphLink({ source, target }, lineWidth) {
  const a = source.state.rect, b = target.state.rect;
  if (target.state.ray) {
    const [dx, dy] = target.state.ray;
    const ax = a.x + a.width * (1 + dx) / 2, bx = b.x + b.width * (1 - dx) / 2;
    const ay = dy ? a.y + (dy > 0 ? source.state.size[1] : 0) : underlineY(source, lineWidth(source));
    // Северная связь не должна проходить через заметки под заголовком.
    const by = dy > 0 ? b.y : dy < 0 ? Math.max(b.y + target.state.size[1], underlineY(target, lineWidth(target)))
      : underlineY(target, lineWidth(target));
    const fan = target.state.fan;
    if (!fan) return dy || ay === by ? `M${ax},${ay}L${bx},${by}` : horizontalCurve(ax, ay, bx, by);
    const jx = a.x + a.width / 2 + dx * fan.junction;
    const jy = dy ? a.y + source.state.size[1] / 2 + dy * fan.junction : ay;
    const ex = b.x + b.width / 2 + dx * fan.entry;
    const ey = dy ? b.y + target.state.size[1] / 2 + dy * fan.entry : by;
    return `${fan.trunk ? `M${ax},${ay}L` : 'M'}${jx},${jy}`
      + `C${jx + dx * FAN_HANDLE},${jy + dy * FAN_HANDLE} ${ex - dx * FAN_HANDLE},${ey - dy * FAN_HANDLE} ${ex},${ey}L${bx},${by}`;
  }
  if (target.state.mirrored) return horizontalCurve(a.x, underlineY(source, lineWidth(source)),
    b.x + b.width, underlineY(target, lineWidth(target)));
}
