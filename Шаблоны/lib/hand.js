// Рукописные пометки на макете. Подключать перед /Шаблоны/база.js:
//   <script src="/Шаблоны/lib/rough.js"></script><script src="/Шаблоны/lib/rough-notation.js"></script><script src="/Шаблоны/lib/hand.js"></script>
// Разметка:
//   <span data-hand="underline|circle|box|highlight|strike-through|crossed-off|bracket">текст</span>
//     data-hand-color="#f00"  data-hand-width="6"  data-hand-padding="10"
//   <svg data-arrow="x1,y1 cx,cy x2,y2" style="position:absolute;left:..;top:..;width:..;height:.."></svg>  стрелка от руки, координаты внутри svg
//     data-hand-color="#f00"  data-hand-width="7"
(function () {
  function accent() { return getComputedStyle(document.body).getPropertyValue("--accent").trim() || "#111"; }
  function draw() {
    document.querySelectorAll("[data-hand]").forEach(function (el, i) {
      var note = RoughNotation.annotate(el, {
        type: el.dataset.hand,
        color: el.dataset.handColor || accent(),
        strokeWidth: +(el.dataset.handWidth || 6),
        padding: +(el.dataset.handPadding || 8),
        iterations: 2,
        animate: false,
      });
      note.show();
    });
    document.querySelectorAll("svg[data-arrow]").forEach(function (svg, i) {
      var p = svg.dataset.arrow.trim().split(/\s+/).map(function (s) { return s.split(",").map(Number); });
      var color = svg.dataset.handColor || accent();
      var width = +(svg.dataset.handWidth || 7);
      var rc = rough.svg(svg);
      var opt = { stroke: color, strokeWidth: width, roughness: 1.4, bowing: 1.2, seed: 11 + i };
      svg.appendChild(rc.curve(p, opt));
      var a = p[p.length - 1], b = p[p.length - 2];
      var ang = Math.atan2(a[1] - b[1], a[0] - b[0]);
      var len = width * 6;
      [-0.55, 0.55].forEach(function (d) {
        svg.appendChild(rc.line(a[0], a[1], a[0] - len * Math.cos(ang + d), a[1] - len * Math.sin(ang + d), opt));
      });
      svg.style.overflow = "visible";
    });
  }
  (document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve()).then(draw);
})();
