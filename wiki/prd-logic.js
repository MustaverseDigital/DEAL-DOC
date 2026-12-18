// PRD tool: turns the answers of the eight questions into a design summary.
// Pure functions only (no DOM), so the same code runs in the page and in check_site.py (Node).
(function (root) {
  "use strict";

  function partIndex(data) {
    var parts = {};
    data.questions.forEach(function (q) {
      q.parts.forEach(function (p) { parts[p.id] = p; });
    });
    return parts;
  }

  function optionOf(part, id) {
    if (!part || !part.options) return null;
    for (var i = 0; i < part.options.length; i++) {
      if (part.options[i].id === id) return part.options[i];
    }
    return null;
  }

  function asList(v) {
    if (v === undefined || v === null || v === "") return [];
    return Array.isArray(v) ? v : [v];
  }

  function has(answers, partId, optId) {
    return asList(answers[partId]).indexOf(optId) >= 0;
  }

  function numberOf(answers, partId) {
    var n = parseInt(answers[partId], 10);
    return isNaN(n) || n < 0 ? 0 : n;
  }

  // Capability ids chosen by the answers, in question order, without duplicates.
  function capsFor(answers, data) {
    var out = [];
    function add(id) { if (out.indexOf(id) < 0) out.push(id); }
    data.questions.forEach(function (q) {
      q.parts.forEach(function (p) {
        if (p.type === "number") {
          if (numberOf(answers, p.id) > 0) (p.capsWhenPositive || []).forEach(add);
          return;
        }
        if (p.type === "text") return;
        asList(answers[p.id]).forEach(function (optId) {
          var o = optionOf(p, optId);
          if (o) o.caps.forEach(add);
        });
      });
    });
    return out;
  }

  function labelsOf(answers, parts, partId) {
    var p = parts[partId];
    var out = [];
    asList(answers[partId]).forEach(function (id) {
      var o = optionOf(p, id);
      if (o) out.push(o.label);
    });
    return out;
  }

  function trimText(v) { return (v === undefined || v === null) ? "" : String(v).trim(); }

  function ruleSentences(answers, data) {
    var parts = partIndex(data);
    var s = [];
    var deck = asList(answers.deck)[0];
    if (deck === "standard52") s.push("用一副標準撲克牌（52 張）。");
    else if (deck === "jokers") s.push("用 52 張撲克牌，再加上鬼牌。");
    else if (deck === "custom") s.push("用自己設計的卡片。");

    var sn = asList(answers.suitNumber)[0];
    if (sn === "both") s.push("花色和點數都會影響規則。");
    else if (sn === "suit") s.push("規則只看花色。");
    else if (sn === "number") s.push("規則只看點數。");
    else if (sn === "neither") s.push("花色和點數都不影響規則。");

    var places = labelsOf(answers, parts, "places");
    if (places.length) s.push("牌會放在：" + places.join("、") + "。");

    if (answers.perPlayer !== undefined && answers.perPlayer !== "") {
      var n = numberOf(answers, "perPlayer");
      s.push(n > 0 ? "開局每位玩家拿 " + n + " 張牌。" : "開局不發牌給玩家。");
    }
    if (has(answers, "staged", "yes")) s.push("桌上共用的牌分幾次翻開。");
    if (has(answers, "refill", "yes")) s.push("遊戲中會抽牌、補牌。");
    else if (has(answers, "refill", "no")) s.push("遊戲中不再抽牌。");
    if (has(answers, "runsOut", "recycle")) s.push("抽牌堆抽完時，把棄牌堆洗回去繼續抽。");
    else if (has(answers, "runsOut", "end")) s.push("抽牌堆抽完時，遊戲結束。");
    else if (has(answers, "runsOut", "never")) s.push("抽牌堆不會抽完。");

    var acts = labelsOf(answers, parts, "actions");
    if (acts.length) s.push("輪到時，玩家可以：" + acts.join("、") + "。");

    var judge = labelsOf(answers, parts, "judge");
    if (judge.length) s.push("判定方式：" + judge.join("、") + "。");

    var fx = asList(answers.effects).filter(function (id) { return id !== "none"; });
    if (fx.length) {
      s.push("特殊效果：" + labelsOf({ effects: fx }, parts, "effects").join("、") + "。");
    } else if (asList(answers.effects).length) {
      s.push("沒有特殊效果。");
    }

    var players = labelsOf(answers, parts, "players");
    var opps = labelsOf(answers, parts, "opponents");
    if (players.length || opps.length) {
      var t = (players.length ? players[0] + "玩家" : "玩家人數未定");
      if (opps.length) t += "，對手是" + opps.join("、");
      s.push(t + "。");
    }
    var ts = labelsOf(answers, parts, "turnStyle");
    if (ts.length) s.push("回合：" + ts[0] + "。");

    var win = labelsOf(answers, parts, "win");
    if (win.length) s.push("勝負：" + win.join("、") + "。");

    var other = trimText(answers.otherRules);
    if (other) s.push("其他規則：" + other);
    return s;
  }

  // Data facts every summary carries; each one points at the open edition's QUICKSTART section that covers it.
  function fixedNotes(answers) {
    var notes = ["卡片（CardSO）、牌源（TileSO）、牌堆（DeckSO）和流程的狀態（ScriptableState）本身是資料資產，不在積木目錄裡；建立方式見套件裡的 Documentation/QUICKSTART.md 第 5 節。"];
    if (has(answers, "runsOut", "never")) {
      notes.push("牌源抽空時，預設會從它自己的卡片清單重新補滿（牌源抽完時怎麼辦，見 QUICKSTART 第 5 節的牌源一項）。");
    }
    return notes;
  }

  function flowSteps(answers, data) {
    var parts = partIndex(data);
    var enemies = has(answers, "opponents", "enemies");
    var chips = has(answers, "places", "chips");
    var bet = has(answers, "actions", "bet");
    var lasting = has(answers, "effects", "lasting") || has(answers, "effects", "shield") ||
      has(answers, "effects", "loseTurn") || has(answers, "effects", "damageTaken");
    var n = numberOf(answers, "perPlayer");
    var steps = [];

    var setup = "建好牌桌、牌堆和每位玩家";
    if (chips) setup += "，分好籌碼";
    if (lasting) setup += "，清掉上一局留下的狀態";
    steps.push({ name: "開局準備", text: setup });
    if (enemies) steps.push({ name: "敵人上場", text: "敵人以滿血上場" });
    if (n > 0 || has(answers, "places", "hand")) {
      steps.push({ name: "發牌", text: n > 0 ? "每位玩家拿 " + n + " 張" : "把牌發到玩家手上" });
    }
    if (bet) steps.push({ name: "下注", text: "玩家下注，籌碼移到底池" });
    if (has(answers, "staged", "yes")) steps.push({ name: "翻開共用的牌", text: "再翻開一部分桌上共用的牌" });
    if (enemies) steps.push({ name: "敵人預告", text: "每個敵人決定下一步，先讓玩家看到" });
    var acts = labelsOf(answers, parts, "actions").filter(function (l) { return l; });
    steps.push({ name: "玩家回合", text: acts.length ? acts.join("、") : "玩家做決定" });
    if (has(answers, "opponents", "dealer")) steps.push({ name: "莊家行動", text: "莊家照固定規則補牌" });
    var judge = labelsOf(answers, parts, "judge");
    if (judge.length) steps.push({ name: "判定", text: judge.join("、") });
    if (enemies) steps.push({ name: "敵人回合", text: "敵人照預告行動" });

    var settle = [];
    if (chips) settle.push("底池付給贏家");
    if (has(answers, "judge", "patternScore") || has(answers, "effects", "score")) settle.push("算出分數");
    if (enemies) settle.push("分數變成傷害");
    if (lasting) settle.push("狀態經過一回合");
    steps.push({ name: "結算", text: settle.length ? settle.join("、") : "整理這一輪的結果" });
    var win = labelsOf(answers, parts, "win");
    steps.push({ name: "檢查勝負", text: win.length ? win.join("、") : "看有沒有人贏" });

    var roundBased = bet || has(answers, "judge", "total") || has(answers, "judge", "poker") || has(answers, "judge", "high");
    var back = enemies ? "敵人預告" : (roundBased && steps.some(function (x) { return x.name === "發牌"; }) ? "發牌" : "玩家回合");
    var many = asList(answers.players)[0] === "few" || asList(answers.players)[0] === "many";
    var loop = "還沒分出勝負：" + (many && has(answers, "turnStyle", "turns") && !roundBased ? "換下一位玩家，" : "") + "回到「" + back + "」。";
    return { steps: steps, loop: loop };
  }

  function buildSummary(answers, data) {
    var capById = {};
    data.capabilities.forEach(function (c) { capById[c.id] = c; });
    var ids = capsFor(answers, data);
    var open = [], paid = [], custom = [];
    ids.forEach(function (id) {
      var c = capById[id];
      var blocks = c.blocks.map(function (t) {
        var b = data.blocks[t];
        return { type: t, summary: b.summaryZh, href: "blocks.html#block-" + t };
      });
      var item = { id: c.id, label: c.label, line: c.line, blocks: blocks, hint: c.hint || "" };
      if (c.bucket === "open") open.push(item);
      else if (c.bucket === "paid") paid.push(item);
      else custom.push(item);
    });
    var flow = flowSteps(answers, data);
    return {
      name: trimText(answers.name),
      oneLine: trimText(answers.oneLine),
      rules: ruleSentences(answers, data),
      notes: fixedNotes(answers),
      flow: flow.steps,
      loop: flow.loop,
      open: open,
      paid: paid,
      paidCount: paid.length,
      custom: custom
    };
  }

  var NO_BLOCK = "開源版的積木目錄裡沒有這一項的積木。";

  function toMarkdown(sum) {
    var L = [];
    L.push("# 設計摘要" + (sum.name ? "：" + sum.name : ""));
    if (sum.oneLine) { L.push(""); L.push("> " + sum.oneLine); }
    L.push(""); L.push("## 規則摘要"); L.push("");
    if (sum.rules.length) sum.rules.forEach(function (r) { L.push("- " + r); });
    else L.push("- （還沒有回答）");
    sum.notes.forEach(function (r) { L.push("- " + r); });
    L.push(""); L.push("## 流程"); L.push("");
    sum.flow.forEach(function (s, i) { L.push((i + 1) + ". " + s.name + "：" + s.text); });
    L.push(""); L.push(sum.loop);
    L.push(""); L.push("## 開源積木做得到"); L.push("");
    if (!sum.open.length) L.push("（沒有）");
    sum.open.forEach(function (c) {
      L.push("### " + c.label); L.push(""); L.push(c.line); L.push("");
      c.blocks.forEach(function (b) { L.push("- `" + b.type + "`：" + b.summary); });
      L.push("");
    });
    L.push("## 需要付費版"); L.push("");
    L.push("你的遊戲有 " + sum.paidCount + " 項需要付費版。");
    sum.paid.forEach(function (c) {
      L.push(""); L.push("### " + c.label); L.push("");
      c.blocks.forEach(function (b) { L.push("- `" + b.type + "`：" + b.summary); });
    });
    L.push(""); L.push("## 開源版積木目錄裡沒有，要自己寫"); L.push("");
    if (!sum.custom.length) L.push("（沒有）");
    sum.custom.forEach(function (c) {
      L.push("- " + c.label + "：" + c.line + NO_BLOCK + (c.hint ? c.hint : ""));
    });
    L.push("");
    return L.join("\n");
  }

  function agentText(sum) {
    var t = [];
    t.push("請用 DEAL 開源版（Unity 套件 mustaverse.studio.deal）把下面這份設計摘要組成一個可以玩的遊戲。");
    t.push("");
    t.push("做法：");
    t.push("1. 先讀套件裡的 Documentation/QUICKSTART.md，了解遊戲資料（GlobalInfoSO）、卡片（CardSO）、牌源（TileSO）、牌堆（DeckSO）和流程（ScriptableStateMachine）怎麼組起來。");
    t.push("2. 積木的說明和欄位看 Documentation/Catalog/blocks.json（每一塊都有說明和欄位）或 Documentation/BLOCKS.zh-TW.md。只用沒有標 \"edition\": \"pro\" 的積木。");
    t.push("3. 參考最接近的範例：套件範例（Package Manager ▸ DEAL ▸ Samples 匯入後在 Assets/Samples/DEAL/<版本>/DEAL Samples/）裡的 Blackjack、CrazyEights、TexasHoldem 資料夾，每個資料夾的 README.md 寫了它用到哪些積木。");
    t.push("4. 摘要裡「需要付費版」的項目，開源版沒有這些積木，先跳過並告訴我。「開源版積木目錄裡沒有」的項目，照 Documentation/QUICKSTART.md 的「Writing your own blocks」一節（第 7 節）和 README.md 的「Extending without forking」一節，寫 ScriptableAction、ScriptableCondition、ModifierCondition、ModifierEffect 或 StatusSO 的子類別，並在類別上加 [DealBlock] 說明。");
    t.push("5. 做完後用 Tools ▸ DEAL ▸ Game Info 開啟設計板（Design Board），看「檢查」分頁有沒有問題，再告訴我你做了什麼、哪些還沒做。");
    t.push("");
    t.push("---");
    t.push("");
    t.push(toMarkdown(sum));
    return t.join("\n");
  }

  var api = { capsFor: capsFor, buildSummary: buildSummary, toMarkdown: toMarkdown, agentText: agentText, NO_BLOCK: NO_BLOCK };
  root.DealPrd = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
