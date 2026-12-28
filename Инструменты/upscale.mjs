#!/usr/bin/env node
// Увеличение фото в 4 раза через Real-ESRGAN (модель realesrgan-x4plus).
//   node Инструменты/upscale.mjs <фото> <результат.png>
// Модель дорисовывает детали: убирает размытие, но может выдумать текстуры, лица и мелкие надписи. Результат смотреть глазами, особенно лица.
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const dir = path.join(HERE, "realesrgan");
const [input, output] = process.argv.slice(2);
const die = (m) => { console.error(`Ошибка: ${m}`); process.exit(1); };
if (!input || !output) die("нужно: upscale.mjs <фото> <результат.png>");
if (!fs.existsSync(path.join(dir, "realesrgan-ncnn-vulkan"))) die("Real-ESRGAN не установлен: запустите ./install.sh --photo");
if (!fs.existsSync(input)) die(`нет файла: ${input}`);
fs.mkdirSync(path.dirname(path.resolve(output)), { recursive: true });
const r = spawnSync(path.join(dir, "realesrgan-ncnn-vulkan"), ["-i", path.resolve(input), "-o", path.resolve(output), "-n", "realesrgan-x4plus", "-m", path.join(dir, "models")], { cwd: dir, stdio: ["ignore", "ignore", "pipe"] });
if (r.status !== 0 || !fs.existsSync(output)) die(`увеличение не удалось: ${String(r.stderr).slice(-200)}`);
console.log(`Готово: ${output}`);
