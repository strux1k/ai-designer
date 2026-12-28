#!/bin/bash
# Установка дизайнера. ./install.sh: основа. ./install.sh --photo: ещё вырезка фона и увеличение фото.
# Можно запускать повторно: ваши файлы и ключи не трогает.
set -u
cd "$(dirname "$0")" || exit 1
ROOT="$(pwd -P)"
export PATH="$PATH:/opt/homebrew/bin:/usr/local/bin:$HOME/.local/bin"
ENV_DIR="$HOME/.config/ai-designer"
ok()   { echo "  ✅ $1"; }
warn() { echo "  ⚠️  $1"; }
die()  { echo "  ❌ $1"; exit 1; }

echo "1. Программы"
[ "$(uname)" = "Darwin" ] || die "Комплект рассчитан на Mac"
command -v node >/dev/null || die "Нужен Node.js 18 или новее: https://nodejs.org"
[ "$(node -p 'process.versions.node.split(".")[0]')" -ge 18 ] || die "Node.js старый, нужен 18 или новее"
ok "node"
command -v claude >/dev/null && ok "claude" || warn "Не найдена команда claude: https://claude.com/claude-code"
[ -d "/Applications/Google Chrome.app" ] && ok "Google Chrome" || die "Нужен Google Chrome в папке «Программы»: https://www.google.com/chrome"

echo "2. Библиотека картинок (Pillow)"
PY=""
for p in python3 /usr/bin/python3; do "$p" -c "import PIL" 2>/dev/null && { PY="$p"; break; }; done
if [ -z "$PY" ]; then
  for p in python3 /usr/bin/python3; do
    "$p" -m pip install --user --quiet pillow >/dev/null 2>&1 && "$p" -c "import PIL" 2>/dev/null && { PY="$p"; break; }
  done
fi
[ -n "$PY" ] || die "Pillow не поставилась. Выполните xcode-select --install и запустите установку ещё раз"
ok "Pillow ($PY)"

echo "3. Ключи"
mkdir -p "$ENV_DIR"
if [ ! -f "$ENV_DIR/.env" ]; then ( umask 077; echo 'OPENAI_API_KEY=' > "$ENV_DIR/.env" ); ok "создан $ENV_DIR/.env, ключ OpenAI впишите сами, если нужна генерация"; else ok "$ENV_DIR/.env уже есть, не трогаю"; fi

if [ "${1:-}" = "--photo" ]; then
  echo "4. Вырезка и увеличение фото"
  ESR="Инструменты/realesrgan"
  if [ -x "$ESR/realesrgan-ncnn-vulkan" ]; then ok "Real-ESRGAN уже есть"; else
    TMP="$(mktemp -d)"
    curl -fL --progress-bar -o "$TMP/esr.zip" https://github.com/xinntao/Real-ESRGAN/releases/download/v0.2.5.0/realesrgan-ncnn-vulkan-20220424-macos.zip \
      && unzip -q "$TMP/esr.zip" -d "$TMP/esr" && mkdir -p "$ESR/models" \
      && cp "$TMP/esr/realesrgan-ncnn-vulkan" "$ESR/" && cp "$TMP/esr/models/realesrgan-x4plus."* "$ESR/models/" \
      && chmod +x "$ESR/realesrgan-ncnn-vulkan" && ok "Real-ESRGAN" || warn "Real-ESRGAN не скачался, увеличение фото работать не будет"
    rm -rf "$TMP"
  fi
  if [ -x "$HOME/.local/bin/rembg" ]; then ok "rembg уже есть"
  elif command -v uv >/dev/null; then uv tool install "rembg[cpu,cli]" --python 3.12 && ok "rembg" || warn "rembg не поставился"
  else warn "Для вырезки людей нужен uv: https://docs.astral.sh/uv/ . Поставьте его и запустите ./install.sh --photo ещё раз"; fi
  xcrun --find swiftc >/dev/null 2>&1 && ok "Apple Vision для вырезки предметов" || warn "Для вырезки предметов выполните xcode-select --install"
fi

echo "Проверка: пробный макет"
T="$(mktemp -d "$ROOT/Проекты/.проба-XXXXXX")"
trap 'rm -rf "$T"' EXIT
mkdir -p "$T/html" && cp Шаблоны/макет.html "$T/html/proba.html"
if node Инструменты/render.mjs "$T" --formats 4x5 >"$T/log" 2>&1; then ok "макет 1080×1350 собран"; else cat "$T/log"; die "рендер не прошёл"; fi

echo
echo "Готово. Подключите Figma (README, шаг 4) и откройте эту папку в Claude Code."
