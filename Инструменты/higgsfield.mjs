#!/usr/bin/env node
// Картинки через Higgsfield (CLI higgsfield, ваш аккаунт). Генерация с нуля и обработка настоящего фото.
//   node Инструменты/higgsfield.mjs "промт" <результат.png> [--image фото.jpg ...] [--model nano_banana_pro]
//        [--aspect 4:5|9:16|1:1|16:9] [--resolution 1k|2k|4k] [--quality low|medium|high] [--cost]
// Промт можно передать файлом: @путь/к/промту.txt. Несколько --image = несколько референсов.
// --cost только показывает цену. Каждый запуск пишется в расходы-higgsfield.csv.
// Предохранитель: HF_DAY_LIMIT кредитов в день (60 по умолчанию).
// Вход слетел («Not authenticated»): владелец сам запускает в терминале `higgsfield auth login`.
import fs from "node:fs";
import path from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";

const run = promisify(execFile);
const HERE = path.dirname(fileURLToPath(import.meta.url));
const LOG = path.join(HERE, "расходы-higgsfield.csv");
const die = (m) => { console.error(`Ошибка: ${m}`); process.exit(1); };

const argv = process.argv.slice(2);
const opt = (name, dflt) => { const i = argv.indexOf(name); if (i < 0) return dflt; const v = argv[i + 1]; argv.splice(i, 2); return v; };
const flag = (name) => { const i = argv.indexOf(name); if (i < 0) return false; argv.splice(i, 1); return true; };
const onlyCost = flag("--cost");
const images = []; for (let v; (v = opt("--image", null)); ) images.push(path.resolve(v));
const model = opt("--model", "nano_banana_pro");
const aspect = opt("--aspect", "4:5");
const resolution = opt("--resolution", "2k");
const quality = opt("--quality", model.startsWith("gpt_image") ? "high" : null);
let [prompt, output] = argv;
if (!prompt || (!output && !onlyCost)) die('нужно: higgsfield.mjs "промт" <результат.png> [--image фото.jpg] [--model ...] [--aspect 4:5]');
if (prompt.startsWith("@")) prompt = fs.readFileSync(prompt.slice(1), "utf8").trim();
for (const f of images) if (!fs.existsSync(f)) die(`нет файла ${f}`);

const params = ["--prompt", prompt, "--aspect_ratio", aspect, "--resolution", resolution];
if (quality) params.push("--quality", quality);
for (const f of images) params.push("--image", f);

const hf = async (args) => {
  try { return (await run("higgsfield", [...args, "--json"], { maxBuffer: 64e6 })).stdout; }
  catch (e) { die(`Higgsfield: ${String(e.stderr || e.stdout || e.message).slice(0, 500)}`); }
};

const credits = Number(JSON.parse(await hf(["generate", "cost", model, ...params])).credits);
if (onlyCost) { console.log(`Цена: ${credits} кредита (${model}, ${aspect}, ${resolution})`); process.exit(0); }

const today = new Date().toLocaleDateString("sv-SE");
const LIMIT = Number(process.env.HF_DAY_LIMIT || 60);
const rows = fs.existsSync(LOG) ? fs.readFileSync(LOG, "utf8").trim().split("\n").slice(1) : [];
const spent = rows.filter((r) => r.startsWith(today)).reduce((s, r) => s + Number(r.split(",")[4] || 0), 0);
if (spent + credits > LIMIT) die(`за сегодня ${spent} кредитов, предел ${LIMIT}. Поднять можно только с согласия владельца: HF_DAY_LIMIT=120`);

const t0 = Date.now();
const raw = await hf(["generate", "create", model, ...params, "--wait", "--wait-timeout", "15m"]);
const url = raw.match(/https?:\/\/[^"\s\\]+\.(?:png|jpe?g|webp)(?:\?[^"\s\\]*)?/g)?.filter((u) => !/min|thumb|preview/i.test(path.basename(u))).find((u) => JSON.stringify(JSON.parse(raw)).includes(`"result_url":"${u}"`)) 
  ?? raw.match(/"(?:result_url|url|raw_url)"\s*:\s*"(https?:[^"]+)"/)?.[1];
if (!url) die(`в ответе нет картинки: ${raw.slice(0, 600)}`);
const res = await fetch(url);
if (!res.ok) die(`картинка не скачалась: ${res.status} ${url}`);
fs.mkdirSync(path.dirname(path.resolve(output)), { recursive: true });
fs.writeFileSync(output, Buffer.from(await res.arrayBuffer()));
if (!fs.existsSync(LOG)) fs.writeFileSync(LOG, "дата,модель,формат,разрешение,кредиты,референсов,файл\n");
fs.appendFileSync(LOG, `${today},${model},${aspect},${resolution},${credits},${images.length},${path.basename(output)}\n`);
console.log(`Готово за ${Math.round((Date.now() - t0) / 1000)} с: ${output}`);
console.log(`Списано: ${credits} кр. За сегодня: ${spent + credits} кр. Ссылка: ${url}`);
