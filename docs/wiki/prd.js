// PRD tool page: builds the form from the embedded data and renders the summary on every change.
(function () {
  "use strict";
  var data = window.DEAL_PRD_DATA;
  var P = window.DealPrd;
  var form = document.getElementById("prd-form");
  var out = document.getElementById("prd-summary");
  var lastSummary = null;

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined && text !== null) e.textContent = text;
    return e;
  }

  // ── form ────────────────────────────────────────────────────────────────
  function textField(id, label, multiline) {
    var wrap = el("div", "field");
    var lab = el("label", "label", label);
    lab.setAttribute("for", "f-" + id);
    var input = el(multiline ? "textarea" : "input");
    input.id = "f-" + id;
    input.name = id;
    if (!multiline) input.type = "text";
    else input.rows = 3;
    wrap.appendChild(lab);
    wrap.appendChild(input);
    return wrap;
  }

  function buildForm() {
    var intro = el("fieldset", "q");
    intro.appendChild(el("legend", null, "遊戲是什麼"));
    intro.appendChild(textField("name", "遊戲名稱", false));
    intro.appendChild(textField("oneLine", "一句話說明", false));
    form.appendChild(intro);

    data.questions.forEach(function (q, qi) {
      var fs = el("fieldset", "q");
      fs.appendChild(el("legend", null, (qi + 1) + ". " + q.title));
      q.parts.forEach(function (p) {
        var wrap = el("div", "field");
        if (p.type === "number") {
          var lab = el("label", "label", p.label);
          lab.setAttribute("for", "f-" + p.id);
          var input = el("input");
          input.type = "number";
          input.min = "0";
          input.max = "99";
          input.id = "f-" + p.id;
          input.name = p.id;
          wrap.appendChild(lab);
          wrap.appendChild(input);
        } else {
          wrap.appendChild(el("div", "label", p.label));
          var opts = el("div", "options");
          p.options.forEach(function (o) {
            var l = el("label", "opt");
            var i = el("input");
            i.type = p.type === "multi" ? "checkbox" : "radio";
            i.name = p.id;
            i.value = o.id;
            l.appendChild(i);
            l.appendChild(el("span", null, o.label));
            opts.appendChild(l);
          });
          wrap.appendChild(opts);
        }
        fs.appendChild(wrap);
      });
      form.appendChild(fs);
    });

    var other = el("fieldset", "q");
    other.appendChild(el("legend", null, "其他"));
    other.appendChild(textField("otherRules", "其他規則", true));
    form.appendChild(other);
  }

  function readAnswers() {
    var a = {};
    ["name", "oneLine", "otherRules"].forEach(function (id) {
      a[id] = document.getElementById("f-" + id).value;
    });
    data.questions.forEach(function (q) {
      q.parts.forEach(function (p) {
        if (p.type === "number") {
          a[p.id] = document.getElementById("f-" + p.id).value;
          return;
        }
        var checked = [];
        var inputs = form.querySelectorAll("input[name='" + p.id + "']");
        for (var i = 0; i < inputs.length; i++) if (inputs[i].checked) checked.push(inputs[i].value);
        a[p.id] = p.type === "multi" ? checked : (checked[0] || "");
      });
    });
    return a;
  }

  function writeAnswers(a) {
    ["name", "oneLine", "otherRules"].forEach(function (id) {
      document.getElementById("f-" + id).value = a[id] || "";
    });
    data.questions.forEach(function (q) {
      q.parts.forEach(function (p) {
        if (p.type === "number") {
          document.getElementById("f-" + p.id).value = a[p.id] === undefined ? "" : a[p.id];
          return;
        }
        var want = Array.isArray(a[p.id]) ? a[p.id] : [a[p.id]];
        var inputs = form.querySelectorAll("input[name='" + p.id + "']");
        for (var i = 0; i < inputs.length; i++) inputs[i].checked = want.indexOf(inputs[i].value) >= 0;
      });
    });
  }

  // ── summary ─────────────────────────────────────────────────────────────
  function section(title) {
    var s = el("section", "sum-sec");
    s.appendChild(el("h3", null, title));
    out.appendChild(s);
    return s;
  }

  function blockList(blocks, linked) {
    var ul = el("ul", "blocklist");
    blocks.forEach(function (b) {
      var li = el("li");
      var code = el("code", null, b.type);
      if (linked) {
        var a = el("a");
        a.href = b.href;
        a.appendChild(code);
        li.appendChild(a);
      } else {
        li.appendChild(code);
      }
      li.appendChild(el("span", "muted", " " + b.summary));
      ul.appendChild(li);
    });
    return ul;
  }

  function render() {
    var sum = P.buildSummary(readAnswers(), data);
    lastSummary = sum;
    out.textContent = "";
    out.appendChild(el("h2", null, "設計摘要" + (sum.name ? "：" + sum.name : "")));
    if (sum.oneLine) out.appendChild(el("p", "lead", sum.oneLine));

    var s1 = section("規則摘要");
    var ul = el("ul");
    if (!sum.rules.length) ul.appendChild(el("li", "muted", "還沒有回答。"));
    sum.rules.forEach(function (r) { ul.appendChild(el("li", null, r)); });
    sum.notes.forEach(function (r) { ul.appendChild(el("li", "muted", r)); });
    s1.appendChild(ul);

    var s2 = section("流程");
    var ol = el("ol", "flow");
    sum.flow.forEach(function (st) {
      var li = el("li", "flow-step");
      li.appendChild(el("span", "flow-name", st.name));
      li.appendChild(el("span", "flow-text", st.text));
      ol.appendChild(li);
    });
    s2.appendChild(ol);
    s2.appendChild(el("p", "muted", sum.loop));

    var s3 = section("開源積木做得到");
    if (!sum.open.length) s3.appendChild(el("p", "muted", "（沒有）"));
    sum.open.forEach(function (c) {
      var d = el("div", "cap");
      d.appendChild(el("h4", null, c.label));
      d.appendChild(el("p", null, c.line));
      d.appendChild(blockList(c.blocks, true));
      s3.appendChild(d);
    });

    var s4 = section("需要付費版");
    s4.className += " paid";
    s4.appendChild(el("p", "count-line", "你的遊戲有 " + sum.paidCount + " 項需要付費版。"));
    sum.paid.forEach(function (c) {
      var d = el("div", "cap");
      d.appendChild(el("h4", null, c.label));
      d.appendChild(blockList(c.blocks, false));
      s4.appendChild(d);
    });

    var s5 = section("開源版積木目錄裡沒有，要自己寫");
    if (!sum.custom.length) s5.appendChild(el("p", "muted", "（沒有）"));
    var cl = el("ul");
    sum.custom.forEach(function (c) {
      var li = el("li");
      li.appendChild(el("strong", null, c.label + "："));
      li.appendChild(document.createTextNode(c.line + P.NO_BLOCK + (c.hint || "")));
      cl.appendChild(li);
    });
    s5.appendChild(cl);

    document.getElementById("agent-text").value = P.agentText(sum);
  }

  // ── buttons ─────────────────────────────────────────────────────────────
  function download() {
    if (!lastSummary) render();
    var md = P.toMarkdown(lastSummary);
    var blob = new Blob([md], { type: "text/markdown;charset=utf-8" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = (lastSummary.name || "design-summary") + ".md";
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 0);
  }

  function copyAgent() {
    var ta = document.getElementById("agent-text");
    var note = document.getElementById("copy-note");
    function done(ok) { note.textContent = ok ? "已複製。" : "請手動選取上面的文字複製。"; }
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(ta.value).then(function () { done(true); }, function () { fallback(); });
    } else {
      fallback();
    }
    function fallback() {
      ta.focus();
      ta.select();
      var ok = false;
      try { ok = document.execCommand("copy"); } catch (e) { ok = false; }
      done(ok);
    }
  }

  buildForm();
  var ex = document.getElementById("examples");
  data.examples.forEach(function (e) {
    var b = el("button", "btn", e.label);
    b.type = "button";
    b.addEventListener("click", function () { writeAnswers(e.answers); render(); });
    ex.appendChild(b);
  });
  form.addEventListener("input", render);
  form.addEventListener("change", render);
  document.getElementById("btn-md").addEventListener("click", download);
  document.getElementById("btn-copy").addEventListener("click", copyAgent);
  render();
})();
