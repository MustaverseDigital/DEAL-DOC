// Block wiki: client-side search and open / paid filter.
(function () {
  "use strict";
  var box = document.getElementById("search");
  var radios = document.querySelectorAll("input[name='edition']");
  var blocks = document.querySelectorAll(".block");
  var groups = document.querySelectorAll(".group");
  var shown = document.getElementById("shown-count");

  function edition() {
    for (var i = 0; i < radios.length; i++) if (radios[i].checked) return radios[i].value;
    return "all";
  }

  // A search for a group's name ("下注", "betting") finds every block in that group.
  function groupTitle(b) {
    var g = b.parentNode;
    while (g && !(g.className && /(^| )group( |$)/.test(g.className))) g = g.parentNode;
    var h = g ? g.querySelector("h2") : null;
    return h ? h.textContent.toLowerCase() : "";
  }

  function apply() {
    var words = box.value.toLowerCase().split(/\s+/).filter(function (w) { return w; });
    var ed = edition();
    var count = 0;
    for (var i = 0; i < blocks.length; i++) {
      var b = blocks[i];
      var hay = b.getAttribute("data-search") + " " + groupTitle(b);
      var ok = (ed === "all" || b.getAttribute("data-edition") === ed);
      for (var j = 0; ok && j < words.length; j++) if (hay.indexOf(words[j]) < 0) ok = false;
      b.hidden = !ok;
      if (ok) count++;
    }
    for (var g = 0; g < groups.length; g++) {
      groups[g].hidden = groups[g].querySelectorAll(".block:not([hidden])").length === 0;
    }
    shown.textContent = String(count);
  }

  box.addEventListener("input", apply);
  for (var i = 0; i < radios.length; i++) radios[i].addEventListener("change", apply);
  apply();
})();
