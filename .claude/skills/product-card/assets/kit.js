// ===== KIT карточки товара v2 (скилл product-card) =====
// Вставлять целиком в начало кода use_figma. Все функции async там, где грузится шрифт.
// Цвета hex-строкой '#RRGGBB'. Координаты относительно родителя.

const hx = (h) => { h = h.replace('#', ''); return { r: parseInt(h.slice(0, 2), 16) / 255, g: parseInt(h.slice(2, 4), 16) / 255, b: parseInt(h.slice(4, 6), 16) / 255 }; };
const solid = (h, opacity = 1) => ({ type: 'SOLID', color: hx(h), opacity });
// Градиент: dir 'v' сверху вниз, 'h' слева направо, 'd' по диагонали, 'r' радиальный из центра.
// stops: [['#000000', 0], ['#FFFFFF', 1, 0.5]] — цвет, позиция, прозрачность (по умолчанию 1).
const grad = (stops, dir = 'v') => {
  const T = { v: [[0, 1, 0], [-1, 0, 1]], h: [[1, 0, 0], [0, 1, 0]], d: [[0.7, 0.7, -0.2], [-0.7, 0.7, 0.5]], r: [[1, 0, 0], [0, 1, 0]] }[dir];
  return { type: dir === 'r' ? 'GRADIENT_RADIAL' : 'GRADIENT_LINEAR', gradientTransform: T,
    gradientStops: stops.map(([c, p, a = 1]) => ({ color: { ...hx(c), a }, position: p })) };
};
const shadow = (y = 30, blur = 60, a = 0.25, x = 0, spread = 0, color = '#000000') =>
  ({ type: 'DROP_SHADOW', color: { ...hx(color), a }, offset: { x, y }, radius: blur, spread, visible: true, blendMode: 'NORMAL' });
const inner = (y = 2, blur = 4, a = 0.25, color = '#FFFFFF') =>
  ({ type: 'INNER_SHADOW', color: { ...hx(color), a }, offset: { x: 0, y }, radius: blur, spread: 0, visible: true, blendMode: 'NORMAL' });
const blur = (radius) => ({ type: 'LAYER_BLUR', blurType: 'NORMAL', radius, visible: true });
const bgBlur = (radius) => ({ type: 'BACKGROUND_BLUR', blurType: 'NORMAL', radius, visible: true });

const _fonts = {};
async function F(family, style = 'Regular') {
  const k = family + '|' + style; if (_fonts[k]) return _fonts[k];
  const tries = [style, style.replace(/ /g, ''), style.replace(/([a-z])([A-Z])/g, '$1 $2')];
  for (const s of tries) { try { await figma.loadFontAsync({ family, style: s }); return (_fonts[k] = { family, style: s }); } catch (e) {} }
  // Не угадали написание: ищем начертание в списке шрифтов файла без учёта пробелов и регистра.
  const norm = (x) => x.toLowerCase().replace(/[\s-]/g, '');
  const avail = (await figma.listAvailableFontsAsync()).filter(x => x.fontName.family === family).map(x => x.fontName.style);
  const hit = avail.find(s => norm(s) === norm(style));
  if (hit) { await figma.loadFontAsync({ family, style: hit }); return (_fonts[k] = { family, style: hit }); }
  throw new Error(avail.length ? `Нет начертания ${family} ${style}. Есть: ${avail.join(', ')}` : `Семейства ${family} нет в Figma: возьми соседний шрифт из архетипы.md`);
}

// Текст. o: font [семейство, начертание], size, color, x, y, w (ширина для переноса), lh (межстрочный, доля), ls (межбуквенный, доля), align, caps, opacity, name
async function T(parent, text, o = {}) {
  const t = figma.createText();
  const [fam, st] = o.font || ['Montserrat', 'Bold'];
  t.fontName = await F(fam, st);
  t.characters = text;
  t.fontSize = o.size || 40;
  t.fills = [solid(o.color || '#111111', o.opacity ?? 1)];
  if (o.lh) t.lineHeight = { unit: 'PERCENT', value: o.lh * 100 };
  if (o.ls) t.letterSpacing = { unit: 'PERCENT', value: o.ls * 100 };
  if (o.caps) t.textCase = 'UPPER';
  t.textAlignHorizontal = o.align || 'LEFT';
  t.name = o.name || text.slice(0, 30);
  parent.appendChild(t);
  if (o.w) { t.textAutoResize = 'HEIGHT'; t.resize(o.w, t.height); } else t.textAutoResize = 'WIDTH_AND_HEIGHT';
  t.x = o.x || 0; t.y = o.y || 0;
  if (o.fill) t.fills = [o.fill];
  return t;
}
// Раскраска части текста: color(t, 'Банан.', '.', '#F5D90A')
async function paint(t, word, colorHex, font) {
  const i = t.characters.lastIndexOf(word); if (i < 0) return;
  if (font) t.setRangeFontName(i, i + word.length, await F(font[0], font[1]));
  t.setRangeFills(i, i + word.length, [solid(colorHex)]);
}

function R(parent, o = {}) {
  const r = figma.createRectangle(); parent.appendChild(r);
  r.resize(o.w || 100, o.h || 100); r.x = o.x || 0; r.y = o.y || 0;
  r.cornerRadius = o.r || 0; r.fills = o.fill ? [o.fill] : [];
  if (o.stroke) { r.strokes = [o.stroke]; r.strokeWeight = o.sw || 2; r.strokeAlign = 'INSIDE'; }
  if (o.effects) r.effects = o.effects; if (o.opacity != null) r.opacity = o.opacity;
  r.name = o.name || 'Прямоугольник'; return r;
}
function E(parent, o = {}) {
  const e = figma.createEllipse(); parent.appendChild(e);
  e.resize(o.w || 100, o.h || o.w || 100); e.x = o.x || 0; e.y = o.y || 0;
  e.fills = o.fill ? [o.fill] : []; if (o.stroke) { e.strokes = [o.stroke]; e.strokeWeight = o.sw || 2; }
  if (o.effects) e.effects = o.effects; if (o.opacity != null) e.opacity = o.opacity;
  e.name = o.name || 'Эллипс'; return e;
}
// Поворот вокруг центра, градусы, плюс = против часовой.
function rot(n, deg) {
  const w = n.width, h = n.height, cx = n.x + w / 2, cy = n.y + h / 2, a = deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
  n.relativeTransform = [[c, s, cx - (c * w / 2 + s * h / 2)], [-s, c, cy - (-s * w / 2 + c * h / 2)]];
  return n;
}
// Место под фото: прямоугольник с серой заливкой. Пропорцию брать из trim.py. Картинку потом ставит upload_assets по ID.
function photo(parent, name, x, y, w, h, o = {}) {
  const r = R(parent, { x, y, w, h, r: o.r || 0, fill: solid('#C8C8C8', 0.6), name: 'Фото/' + name, effects: o.effects });
  return r;
}

// Пилюля с текстом. Отступы слева и справа равны. o: bg (paint), color, size, font, h, pad, icon ('→', '↘', '✦' — текстом), stroke
async function pill(parent, text, o = {}) {
  const p = figma.createAutoLayout('HORIZONTAL', { name: 'Пилюля/' + text.slice(0, 20) });
  parent.appendChild(p);
  const pad = o.pad ?? Math.round((o.h || 80) * 0.45);
  p.paddingLeft = p.paddingRight = pad; p.paddingTop = p.paddingBottom = 0;
  p.counterAxisAlignItems = 'CENTER'; p.primaryAxisAlignItems = 'CENTER'; p.itemSpacing = o.gap ?? 16;
  p.counterAxisSizingMode = 'FIXED'; p.resize(100, o.h || 80); p.primaryAxisSizingMode = 'AUTO';
  p.cornerRadius = (o.h || 80) / 2;
  p.fills = [o.bg || solid('#111111')];
  if (o.stroke) { p.strokes = [o.stroke]; p.strokeWeight = o.sw || 2; p.strokeAlign = 'INSIDE'; }
  if (o.effects) p.effects = o.effects;
  const t = await T(p, text, { font: o.font || ['Montserrat', 'SemiBold'], size: o.size || 34, color: o.color || '#FFFFFF', caps: o.caps, ls: o.ls });
  if (o.icon) await T(p, o.icon, { font: o.iconFont || o.font || ['Montserrat', 'SemiBold'], size: o.size || 34, color: o.color || '#FFFFFF' });
  p.x = o.x || 0; p.y = o.y || 0; if (o.rot) rot(p, o.rot);
  return p;
}

// Пилюля-кнопка: цветная пилюля, круг со стрелкой. Текст в 1–2 строки.
async function ctaPill(parent, line1, line2, o = {}) {
  const g = figma.createFrame(); parent.appendChild(g); g.name = 'Набор/Пилюля-кнопка'; g.fills = []; g.clipsContent = false;
  const w = o.w || 560, h = o.h || 130; g.resize(w, h); g.x = o.x || 0; g.y = o.y || 0;
  R(g, { w, h, r: h / 2, fill: o.bg || solid('#FFB866'), name: 'Пилюля' });
  const d = h - 28; E(g, { x: 14, y: 14, w: d, fill: solid(o.circle || '#FFFFFF'), effects: [shadow(6, 16, 0.18)], name: 'Круг' });
  await T(g, o.icon || '✦', { font: ['Montserrat', 'Bold'], size: d * 0.45, color: o.iconColor || '#111111', x: 14 + d * 0.3, y: 14 + d * 0.22, name: 'Иконка' });
  await T(g, line1, { font: o.font || ['Montserrat', 'Bold'], size: o.size || 40, color: o.color || '#111111', x: d + 40, y: line2 ? h / 2 - (o.size || 40) - 2 : h / 2 - (o.size || 40) * 0.62 });
  if (line2) await T(g, line2, { font: o.font2 || ['Montserrat', 'Regular'], size: (o.size || 40) * 0.9, color: o.color || '#111111', x: d + 40, y: h / 2 + 2 });
  await T(g, '→', { font: ['Montserrat', 'Medium'], size: 48, color: o.color || '#111111', x: w - 80, y: h / 2 - 32 });
  return g;
}

// Панель 01–03 (образцы 01, 04). rows: [['Держит', 'тепло 12 часов'], ...]. o: x, y, w, h, bg, textW
async function panel(parent, rows, o = {}) {
  const w = o.w || 952, h = o.h || 380;
  const g = figma.createFrame(); parent.appendChild(g); g.name = 'Панель 01–03'; g.resize(w, h); g.x = o.x ?? 64; g.y = o.y ?? 800;
  g.cornerRadius = o.r ?? 36; g.fills = [o.bg || solid('#1A1A1A')]; g.clipsContent = true;
  const rowH = (h - 48) / rows.length;
  for (let i = 0; i < rows.length; i++) {
    const y = 24 + i * rowH;
    await T(g, String(i + 1).padStart(2, '0'), { font: o.numFont || ['Montserrat', 'Medium'], size: 64, color: '#FFFFFF', opacity: 0.32, x: 44, y: y + rowH / 2 - 40 });
    await T(g, rows[i][0], { font: o.font || ['Montserrat', 'Bold'], size: 44, color: '#FFFFFF', x: 170, y: y + rowH / 2 - 50, w: o.textW || 440 });
    if (rows[i][1]) await T(g, rows[i][1], { font: o.font2 || ['Montserrat', 'Regular'], size: 34, color: '#FFFFFF', opacity: 0.72, x: 170, y: y + rowH / 2 + 2, w: o.textW || 440 });
    if (i < rows.length - 1) R(g, { x: 44, y: y + rowH - 1, w: o.lineW || 560, h: 1, fill: solid('#FFFFFF', 0.12), name: 'Линия' });
  }
  return g;
}

// Цифра с подписью (образцы 03, 06, 13). o: x, y, size, color, label2 (вторая строка), font
async function spec(parent, value, label, o = {}) {
  const v = await T(parent, value, { font: o.font || ['Montserrat', 'Bold'], size: o.size || 110, color: o.color || '#111111', x: o.x, y: o.y, ls: -0.03, lh: 1 });
  const side = o.below ? { x: o.x, y: o.y + v.height + 4 } : { x: o.x + v.width + 16, y: o.y + v.height * 0.18 };
  const l = await T(parent, label, { font: o.font2 || ['Montserrat', 'Medium'], size: o.lsize || 36, color: o.lcolor || o.color || '#111111', opacity: o.lopacity ?? 0.75, x: side.x, y: side.y, w: o.lw, lh: 1.1 });
  return [v, l];
}

// Шкала 0–50–100 % с бегунком (образец 03). o: x, y, w, value (0–1), color, track, labels
async function bar(parent, o = {}) {
  const w = o.w || 520, x = o.x || 0, y = o.y || 0, v = o.value ?? 0.5;
  const labels = o.labels || ['0%', '50%', '100%'];
  for (let i = 0; i < labels.length; i++) await T(parent, labels[i], { font: ['Montserrat', 'Medium'], size: 30, color: o.lcolor || '#FFFFFF', opacity: 0.8, x: x + (w - 60) * i / (labels.length - 1), y });
  R(parent, { x, y: y + 52, w, h: 18, r: 9, fill: o.track || solid('#FFFFFF', 0.25), name: 'Шкала/дорожка' });
  R(parent, { x, y: y + 52, w: w * v, h: 18, r: 9, fill: o.color || solid('#FFFFFF'), effects: [shadow(0, 20, 0.5, 0, 0, '#FFFFFF')], name: 'Шкала/заполнено' });
  E(parent, { x: x + w * v - 22, y: y + 39, w: 44, fill: solid('#FFFFFF'), effects: [shadow(4, 12, 0.25)], name: 'Шкала/бегунок' });
}

// Слайдер-виджет в карточке (образец 13): «Точное / регулирование температуры» и шкала 40°–100°
async function sliderCard(parent, title, sub, from, to, o = {}) {
  const w = o.w || 430, h = o.h || 260;
  const g = figma.createFrame(); parent.appendChild(g); g.name = 'Виджет-слайдер'; g.resize(w, h); g.x = o.x || 0; g.y = o.y || 0;
  g.cornerRadius = 20; g.fills = [o.bg || solid('#FFFFFF', 0.6)]; g.strokes = [solid(o.line || '#2B2828')]; g.strokeWeight = 2;
  await T(g, title, { font: ['Montserrat', 'Bold'], size: 40, color: o.color || '#2B2828', x: 32, y: 28 });
  await T(g, sub, { font: ['Montserrat', 'Regular'], size: 34, color: o.color || '#2B2828', x: 32, y: 76, w: w - 64, lh: 1.1 });
  await T(g, from, { font: ['Montserrat', 'Medium'], size: 30, color: o.color || '#2B2828', x: 32, y: h - 86 });
  await T(g, to, { font: ['Montserrat', 'Medium'], size: 30, color: o.color || '#2B2828', x: w - 100, y: h - 86 });
  R(g, { x: 32, y: h - 44, w: w - 64, h: 14, r: 7, fill: solid('#D9D9D9'), name: 'Дорожка' });
  R(g, { x: 32, y: h - 44, w: (w - 64) * (o.value ?? 0.7), h: 14, r: 7, fill: solid(o.color || '#2B2828'), name: 'Заполнено' });
  E(g, { x: 32 + (w - 64) * (o.value ?? 0.7) - 16, y: h - 53, w: 32, fill: solid('#FFFFFF'), stroke: solid(o.color || '#2B2828'), sw: 5, name: 'Бегунок' });
  return g;
}

// Выноска (образец 07): стеклянная пилюля + линия к точке на детали. tx, ty — точка на товаре.
async function callout(parent, text, x, y, tx, ty, o = {}) {
  const p = await pill(parent, text, { x, y, h: o.h || 76, size: o.size || 34, caps: o.caps ?? true, ls: 0.04,
    bg: solid(o.bg || '#000000', o.bgA ?? 0.55), stroke: o.stroke || solid('#FFFFFF', 0.45), effects: [bgBlur(20)], font: o.font, icon: o.icon, color: o.color });
  const fromX = tx > x ? p.x + p.width : p.x, fromY = p.y + p.height / 2;
  const ln = figma.createLine(); parent.appendChild(ln); ln.name = 'Выноска/линия';
  const len = Math.hypot(tx - fromX, ty - fromY); ln.resize(len, 0);
  // o.line / o.dot: цвет линии и точки (по умолчанию белые, для тёмного фона; на светлом фоне передай тёмный цвет)
  ln.strokes = [solid(o.line || '#FFFFFF', o.lineA ?? 0.7)]; ln.strokeWeight = o.lw || 2; ln.x = fromX; ln.y = fromY;
  ln.rotation = -Math.atan2(ty - fromY, tx - fromX) * 180 / Math.PI;
  E(parent, { x: tx - 7, y: ty - 7, w: 14, fill: solid(o.dot || o.line || '#FFFFFF'), stroke: o.dotStroke ? solid(o.dotStroke) : undefined, sw: 3, name: 'Выноска/точка' });
  return p;
}

// Печать (Star 40 лучей, innerRadius 0.927) с текстом в центре. Для зубчатого бейджа points 16, inner 0.86.
async function stamp(parent, line1, line2, o = {}) {
  const d = o.d || 220;
  const g = figma.createFrame(); parent.appendChild(g); g.name = 'Набор/Печать'; g.fills = []; g.resize(d, d); g.x = o.x || 0; g.y = o.y || 0; g.clipsContent = false;
  const s = figma.createStar(); g.appendChild(s); s.resize(d, d); s.pointCount = o.points || 40; s.innerRadius = o.inner || 0.927;
  s.fills = [o.bg || grad([['#FFE4A0', 0], ['#FFC22B', 1]], 'd')]; if (o.stroke) { s.strokes = [o.stroke]; s.strokeWeight = 2; }
  s.effects = o.effects || [shadow(10, 30, 0.18)]; s.name = 'Звезда';
  const size = o.size || d * 0.2;
  const t1 = await T(g, line1, { font: o.font || ['Montserrat', 'Black'], size, color: o.color || '#111111', align: 'CENTER', w: d * 0.8, x: d * 0.1, y: 0, lh: 0.95 });
  let t2 = null; if (line2) t2 = await T(g, line2, { font: o.font2 || ['Montserrat', 'SemiBold'], size: o.size2 || Math.max(26, size * 0.45), color: o.color || '#111111', align: 'CENTER', w: d * 0.8, x: d * 0.1, y: 0, lh: 1 });
  const total = t1.height + (t2 ? t2.height + 4 : 0); t1.y = (d - total) / 2; if (t2) t2.y = t1.y + t1.height + 4;
  if (o.rot) rot(g, o.rot);
  return g;
}

// Плашка с галочкой: #323232 r20, квадрат акцента r15 с галочкой.
async function checkPlate(parent, text, o = {}) {
  const p = figma.createAutoLayout('HORIZONTAL', { name: 'Набор/Плашка с галочкой' }); parent.appendChild(p);
  p.paddingLeft = p.paddingRight = p.paddingTop = p.paddingBottom = 16; p.itemSpacing = 20; p.counterAxisAlignItems = 'CENTER';
  p.cornerRadius = 20; p.fills = [o.bg || solid('#323232')];
  const sq = figma.createAutoLayout('HORIZONTAL', { name: 'Квадрат' }); p.appendChild(sq);
  sq.primaryAxisSizingMode = 'FIXED'; sq.counterAxisSizingMode = 'FIXED'; sq.resize(71, 71); sq.cornerRadius = 15; sq.fills = [o.accent || solid('#F68F0C')];
  sq.primaryAxisAlignItems = 'CENTER'; sq.counterAxisAlignItems = 'CENTER';
  await T(sq, '✓', { font: ['Montserrat', 'Bold'], size: 44, color: '#FFFFFF' });
  await T(p, text, { font: o.font || ['Montserrat', 'SemiBold'], size: o.size || 36, color: o.color || '#FFFFFF' });
  p.paddingRight = 32; p.x = o.x || 0; p.y = o.y || 0; return p;
}

// Ярлык: #FFD52E r5, свечение того же цвета 35 %.
async function label(parent, text, o = {}) {
  const p = await pill(parent, text, { x: o.x, y: o.y, h: o.h || 70, size: o.size || 40, font: o.font || ['Montserrat', 'Medium'], color: o.color || '#111111',
    bg: solid(o.bg || '#FFD52E'), effects: [shadow(0, 30, 0.35, 0, 0, o.bg || '#FFD52E')], rot: o.rot });
  p.cornerRadius = 5; return p;
}

// Образцы цвета (образец 10): белая пилюля, текст и кружки, на первом галочка.
async function swatches(parent, text, colors, o = {}) {
  const p = figma.createAutoLayout('HORIZONTAL', { name: 'Образцы цвета' }); parent.appendChild(p);
  p.paddingLeft = p.paddingRight = 36; p.paddingTop = p.paddingBottom = 16; p.itemSpacing = 18; p.counterAxisAlignItems = 'CENTER';
  p.cornerRadius = 60; p.fills = [solid('#FFFFFF')]; p.effects = [shadow(10, 30, 0.08)];
  await T(p, text, { font: o.font || ['Montserrat', 'Medium'], size: 34, color: '#222222' });
  for (let i = 0; i < colors.length; i++) {
    const c = figma.createAutoLayout('HORIZONTAL', { name: 'Цвет ' + colors[i] }); p.appendChild(c);
    c.primaryAxisSizingMode = 'FIXED'; c.counterAxisSizingMode = 'FIXED'; c.resize(64, 64); c.cornerRadius = 32; c.fills = [solid(colors[i])];
    c.strokes = [solid('#000000', 0.12)]; c.strokeWeight = 2; c.primaryAxisAlignItems = 'CENTER'; c.counterAxisAlignItems = 'CENTER';
    if (i === 0) await T(c, '✓', { font: ['Montserrat', 'Bold'], size: 32, color: '#FFFFFF' });
  }
  p.x = o.x || 0; p.y = o.y || 0; return p;
}

// Сцена: подиум-куб (образец 01), акриловая пластина (02, 08), шар (05), свет за товаром (09, 11), тень контакта.
function podium(parent, x, y, w, h, o = {}) {
  const top = R(parent, { x, y, w, h: h * 0.16, fill: grad([[o.top || '#FFFFFF', 0], [o.top2 || '#F1F1F1', 1]]), name: 'Подиум/верх' });
  const front = R(parent, { x, y: y + h * 0.16, w, h: h * 0.84, fill: grad([[o.front || '#E4E4E4', 0], [o.front2 || '#CFCFCF', 1]]), name: 'Подиум/перед' });
  return { top, front, surfaceY: y + h * 0.09, cx: x + w / 2 };
}
// Акриловая пластина (02, 08, 11): верхняя грань светлее, передний торец цветной, блик по ребру.
// Возвращает { node, surfaceY, cx } — surfaceY: куда ставить низ товара функцией stand().
function plate(parent, x, y, w, o = {}) {
  const depth = o.depth || 70, thick = o.thick || 34, c1 = o.color || '#C0182B', c2 = o.color2 || '#7A0A14';
  const g = figma.createFrame(); parent.appendChild(g); g.name = 'Акриловая пластина'; g.fills = []; g.clipsContent = false;
  g.resize(w, depth + thick); g.x = x; g.y = y;
  const top = R(g, { x: 0, y: 0, w, h: depth, r: 6, fill: grad([[o.top || '#FFFFFF', 0, 0.28], [c1, 1, 0.35]]), name: 'Верх' });
  top.effects = [bgBlur(12)];
  R(g, { x: 0, y: depth - 4, w, h: thick, r: 4, fill: grad([[c1, 0, 0.9], [c2, 1, 0.75]]), effects: [shadow(36, 60, 0.4)], name: 'Торец' });
  R(g, { x: 6, y: depth - 4, w: w - 12, h: 2, fill: solid('#FFFFFF', 0.7), name: 'Блик' });
  if (o.rot) rot(g, o.rot);
  return { node: g, surfaceY: y + depth * 0.55, cx: x + w / 2 };
}
// Поставить рамку товара низом в точку (cx, sy) с наклоном deg (плюс = против часовой).
// Пример: const pl = plate(f, 420, 1150, 560); stand(prod, pl.cx, pl.surfaceY, -6); contactShadow(f, pl.cx, pl.surfaceY, prod.width * 0.9);
// contactShadow ставить ДО товара (ниже по слоям): вызови его раньше stand или переставь слой insertChild.
function stand(n, cx, sy, deg = 0) {
  const w = n.width, h = n.height, a = deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
  n.relativeTransform = [[c, s, cx - c * w / 2 - s * h], [-s, c, sy + s * w / 2 - c * h]];
  return n;
}
function sphere(parent, x, y, d, light = '#FFFFFF', dark = '#C7D2C9', o = {}) {
  const s = E(parent, { x, y, w: d, fill: grad([[light, 0], [dark, 1]], 'r'), effects: o.blur ? [blur(o.blur)] : [shadow(20, 50, 0.12)], name: 'Шар' });
  s.fills = [{ ...grad([[light, 0], [dark, 1]], 'r'), gradientTransform: [[1, 0, -0.2], [0, 1, -0.25]] }];
  return s;
}
function glow(parent, cx, cy, w, h, color = '#FFFFFF', a = 0.6, radius = 140) {
  return E(parent, { x: cx - w / 2, y: cy - h / 2, w, h, fill: solid(color, a), effects: [blur(radius)], name: 'Свет за товаром' });
}
function contactShadow(parent, cx, y, w, a = 0.35) {
  return E(parent, { x: cx - w / 2, y: y - w * 0.06, w, h: w * 0.12, fill: solid('#000000', a), effects: [blur(Math.round(w * 0.06))], name: 'Тень контакта' });
}
// Кадр карточки на странице: frame(page, '01-товар 4x5', bg)
function card(name, bg, x = 0, y = 0) {
  const f = figma.createFrame(); f.name = name; f.resize(1080, 1350); f.x = x; f.y = y; f.clipsContent = true; f.fills = [bg]; return f;
}
// ===== конец KIT =====
