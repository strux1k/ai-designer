#!/usr/bin/env node
// Рендер макетов в PNG точного размера с автопроверкой.
//   node Инструменты/render.mjs <партия или файл.html> [--formats 4x5,9x16,1x1] [--guides] [--ready]
// Партия: папка с подпапкой html/. PNG кладутся в <партия>/1080x1350/ и т.д., лист для проверки в <партия>/_лист.png.
// Форматы: 4x5, 9x16, 1x1 или любой размер вида 1200x628.
// --guides  показать на PNG зоны интерфейса (для проверки, не для сдачи)
// --ready   скопировать PNG в «Готовые макеты/<Проект>/<партия>/» (только после утверждения владельцем)
// Нужны Google Chrome и Python 3 с библиотекой Pillow (ставит install.sh).
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { spawn, spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const FORMATS = {
  "4x5": { w: 1080, h: 1350, dir: "1080x1350" },
  "9x16": { w: 1080, h: 1920, dir: "1080x1920" },
  "1x1": { w: 1080, h: 1080, dir: "1080x1080" },
};
const TYPES = { ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp", ".gif": "image/gif", ".woff2": "font/woff2", ".woff": "font/woff", ".ttf": "font/ttf", ".otf": "font/otf" };

function die(msg) { console.error(`Ошибка: ${msg}`); process.exit(1); }

const argv = process.argv.slice(2);
const flag = (name) => { const i = argv.indexOf(name); if (i < 0) return false; argv.splice(i, 1); return true; };
const option = (name, dflt) => { const i = argv.indexOf(name); if (i < 0) return dflt; const v = argv[i + 1]; argv.splice(i, 2); return v; };
const guides = flag("--guides");
const ready = flag("--ready");
const formats = option("--formats", "4x5,9x16").split(",").map((s) => s.trim());
if (!argv[0]) die("укажите папку партии или html-файл");
for (const f of formats) {
  const m = f.match(/^(\d{3,4})x(\d{3,4})$/); // любой размер: 1200x628
  if (m) FORMATS[f] = { w: +m[1], h: +m[2], dir: f };
  if (!FORMATS[f]) die(`неизвестный формат ${f}: нужен ${Object.keys(FORMATS).join(", ")} или ШиринаxВысота, например 1200x628`);
}
const PYTHON = ["python3", "/usr/bin/python3"].find((p) => spawnSync(p, ["-c", "import PIL"]).status === 0);
if (!PYTHON) die("нет библиотеки Pillow: запустите ./install.sh");
if (!fs.existsSync(CHROME)) die(`не найден Chrome: ${CHROME}`);
if (ready && guides) die("--ready нельзя вместе с --guides: направляющие попадут в готовый файл");

let target = path.resolve(argv[0]);
if (!fs.existsSync(target)) die(`нет такого пути: ${target}`);
// «Проекты» может быть ярлыком на другую папку: настоящий путь приводим к пути через ярлык
const PROJECTS_REAL = fs.realpathSync(path.join(ROOT, "Проекты"));
const targetReal = fs.realpathSync(target);
if (targetReal.startsWith(PROJECTS_REAL + path.sep)) target = path.join(ROOT, "Проекты", path.relative(PROJECTS_REAL, targetReal));
if (!target.startsWith(ROOT + path.sep)) die("макет должен лежать внутри папки агента: шрифты и материалы отдаются от её корня");

const isFile = fs.statSync(target).isFile();
const batch = isFile ? path.dirname(path.dirname(target)) : target;
const htmlDir = isFile ? path.dirname(target) : path.join(target, "html");
const files = isFile ? [target] : fs.existsSync(htmlDir) ? fs.readdirSync(htmlDir).filter((f) => f.endsWith(".html")).sort().map((f) => path.join(htmlDir, f)) : [];
if (!files.length) die(`нет html-файлов в ${htmlDir}`);

// Локальный сервер от корня папки: макет на любой глубине видит /Материалы/... и /Шаблоны/...
const server = http.createServer((req, res) => {
  const rel = decodeURIComponent(new URL(req.url, "http://x").pathname);
  const file = path.normalize(path.join(ROOT, rel));
  if (file !== ROOT && !file.startsWith(ROOT + path.sep)) { res.writeHead(403); return res.end(); }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { "Content-Type": TYPES[path.extname(file).toLowerCase()] || "application/octet-stream" });
    res.end(data);
  });
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const PORT = server.address().port;

const profile = fs.mkdtempSync(path.join(os.tmpdir(), "ad-designer-chrome-"));
const baseArgs = ["--headless=new", "--use-mock-keychain", "--disable-gpu", "--hide-scrollbars", "--no-first-run", "--no-default-browser-check", "--force-device-scale-factor=1", "--allow-pre-commit-input", `--user-data-dir=${profile}`];

// Синхронный запуск заблокировал бы сервер в этом же процессе, поэтому Chrome запускаем асинхронно
function chrome(args) {
  return new Promise((resolve) => {
    const p = spawn(CHROME, [...baseArgs, ...args], { stdio: ["ignore", "pipe", "ignore"] });
    let out = "";
    p.stdout.on("data", (d) => (out += d));
    // Headless Chrome иногда пишет скриншот и не выходит: через 60 с снимаем процесс, файл уже на диске
    const timer = setTimeout(() => p.kill("SIGKILL"), 60000);
    p.on("close", (code) => { clearTimeout(timer); resolve({ code, out }); });
  });
}

// Headless Chrome отдаёт странице окно ниже заданного (1263 px вместо 1350), низ макета не рисовался.
// Поэтому снимаем окно с запасом 240 px и обрезаем PNG до точного размера.
const EXTRA = 240;
async function shot(w, h, url, out) {
  const tmp = out + ".tmp.png";
  await chrome([`--window-size=${w},${h + EXTRA}`, "--virtual-time-budget=6000", `--screenshot=${tmp}`, url]);
  if (!fs.existsSync(tmp)) return;
  const r = spawnSync(PYTHON, ["-c", "import sys;from PIL import Image;Image.open(sys.argv[1]).crop((0,0,int(sys.argv[3]),int(sys.argv[4]))).save(sys.argv[2])", tmp, out, String(w), String(h)]);
  fs.rmSync(tmp, { force: true });
  if (r.status !== 0) console.log(`✗ обрезка PNG не удалась: ${String(r.stderr).slice(-200)}`);
}

const urlOf = (file, q) => `http://127.0.0.1:${PORT}/${path.relative(ROOT, file).split(path.sep).map(encodeURIComponent).join("/")}?${q}`;

function pngSize(file) {
  const b = fs.readFileSync(file);
  if (b.length < 24 || b.toString("latin1", 1, 4) !== "PNG") return null;
  return { w: b.readUInt32BE(16), h: b.readUInt32BE(20), bytes: b.length };
}

const unescapeAttr = (s) => s.replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");

let problems = 0;
const rendered = [];
for (const file of files) {
  const name = path.basename(file, ".html");
  for (const f of formats) {
    const { w, h, dir } = FORMATS[f];
    const outDir = path.join(batch, dir);
    fs.mkdirSync(outDir, { recursive: true });
    const out = path.join(outDir, `${name}.png`);
    const q = `f=${f}${guides ? "&guides=1" : ""}`;
    if (fs.existsSync(out)) fs.rmSync(out);
    await shot(w, h, urlOf(file, q), out);
    const size = fs.existsSync(out) ? pngSize(out) : null;
    if (!size) { console.log(`✗ ${name} ${dir}: PNG не создан`); problems++; continue; }
    if (size.w !== w || size.h !== h) { console.log(`✗ ${name} ${dir}: размер ${size.w}×${size.h}, нужно ${w}×${h}`); problems++; }
    // Автопроверка из Шаблоны/база.js: результат лежит в атрибуте data-qa
    const dom = await chrome([`--window-size=${w},${h + EXTRA}`, "--virtual-time-budget=6000", "--dump-dom", urlOf(file, `f=${f}`)]);
    const m = dom.out.match(/data-qa="([^"]*)"/);
    const issues = m ? JSON.parse(unescapeAttr(m[1])) : null;
    if (issues === null) console.log(`· ${name} ${dir}: автопроверка не подключена (нет /Шаблоны/база.js)`);
    else if (issues.length) { problems += issues.length; console.log(`✗ ${name} ${dir}:`); for (const i of issues) console.log(`    ${i}`); }
    else console.log(`✓ ${name} ${dir}`);
    rendered.push({ name, f, dir, out, w, h });
  }
}

// Лист для проверки глазами: все макеты в реальном размере телефона (375 px по ширине)
if (rendered.length && !isFile) {
  const tiles = rendered.map((r) => `<figure><img src="/${path.relative(ROOT, r.out).split(path.sep).map(encodeURIComponent).join("/")}?${Date.now()}"><figcaption>${r.name} · ${r.dir}</figcaption></figure>`).join("");
  const cols = Math.min(4, rendered.length);
  const sheetW = cols * 375 + (cols + 1) * 24;
  const rows = Math.ceil(rendered.length / cols);
  const tallest = Math.max(...rendered.map((r) => Math.round((r.h / r.w) * 375)));
  const sheetH = rows * (tallest + 44) + 24;
  const sheetFile = path.join(batch, ".лист.html");
  fs.writeFileSync(sheetFile, `<!doctype html><meta charset="utf-8"><style>*{margin:0}body{background:#2a2a2e;width:${sheetW}px;padding:24px;display:grid;grid-template-columns:repeat(${cols},375px);gap:24px;align-items:start;box-sizing:border-box;font:13px -apple-system,sans-serif;color:#bbb}img{width:375px;display:block}figcaption{margin-top:6px}</style>${tiles}`);
  await shot(sheetW, sheetH, urlOf(sheetFile, ""), path.join(batch, "_лист.png"));
  fs.rmSync(sheetFile, { force: true });
  console.log(`Лист для проверки: ${path.relative(ROOT, path.join(batch, "_лист.png"))}`);
}

server.close();
fs.rmSync(profile, { recursive: true, force: true });

if (problems) {
  console.log(`\nПроблем: ${problems}. Исправьте перед сдачей${ready ? ", в «Готовые макеты» ничего не скопировано" : ""}.`);
  process.exit(2);
}

if (ready) {
  const parts = path.relative(path.join(ROOT, "Проекты"), batch).split(path.sep);
  if (parts[0].startsWith("..") || parts[1] !== "Дизайн" || parts[2] !== "Макеты" || !parts[3]) die("--ready работает для папки вида Проекты/<Проект>/Дизайн/Макеты/<партия>");
  const dest = path.join(ROOT, "Готовые макеты", parts[0], parts[3]);
  for (const r of rendered) {
    const d = path.join(dest, r.dir);
    fs.mkdirSync(d, { recursive: true });
    fs.copyFileSync(r.out, path.join(d, path.basename(r.out)));
  }
  console.log(`Скопировано в: ${path.relative(ROOT, dest)}`);
}
console.log(`\nГотово: ${rendered.length} PNG, проблем нет.`);
