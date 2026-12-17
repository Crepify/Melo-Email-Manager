/* squircle superellipse clipPath generator (extracted from index.html for strict CSP) */
(function () {
      var n = 4.5, N = 96, pts = [];
      for (var i = 0; i <= N; i++) {
        var t = i / N * Math.PI * 2;
        var c = Math.cos(t), s = Math.sin(t);
        var x = Math.sign(c) * Math.pow(Math.abs(c), 2 / n);
        var y = Math.sign(s) * Math.pow(Math.abs(s), 2 / n);
        pts.push((((x + 1) / 2)).toFixed(4) + "," + (((y + 1) / 2)).toFixed(4));
      }
      document.getElementById("sqpath").setAttribute("d", "M" + pts.join("L") + "Z");
    })();
