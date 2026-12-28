// Формат макета и автопроверка. Подключать последним перед </body>.
// Пометки в разметке:
//   data-key    главный текст, CTA, логотип: не должен попадать в зоны интерфейса
//   data-bleed  разрешён выход за край (например, слово, обрезанное краем кадра)
//   data-small  разрешён мелкий текст (сноска)
//   data-overlap разрешено намеренное наложение на другой главный элемент
(function () {
  var params = new URLSearchParams(location.search);
  var format = params.get("f") || "4x5";
  var root = document.documentElement;
  root.setAttribute("data-format", format);

  var custom = format.match(/^(\d{3,4})x(\d{3,4})$/);
  var H = custom ? +custom[2] : { "4x5": 1350, "9x16": 1920, "1x1": 1080 }[format] || 1350;
  var W = custom ? +custom[1] : 1080;
  root.style.setProperty("--w", W + "px");
  root.style.setProperty("--h", H + "px");
  // Зоны 9:16: верх 14 %, бок 6 %, низ 35 %, самая осторожная трактовка для Stories и Reels
  var safe = format === "9x16" ? { top: 270, bottom: 1250, left: 65, right: 1015 } : { top: 24, bottom: H - 24, left: 24, right: W - 24 };
  var MIN_FONT = 36; // 36 px на холсте примерно 12,5 px на телефоне шириной 375 px

  if (params.get("guides") && format === "9x16") {
    var add = function (css, cls, text) { var d = document.createElement("div"); d.className = cls; d.style.cssText = css; d.textContent = text || ""; document.body.appendChild(d); };
    add("top:0;height:270px", "qa-zone", "Верх 270 px: интерфейс");
    add("top:1250px;height:670px", "qa-zone", "Низ 670 px: интерфейс Reels");
    add("left:0", "qa-side");
    add("right:0", "qa-side");
  }

  function hasOwnText(el) {
    for (var i = 0; i < el.childNodes.length; i++) {
      var n = el.childNodes[i];
      if (n.nodeType === 3 && n.textContent.trim()) return true;
    }
    return false;
  }
  function label(el) {
    var t = (el.textContent || el.getAttribute("alt") || el.tagName).trim().replace(/\s+/g, " ");
    return "«" + t.slice(0, 40) + (t.length > 40 ? "…" : "") + "»";
  }
  function visible(el) {
    var s = getComputedStyle(el);
    var r = el.getBoundingClientRect();
    return s.display !== "none" && s.visibility !== "hidden" && +s.opacity !== 0 && r.width > 0 && r.height > 0;
  }

  function rgb(c) { var m = c.match(/[\d.]+/g); return m ? m.map(Number) : null; }
  function lum(c) { var a = c.slice(0, 3).map(function (v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * a[0] + 0.7152 * a[1] + 0.0722 * a[2]; }
  // Контраст текста к тому, что реально лежит под его центром. Картинка, градиент или полупрозрачный слой под текстом: не проверяем, это смотрят глазами.
  function lowContrast(el) {
    var fg = rgb(getComputedStyle(el).color);
    if (!fg || (fg.length > 3 && fg[3] === 0)) return null;
    var r = el.getBoundingClientRect();
    var cx = Math.max(1, Math.min(W - 1, r.left + r.width / 2)), cy = Math.max(1, Math.min(H - 1, r.top + r.height / 2));
    var stack = document.elementsFromPoint(cx, cy);
    for (var i = 0; i < stack.length; i++) {
      var p = stack[i];
      if (p === document.documentElement || (p !== el && el.contains(p))) continue;
      if (p.tagName === "IMG" || p.tagName === "svg") return null;
      var s = getComputedStyle(p);
      if (s.backgroundImage !== "none" || s.backdropFilter !== "none" && s.backdropFilter) return null;
      var bg = rgb(s.backgroundColor);
      if (!bg || (bg.length > 3 && bg[3] === 0)) continue;
      if (bg.length > 3 && bg[3] < 0.95) return null;
      var a = lum(fg), c = lum(bg), k = (Math.max(a, c) + 0.05) / (Math.min(a, c) + 0.05);
      return k < 2.2 ? k : null;
    }
    return null;
  }

  function check() {
    var issues = [];
    var all = document.body.querySelectorAll("*");
    for (var i = 0; i < all.length; i++) {
      var el = all[i];
      if (/^(SCRIPT|STYLE)$/.test(el.tagName) || el.className === "qa-zone" || el.className === "qa-side" || !visible(el)) continue;
      var text = hasOwnText(el);
      if (!text && !el.hasAttribute("data-key")) continue;
      var r = el.getBoundingClientRect();
      if (text && !el.closest("[data-bleed]") && (r.left < -1 || r.top < -1 || r.right > W + 1 || r.bottom > H + 1)) issues.push("выходит за край холста: " + label(el));
      if (text) { var lc = lowContrast(el); if (lc) issues.push("текст почти не виден на фоне, контраст " + lc.toFixed(1) + ": " + label(el)); }
      if (text && !el.closest("[data-small]") && parseFloat(getComputedStyle(el).fontSize) < MIN_FONT) issues.push("мелкий текст " + Math.round(parseFloat(getComputedStyle(el).fontSize)) + " px (минимум " + MIN_FONT + "): " + label(el));
      if (el.closest("[data-key]") && (r.top < safe.top - 1 || r.bottom > safe.bottom + 1 || r.left < safe.left - 1 || r.right > safe.right + 1)) issues.push("главный элемент в зоне интерфейса или у края: " + label(el) + " (y " + Math.round(r.top) + "–" + Math.round(r.bottom) + ", нужно " + safe.top + "–" + safe.bottom + ")");
    }
    var keys = [].slice.call(document.body.querySelectorAll("[data-key]")).filter(function (k) { return visible(k) && !k.parentElement.closest("[data-key]"); });
    for (var a = 0; a < keys.length; a++) for (var b = a + 1; b < keys.length; b++) {
      if (keys[a].hasAttribute("data-overlap") || keys[b].hasAttribute("data-overlap")) continue;
      var ra = keys[a].getBoundingClientRect(), rb = keys[b].getBoundingClientRect();
      var ox = Math.min(ra.right, rb.right) - Math.max(ra.left, rb.left), oy = Math.min(ra.bottom, rb.bottom) - Math.max(ra.top, rb.top);
      if (ox > 4 && oy > 4) issues.push("главные элементы наложились: " + label(keys[a]) + " и " + label(keys[b]));
    }
    var imgs = document.images;
    for (var j = 0; j < imgs.length; j++) if (imgs[j].complete && !imgs[j].naturalWidth) issues.push("картинка не загрузилась: " + imgs[j].getAttribute("src"));
    root.setAttribute("data-qa", JSON.stringify(issues));
  }

  (document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve()).then(check);
})();
