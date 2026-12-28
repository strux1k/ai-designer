#!/usr/bin/env node
// Генерация образа через OpenAI. Текст на макет ставится в Figma или HTML, на картинке текста быть не должно.
//   node Инструменты/generate.mjs "промт" <результат.png> [--quality low|medium|high] [--size 1024x1536] [--model gpt-image-2.5-flare]
// Промт можно передать файлом: @путь/к/промту.txt
// Каждый запрос пишется в Инструменты/расходы-генерации.csv с точной стоимостью из ответа API.
// Предохранитель: при расходе больше GEN_DAY_LIMIT за день ($5 по умолчанию) новые запросы не отправляются.
// Цены: текст $5, картинка на входе $8, картинка на выходе $30 за 1 млн токенов (сверьте со страницей модели OpenAI: цены меняются).
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ENV = path.join(process.env.HOME || "", ".config", "ai-designer", ".env");
const LOG = path.join(HERE, "расходы-генерации.csv");
const die = (m) => { console.error(`Ошибка: ${m}`); process.exit(1); };

const argv = process.argv.slice(2);
const opt = (name, dflt) => { const i = argv.indexOf(name); if (i < 0) return dflt; const v = argv[i + 1]; argv.splice(i, 2); return v; };
const quality = opt("--quality", "medium");
const size = opt("--size", "1024x1536");
const model = opt("--model", "gpt-image-2.5-flare");
let [prompt, output] = argv;
if (!prompt || !output) die('нужно: generate.mjs "промт" <результат.png> [--quality medium] [--size 1024x1536] [--model ...]');
if (prompt.startsWith("@")) prompt = fs.readFileSync(prompt.slice(1), "utf8").trim();

const key = (fs.existsSync(ENV) ? fs.readFileSync(ENV, "utf8") : "").match(/^OPENAI_API_KEY=["']?([^"'\s]+)/m)?.[1];
if (!key) die("нет ключа OPENAI_API_KEY: положи его в ~/.config/ai-designer/.env");

const today = new Date().toLocaleDateString("sv-SE");
const LIMIT = Number(process.env.GEN_DAY_LIMIT || 5);
const rows = fs.existsSync(LOG) ? fs.readFileSync(LOG, "utf8").trim().split("\n").slice(1) : [];
const spent = rows.filter((r) => r.startsWith(today)).reduce((s, r) => s + Number(r.split(",")[6] || 0), 0);
if (spent >= LIMIT) die(`за сегодня потрачено $${spent.toFixed(2)}, предохранитель $${LIMIT}. Поднять можно только с согласия владельца: GEN_DAY_LIMIT=10`);

const t0 = Date.now();
const res = await fetch("https://api.openai.com/v1/images/generations", {
  method: "POST",
  headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
  body: JSON.stringify({ model, prompt, size, quality, n: 1 }),
});
const data = await res.json().catch(() => ({}));
if (!res.ok) die(`OpenAI ответил ${res.status}: ${String(data?.error?.message || "").slice(0, 300)}`);
const b64 = data.data?.[0]?.b64_json;
if (!b64) die("в ответе нет картинки");
fs.mkdirSync(path.dirname(path.resolve(output)), { recursive: true });
fs.writeFileSync(output, Buffer.from(b64, "base64"));

const u = data.usage || {};
const text = u.input_tokens_details?.text_tokens ?? 0;
const img = u.input_tokens_details?.image_tokens ?? 0;
const out = u.output_tokens ?? 0;
const usd = (text * 5 + img * 8 + out * 30) / 1e6;
if (!fs.existsSync(LOG)) fs.writeFileSync(LOG, "дата,модель,размер,качество,токены_вход,токены_выход,usd,файл\n");
fs.appendFileSync(LOG, `${today},${model},${size},${quality},${text + img},${out},${usd.toFixed(4)},${path.basename(output)}\n`);
console.log(`Готово за ${Math.round((Date.now() - t0) / 1000)} с: ${output}`);
console.log(`Стоимость: $${usd.toFixed(3)} (токены: вход ${text + img}, выход ${out}). За сегодня: $${(spent + usd).toFixed(3)}.`);
