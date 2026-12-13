// Pack the same vector paths into a bitmap once, avoiding hundreds of SVG decodes.
export function sheet(racers, size) {
  const atlas = document.createElement("canvas");
  const columns = Math.ceil(Math.sqrt(racers.length));
  atlas.width = size * columns;
  atlas.height = size * Math.ceil(racers.length / columns);
  const ctx = atlas.getContext("2d");
  const paths = new Map();
  function fill(d, color, stroke = true) {
    if (!paths.has(d)) paths.set(d, new Path2D(d));
    const path = paths.get(d);
    ctx.fillStyle = color;
    ctx.fill(path);
    if (stroke) ctx.stroke(path);
  }
  function circle(x, y, r, color, stroke = true) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    if (stroke) ctx.stroke();
  }
  for (const d of racers) {
    const { look } = d.p,
      hat = look % 3,
      color = "hsl(" + (look % 360) + ",85%,52%)";
    const body =
      look % 4 === 0 ? "#ffdb29" : "hsl(" + ((look >>> 10) % 360) + ",91%,70%)";
    d.u = (d.i % columns) * size;
    d.v = Math.floor(d.i / columns) * size;
    ctx.setTransform(size / 120, 0, 0, size / 120, d.u, d.v + size / 24);
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#70391b";
    ctx.lineWidth = 2.1;
    const grad = ctx.createRadialGradient(70, 34, 2, 70, 40, 72);
    grad.addColorStop(0, "#fffbc0");
    grad.addColorStop(0.42, body);
    grad.addColorStop(1, look % 4 === 0 ? "#ff9500" : body);
    fill("M5 57Q15 67 39 61C95 38 114 94 72 102Q6 112 5 57", grad);
    fill("M58 65Q34 50 12 52L19 44L15 36Q44 36 58 65", color);
    circle(72, 45, 29, grad);
    fill("M89 53Q98 47 101 48Q119 42 117 51Q103 70 89 53", "#ff9223");
    circle(81, 42, 7, "#281f29");
    circle(83, 39, 2.8, "white", false);
    circle(69, 53, 4, "#ff8965", false);
    circle(30, 48, 4, "hsl(" + (look >>> 24) + ",95%,80%)", false);
    fill("M46 59Q70 77 93 65L94 74Q74 88 43 68Z", color);
    fill("M25 74Q48 60 60 83Q41 100 25 74", body);
    if (hat === 2) {
      ctx.lineWidth = 6;
      ctx.stroke(new Path2D("M59 22L46 4M51 13L39 12M83 19L93 4M88 12L102 9"));
      ctx.lineWidth = 2.1;
      fill("M42 30Q64 2 97 24L95 32Q68 16 45 37Z", color);
    } else {
      fill("M43 30Q44 -5 92 7L104 22Q76 15 43 30", hat ? "#ef2039" : color);
      circle(102, 22, 8, "white");
      fill("M40 28Q64 6 94 19L92 29Q71 21 44 39Z", "white");
    }
  }
  return atlas;
}
// Shared vector artwork for roster avatars and cached canvas sprites.
export function duckURL(look) {
  const hue = look % 360,
    hat = look % 3;
  const color = "hsl(" + hue + ",85%,52%)",
    body =
      look % 4 === 0 ? "#ffdb29" : "hsl(" + ((look >>> 10) % 360) + ",91%,70%)";
  return (
    "data:image/svg+xml;charset=utf-8," +
    encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 110" width="240" height="220">
<defs><radialGradient id="b" cx="55%" cy="24%" r="84%"><stop stop-color="#fffbc0"/><stop offset=".42" stop-color="${body}"/><stop offset="1" stop-color="${look % 4 === 0 ? "#ff9500" : body}"/></radialGradient></defs>
<g stroke="#70391b" stroke-width="2.1" stroke-linejoin="round">
<path fill="url(#b)" d="M5 57Q15 67 39 61C95 38 114 94 72 102Q6 112 5 57"/>
<path fill="${color}" d="M58 65Q34 50 12 52L19 44L15 36Q44 36 58 65"/>
<circle cx="30" cy="48" r="4" fill="hsl(${look >>> 24},95%,80%)" stroke="none"/><circle cx="72" cy="45" r="29" fill="url(#b)"/>
<path fill="#ff9223" d="M89 53Q98 47 101 48Q119 42 117 51Q103 70 89 53"/>
<circle cx="81" cy="42" r="7" fill="#281f29"/><circle cx="83" cy="39" r="2.8" fill="white" stroke="none"/>
<ellipse cx="69" cy="53" rx="7" ry="4" fill="#ff8965" stroke="none"/>
<path fill="${color}" d="M46 59Q70 77 93 65L94 74Q74 88 43 68Z"/>
<path d="M25 74Q48 60 60 83Q41 100 25 74" fill="url(#b)"/>
${hat === 2 ? '<path stroke="#87502b" stroke-width="6" fill="none" d="M59 22L46 4M51 13L39 12M83 19L93 4M88 12L102 9"/><path fill="' + color + '" d="M42 30Q64 2 97 24L95 32Q68 16 45 37Z"/>' : '<path fill="' + (hat ? "#ef2039" : color) + '" d="M43 30Q44 -5 92 7L104 22Q76 15 43 30"/><circle cx="102" cy="22" r="8" fill="white"/><path fill="white" d="M40 28Q64 6 94 19L92 29Q71 21 44 39Z"/>'}
</g></svg>`)
  );
}
