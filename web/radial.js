// Раскладываем готовые поддеревья Markmap, не поворачивая текст узлов.
const RADIAL_GAP = 36;
const RADIAL_DIRECTIONS = [[], [[1, 0]], [[1, 0], [-1, 0]],
  [[1, 0], [-0.5, Math.sqrt(3) / 2], [-0.5, -Math.sqrt(3) / 2]], [[1, 0], [0, 1], [-1, 0], [0, -1]]];

function graphNodes(d, nodes = []) {
  nodes.push(d);
  if (!d.payload.fold) for (const c of d.children) graphNodes(c, nodes);
  return nodes;
}

function graphBounds(nodes) {
  const b = { x1: Infinity, y1: Infinity, x2: -Infinity, y2: -Infinity };
  for (const { state: { rect: r, size } } of nodes) {
    b.x1 = Math.min(b.x1, r.x); b.x2 = Math.max(b.x2, r.x + r.width);
    b.y1 = Math.min(b.y1, r.y); b.y2 = Math.max(b.y2, r.y + size[1]);
  }
  return b;
}

function layoutRays(d) {
  const directions = RADIAL_DIRECTIONS[d.children.length];
  if (d.payload.fold || !directions?.length) return;
  const { rect: r, size } = d.state;
  const cx = r.x + r.width / 2, cy = r.y + size[1] / 2;
  d.children.forEach((child, i) => {
    const [dx, dy] = directions[i], { rect: c, size } = child.state;
    const x = c.x + c.width / 2, y = c.y + size[1] / 2;
    const nodes = graphNodes(child);
    if (dx < 0) for (const { state } of nodes) {
      state.rect.x = 2 * x - state.rect.x - state.rect.width;
      state.mirrored = true;
    }
    const b = graphBounds(nodes);
    const minProjection = (nx, ny) => nx * ((nx < 0 ? b.x2 : b.x1) - x) + ny * ((ny < 0 ? b.y2 : b.y1) - y);
    let dist = RADIAL_GAP + Math.abs(dx) * r.width / 2 + Math.abs(dy) * d.state.size[1] / 2 - minProjection(dx, dy);
    // Каждое поддерево целиком по свою сторону от биссектрис между лучами.
    for (const [ox, oy] of directions) {
      const nx = dx - ox, ny = dy - oy;
      if (nx || ny) dist = Math.max(dist, (RADIAL_GAP - minProjection(nx, ny)) / (dx * nx + dy * ny));
    }
    const tx = cx + dx * dist - x, ty = cy + dy * dist - y;
    for (const { state: { rect } } of nodes) { rect.x += tx; rect.y += ty; }
    child.state.ray = directions[i];
  });
}

function layoutGraphs(data, vertical, state) {
  if (!data.payload.forest && !data.payload.radial) return;
  const graphs = data.payload.forest ? data.children : [data];
  const drawn = [];
  let x = 0;
  if (data.payload.forest && (data.payload.ref.note || data.payload.ref.notes?.length)) {
    drawn.push(data);
    x = data.state.rect.x + data.state.rect.width + RADIAL_GAP;
  }
  for (const d of graphs) {
    const nodes = graphNodes(d);
    for (const n of nodes) { n.state.ray = null; n.state.mirrored = false; }
    if (!vertical && d.payload.radial) layoutRays(d);
    if (data.payload.forest) {
      const b = graphBounds(nodes), tx = x - b.x1;
      const ty = vertical ? -b.y1 : -(d.state.rect.y + d.state.size[1] / 2);
      for (const { state: { rect } } of nodes) { rect.x += tx; rect.y += ty; }
      x += b.x2 - b.x1 + 2 * RADIAL_GAP;
    }
    for (const n of nodes) drawn.push(n);
  }
  state.rect = graphBounds(drawn);
}

function graphLink({ source, target }, lineWidth) {
  const a = source.state.rect, b = target.state.rect;
  if (target.state.ray) {
    const [dx, dy] = target.state.ray;
    const edge = ({ state: { rect: r, size } }, sign) => {
      const dist = Math.min(dx ? r.width / 2 / Math.abs(dx) : Infinity, dy ? size[1] / 2 / Math.abs(dy) : Infinity);
      return `${r.x + r.width / 2 + sign * dx * dist},${r.y + size[1] / 2 + sign * dy * dist}`;
    };
    return `M${edge(source, 1)}L${edge(target, -1)}`;
  }
  if (target.state.mirrored) {
    const mid = (a.x + b.x + b.width) / 2;
    const ay = a.y + a.height + lineWidth(source) / 2, by = b.y + b.height + lineWidth(target) / 2;
    return `M${a.x},${ay}C${mid},${ay},${mid},${by},${b.x + b.width},${by}`;
  }
}
