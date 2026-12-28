#!/usr/bin/env node
// Новый проект для макетов.
//   node Инструменты/new-project.mjs "Имя проекта" ["путь/к/папке/клиента"]
// Память макетов лежит в подпапке Дизайн/: рядом с ней можно держать остальные файлы проекта.
// Создаёт Проекты/<Имя>/Дизайн/ из Шаблоны/Шаблон проекта и ярлык «Папка клиента».
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PROJECTS = fs.realpathSync(path.join(ROOT, "Проекты"));
const [name, clientDir] = process.argv.slice(2);
if (!name) { console.error('Укажите имя: node Инструменты/new-project.mjs "Имя" ["папка клиента"]'); process.exit(1); }
const project = path.join(PROJECTS, name);
const dest = path.join(project, "Дизайн");
if (fs.existsSync(dest)) { console.error(`Уже есть: ${dest}. Ничего не менял.`); process.exit(1); }
if (clientDir && !fs.existsSync(path.resolve(clientDir))) { console.error(`Нет папки клиента: ${path.resolve(clientDir)}`); process.exit(1); }

fs.cpSync(path.join(ROOT, "Шаблоны", "Шаблон проекта"), dest, { recursive: true });
const rules = path.join(dest, "Правила проекта.md");
fs.writeFileSync(rules, fs.readFileSync(rules, "utf8").replaceAll("[Проект]", name));
for (const d of ["Бренд", "Материалы", "Макеты", "Карточки", "Референсы/_разборы"]) fs.mkdirSync(path.join(dest, d), { recursive: true });
if (clientDir) fs.symlinkSync(path.relative(dest, path.resolve(clientDir)), path.join(dest, "Папка клиента"));

console.log(`Создан: Проекты/${name}/Дизайн${clientDir ? "; ярлык: Папка клиента" : ""}`);
