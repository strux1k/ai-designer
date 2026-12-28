#!/usr/bin/env node
// Вырезка фона: PNG с прозрачностью.
//   node Инструменты/cutout.mjs <фото> <результат.png> [человек|предмет]
// человек (по умолчанию): rembg, модель birefnet-general-lite. Чище край, меньше ореола от старого фона.
// предмет: Apple Vision. Лучше держит стекло и сложные предметы, работает мгновенно, но у людей оставляет ореол.
// Результат всегда смотреть глазами на цветном фоне.
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const [input, output, kind = "человек"] = process.argv.slice(2);
const die = (m) => { console.error(`Ошибка: ${m}`); process.exit(1); };
if (!input || !output) die("нужно: cutout.mjs <фото> <результат.png> [человек|предмет]");
if (!fs.existsSync(input)) die(`нет файла: ${input}`);
if (!["человек", "предмет"].includes(kind)) die(`режим «${kind}»: есть только человек и предмет`);
fs.mkdirSync(path.dirname(path.resolve(output)), { recursive: true });

let r;
if (kind === "предмет") {
  const bin = path.join(HERE, "bin", "fg-cutout");
  if (!fs.existsSync(bin)) {
    fs.mkdirSync(path.dirname(bin), { recursive: true });
    const c = spawnSync("xcrun", ["swiftc", "-O", path.join(HERE, "fg-cutout.swift"), "-o", bin], { stdio: "inherit" });
    if (c.status !== 0) die("не собралась утилита Apple Vision");
  }
  r = spawnSync(bin, [input, output], { stdio: "inherit" });
} else {
  const rembg = path.join(os.homedir(), ".local", "bin", "rembg");
  if (!fs.existsSync(rembg)) die('rembg не установлен: uv tool install "rembg[cpu,cli]" --python 3.12');
  r = spawnSync(rembg, ["i", "-m", "birefnet-general-lite", input, output], { stdio: ["ignore", "ignore", "inherit"], env: { ...process.env, U2NET_HOME: path.join(HERE, "models") } });
}
if (r.status !== 0 || !fs.existsSync(output)) die("вырезка не удалась");
console.log(`Готово (${kind}): ${output}`);
