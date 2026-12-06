/* ============================================================
   RatesLook — shared front-end logic (no framework dependency)
   Loads public reference rates on page load, falls back to the
   embedded baseline if the source is unavailable, and refreshes
   every converter and table from the same current rate set.
   ============================================================ */

(function () {
  "use strict";

  var R = window.RATESLOOK;

  /* ---------- Footer year ---------- */
  var yearEl = document.getElementById("year");
  if (yearEl) yearEl.textContent = new Date().getFullYear();

  /* ---------- Active nav highlight ---------- */
  var path = location.pathname.replace(/\/$/, "") || "/";
  document.querySelectorAll(".main-nav a").forEach(function (a) {
    var href = a.getAttribute("href");
    if (!href || href.indexOf("#") === 0) return;
    var h = href.replace(/\/$/, "");
    if (h === path || (h !== "/" && path.indexOf(h) === 0)) {
      a.classList.add("active");
    }
  });

  /* ---------- Refresh registry: re-run after rates update ---------- */
  var refreshers = [];
  function onRefresh(fn) { refreshers.push(fn); }
  function refreshAll() {
    refreshers.forEach(function (fn) { try { fn(); } catch (e) { /* keep other widgets working */ } });
  }

  function optionHtml(code) {
    var c = R.currencies[code];
    return '<option value="' + code + '">' + code + " — " + c[0] + "</option>";
  }

  function fillSelect(sel, code) {
    R.list().forEach(function (c) {
      sel.insertAdjacentHTML("beforeend", optionHtml(c.code));
    });
    if (code) sel.value = code;
  }

  function num(el) {
    var v = parseFloat(el.value);
    return isNaN(v) ? null : v;
  }

  function stat(label, value) {
    return '<div class="stat"><span class="stat-label">' + label + '</span><span class="stat-value">' + value + '</span></div>';
  }

  /* ---------- Converter widgets ---------- */
  function renderWidget(root) {
    var amount = parseFloat(root.querySelector(".cl-amount").value);
    var from = root.querySelector(".cl-from").value;
    var to = root.querySelector(".cl-to").value;
    var out = R.convert(amount, from, to);
    var rate = R.pairRate(from, to);
    var resultEl = root.querySelector(".cl-result");
    if (out == null) {
      resultEl.innerHTML = '<span class="amount">Enter a valid amount</span>';
      return;
    }
    resultEl.innerHTML =
      '<span class="amount">' + R.formatMoney(amount, from) + " = " +
      R.formatMoney(out, to) + "</span>" +
      '<span class="rate">1 ' + from + " = " +
      Number(rate).toLocaleString("en-US", { maximumFractionDigits: 6 }) +
      " " + to + " · Reference rate, not a trading rate.</span>";
  }

  document.querySelectorAll("[data-converter]").forEach(function (root) {
    var from = root.getAttribute("data-from") || "USD";
    var to = root.getAttribute("data-to") || "EUR";
    var fromSel = root.querySelector(".cl-from");
    var toSel = root.querySelector(".cl-to");
    R.list().forEach(function (c) {
      fromSel.insertAdjacentHTML("beforeend", optionHtml(c.code));
      toSel.insertAdjacentHTML("beforeend", optionHtml(c.code));
    });
    fromSel.value = from;
    toSel.value = to;

    root.querySelector(".cl-amount").addEventListener("input", function () { renderWidget(root); });
    fromSel.addEventListener("change", function () { renderWidget(root); });
    toSel.addEventListener("change", function () { renderWidget(root); });
    root.querySelector(".cl-swap").addEventListener("click", function () {
      var f = fromSel.value;
      fromSel.value = toSel.value;
      toSel.value = f;
      renderWidget(root);
    });

    renderWidget(root);
    onRefresh(function () { renderWidget(root); });
  });

  /* ---------- Popular pair tables ---------- */
  document.querySelectorAll("[data-pairs-table]").forEach(function (table) {
    var pairs = (table.getAttribute("data-pairs") || "USD-EUR,USD-GBP,USD-CNY,USD-JPY,USD-INR,USD-AUD,USD-CAD,USD-HKD").split(",");
    var tbody = table.querySelector("tbody");
    if (!tbody) return;

    function build() {
      tbody.innerHTML = "";
      pairs.forEach(function (pair) {
        var parts = pair.split("-");
        var f = parts[0], t = parts[1];
        var rate = R.pairRate(f, t);
        if (rate == null) return;
        var inverse = R.pairRate(t, f);
        var tr = document.createElement("tr");
        tr.innerHTML =
          "<td><strong>" + f + "/" + t + "</strong></td>" +
          '<td class="num">' + Number(rate).toLocaleString("en-US", { maximumFractionDigits: 6 }) + "</td>" +
          '<td class="num">' + Number(inverse).toLocaleString("en-US", { maximumFractionDigits: 6 }) + "</td>" +
          '<td class="num"><a href="/' + f.toLowerCase() + "-" + t.toLowerCase() + '.html">Convert</a></td>';
        tbody.appendChild(tr);
      });
    }
    build();
    onRefresh(build);
  });

  /* ---------- USD reference table ---------- */
  document.querySelectorAll("[data-usd-table]").forEach(function (table) {
    var tbody = table.querySelector("tbody");
    if (!tbody) return;

    function build() {
      tbody.innerHTML = "";
      R.list().forEach(function (c) {
        if (c.code === "USD") return;
        var tr = document.createElement("tr");
        tr.innerHTML =
          "<td><strong>" + c.code + "</strong> · " + c.name + "</td>" +
          '<td class="num">' + Number(c.perUsd).toLocaleString("en-US", { maximumFractionDigits: 4 }) + "</td>" +
          '<td class="num">' + Number(1 / c.perUsd).toLocaleString("en-US", { maximumFractionDigits: 4 }) + "</td>";
        tbody.appendChild(tr);
      });
    }
    build();
    onRefresh(build);
  });

  /* ---------- Tool 1: Transfer cost calculator ---------- */
  document.querySelectorAll("[data-transfer-calc]").forEach(function (root) {
    var amount = root.querySelector(".tc-amount");
    var fromSel = root.querySelector(".tc-from");
    var toSel = root.querySelector(".tc-to");
    var feeType = root.querySelector(".tc-fee-type");
    var fee = root.querySelector(".tc-fee");
    var offered = root.querySelector(".tc-offered");
    var out = root.querySelector(".tc-out");

    fillSelect(fromSel, root.getAttribute("data-from") || "USD");
    fillSelect(toSel, root.getAttribute("data-to") || "EUR");

    function render() {
      var amt = num(amount);
      var from = fromSel.value, to = toSel.value;
      var ref = R.pairRate(from, to);
      if (amt == null || amt <= 0 || ref == null) {
        out.innerHTML = '<div class="tool-empty">Enter a valid amount to see the estimate.</div>';
        return;
      }
      var off = num(offered);
      if (off == null || off <= 0) off = ref;

      var feeFrom = 0;
      if (feeType.value === "percent") {
        var pct = num(fee) || 0;
        feeFrom = amt * pct / 100;
      } else {
        feeFrom = num(fee) || 0;
      }
      var net = Math.max(0, amt - feeFrom);
      var received = net * off;
      var refReceived = amt * ref;
      var marginTo = refReceived - received;
      var costFrom = amt - received / off;
      var costPct = amt > 0 ? (costFrom / amt) * 100 : 0;

      var rateUsed = "1 " + from + " = " + Number(off).toLocaleString("en-US", { maximumFractionDigits: 6 }) + " " + to;
      out.innerHTML =
        '<div class="result-grid">' +
        stat("Recipient receives", R.formatMoney(received, to)) +
        stat("Reference amount (no fee / margin)", R.formatMoney(refReceived, to)) +
        stat("Upfront fee (in " + from + ")", R.formatMoney(feeFrom, from)) +
        stat("Estimated margin cost (in " + to + ")", R.formatMoney(marginTo, to)) +
        stat("Total cost", R.formatMoney(costFrom, from) + " (" + costPct.toFixed(2) + "%)") +
        stat("Rate used", rateUsed) +
        "</div>" +
        '<p class="tool-note">Estimate only. The reference rate is illustrative; enter the provider quoted rate in the offered rate field to compare real cost.</p>';
    }

    [amount, fee, offered].forEach(function (el) { el.addEventListener("input", render); });
    [fromSel, toSel, feeType].forEach(function (el) { el.addEventListener("change", render); });
    fromSel.addEventListener("change", function () { offered.value = R.pairRate(fromSel.value, toSel.value); render(); });
    toSel.addEventListener("change", function () { offered.value = R.pairRate(fromSel.value, toSel.value); render(); });

    offered.value = R.pairRate(fromSel.value, toSel.value);
    render();
    onRefresh(function () { offered.value = R.pairRate(fromSel.value, toSel.value); render(); });
  });

  /* ---------- Tool 2: Exchange margin analyzer ---------- */
  document.querySelectorAll("[data-margin-calc]").forEach(function (root) {
    var amount = root.querySelector(".mc-amount");
    var fromSel = root.querySelector(".mc-from");
    var toSel = root.querySelector(".mc-to");
    var offered = root.querySelector(".mc-offered");
    var out = root.querySelector(".mc-out");

    fillSelect(fromSel, root.getAttribute("data-from") || "USD");
    fillSelect(toSel, root.getAttribute("data-to") || "EUR");

    function render() {
      var amt = num(amount);
      var from = fromSel.value, to = toSel.value;
      var ref = R.pairRate(from, to);
      if (amt == null || amt <= 0 || ref == null) {
        out.innerHTML = '<div class="tool-empty">Enter a valid amount to analyze the margin.</div>';
        return;
      }
      var off = num(offered);
      if (off == null || off <= 0) off = ref;

      var marginPct = ((off - ref) / ref) * 100;
      var refReceived = amt * ref;
      var offReceived = amt * off;
      var shortfall = refReceived - offReceived;
      var per1000 = amt > 0 ? (shortfall / amt) * 1000 : 0;

      var refRateTxt = "1 " + from + " = " + Number(ref).toLocaleString("en-US", { maximumFractionDigits: 6 }) + " " + to;
      var offRateTxt = "1 " + from + " = " + Number(off).toLocaleString("en-US", { maximumFractionDigits: 6 }) + " " + to;
      out.innerHTML =
        '<div class="result-grid">' +
        stat("Reference rate", refRateTxt) +
        stat("Offered rate", offRateTxt) +
        stat("Rate margin", marginPct.toFixed(3) + "%") +
        stat("You receive", R.formatMoney(offReceived, to)) +
        stat("Shortfall vs reference", R.formatMoney(shortfall, to)) +
        stat("Shortfall per 1,000 " + from, R.formatMoney(per1000, to)) +
        "</div>" +
        '<p class="tool-note">A negative margin means the offered rate is weaker than the reference value. Compare at least two providers on the final amount received.</p>';
    }

    [amount, offered].forEach(function (el) { el.addEventListener("input", render); });
    [fromSel, toSel].forEach(function (el) { el.addEventListener("change", render); });
    fromSel.addEventListener("change", function () { offered.value = R.pairRate(fromSel.value, toSel.value); render(); });
    toSel.addEventListener("change", function () { offered.value = R.pairRate(fromSel.value, toSel.value); render(); });

    offered.value = R.pairRate(fromSel.value, toSel.value);
    render();
    onRefresh(function () { offered.value = R.pairRate(fromSel.value, toSel.value); render(); });
  });

  /* ---------- Tool 3: Travel budget converter ---------- */
  document.querySelectorAll("[data-budget-calc]").forEach(function (root) {
    var amount = root.querySelector(".bc-amount");
    var fromSel = root.querySelector(".bc-from");
    var toSel = root.querySelector(".bc-to");
    var cats = Array.prototype.slice.call(root.querySelectorAll(".bc-cat"));
    var out = root.querySelector(".bc-out");

    fillSelect(fromSel, root.getAttribute("data-from") || "USD");
    fillSelect(toSel, root.getAttribute("data-to") || "EUR");

    function render() {
      var amt = num(amount);
      var from = fromSel.value, to = toSel.value;
      var rate = R.pairRate(from, to);
      if (amt == null || amt <= 0 || rate == null) {
        out.innerHTML = '<div class="tool-empty">Enter a valid total budget to split it across categories.</div>';
        return;
      }
      var totalPct = 0;
      var rows = cats.map(function (cat) {
        var label = cat.getAttribute("data-label") || "Category";
        var pct = num(cat) || 0;
        totalPct += pct;
        var value = amt * pct / 100 * rate;
        return "<li><span>" + label + " · " + pct + "%</span><span class=\"num\">" + R.formatMoney(value, to) + "</span></li>";
      }).join("");

      var total = amt * rate;
      var warn = Math.abs(totalPct - 100) > 0.001
        ? '<p class="tool-warn">Category percentages add up to ' + totalPct.toFixed(1) + "%. Adjust them so they total 100%.</p>"
        : "";
      var rateUsed = "1 " + from + " = " + Number(rate).toLocaleString("en-US", { maximumFractionDigits: 6 }) + " " + to;

      out.innerHTML =
        '<div class="result-grid">' +
        stat("Total budget in " + to, R.formatMoney(total, to)) +
        stat("Rate used", rateUsed) +
        "</div>" +
        '<ul class="budget-list">' + rows + "</ul>" + warn +
        '<p class="tool-note">Reference conversion for planning only. Actual spending and exchange rates will differ.</p>';
    }

    [amount].concat(cats).forEach(function (el) { el.addEventListener("input", render); });
    [fromSel, toSel].forEach(function (el) { el.addEventListener("change", render); });
    render();
    onRefresh(render);
  });

  /* ---------- Tool 4: Tip & bill splitter ---------- */
  document.querySelectorAll("[data-tip-calc]").forEach(function (root) {
    var amount = root.querySelector(".tp-amount");
    var tip = root.querySelector(".tp-tip");
    var people = root.querySelector(".tp-people");
    var cur = root.querySelector(".tp-cur");
    var out = root.querySelector(".tp-out");
    fillSelect(cur, root.getAttribute("data-cur") || "USD");

    function render() {
      var amt = num(amount), pct = num(tip), ppl = num(people);
      if (amt == null || amt <= 0 || ppl == null || ppl <= 0) {
        out.innerHTML = '<div class="tool-empty">Enter a valid bill amount and number of people.</div>';
        return;
      }
      pct = pct || 0;
      var tipAmt = amt * pct / 100;
      var total = amt + tipAmt;
      var each = total / ppl;
      out.innerHTML =
        '<div class="result-grid">' +
        stat("Tip (" + pct + "%)", R.formatMoney(tipAmt, cur.value)) +
        stat("Total bill", R.formatMoney(total, cur.value)) +
        stat("Per person", R.formatMoney(each, cur.value)) +
        "</div>" +
        '<p class="tool-note">Service charges and local tipping customs vary; this is a planning estimate only.</p>';
    }
    [amount, tip, people, cur].forEach(function (el) {
      el.addEventListener("input", render);
      el.addEventListener("change", render);
    });
    render();
    onRefresh(render);
  });

  /* ---------- Tool 5: Purchasing power calculator ---------- */
  document.querySelectorAll("[data-pp-calc]").forEach(function (root) {
    var amount = root.querySelector(".pp-amount");
    var inflation = root.querySelector(".pp-inflation");
    var years = root.querySelector(".pp-years");
    var out = root.querySelector(".pp-out");

    function render() {
      var amt = num(amount), r = num(inflation), y = num(years);
      if (amt == null || amt <= 0 || y == null || y < 0) {
        out.innerHTML = '<div class="tool-empty">Enter a valid amount and number of years.</div>';
        return;
      }
      r = r || 0;
      var factor = Math.pow(1 + r / 100, y);
      var future = amt * factor;
      var eroded = amt / factor;
      var lost = amt - eroded;
      var cur = root.getAttribute("data-cur") || "USD";
      out.innerHTML =
        '<div class="result-grid">' +
        stat("Future equivalent value", R.formatMoney(future, cur)) +
        stat("Eroded future value", R.formatMoney(eroded, cur)) +
        stat("Purchasing power lost", R.formatMoney(lost, cur)) +
        stat("Annual inflation assumed", r.toFixed(2) + "%") +
        stat("Period", y + (y === 1 ? " year" : " years")) +
        "</div>" +
        '<p class="tool-note">Illustrative compounding estimate using a constant inflation rate. Actual inflation varies year to year.</p>';
    }
    [amount, inflation, years].forEach(function (el) { el.addEventListener("input", render); });
    render();
    onRefresh(render);
  });

  /* ---------- Tool 6: Cost-of-living salary converter ---------- */
  document.querySelectorAll("[data-salary-calc]").forEach(function (root) {
    var amount = root.querySelector(".sl-amount");
    var fromSel = root.querySelector(".sl-from");
    var toSel = root.querySelector(".sl-to");
    var index = root.querySelector(".sl-index");
    var out = root.querySelector(".sl-out");
    fillSelect(fromSel, root.getAttribute("data-from") || "USD");
    fillSelect(toSel, root.getAttribute("data-to") || "EUR");

    function render() {
      var amt = num(amount);
      var from = fromSel.value, to = toSel.value;
      var rate = R.pairRate(from, to);
      var ratio = num(index);
      if (ratio == null || ratio <= 0) ratio = 1;
      if (amt == null || amt <= 0 || rate == null) {
        out.innerHTML = '<div class="tool-empty">Enter a valid income amount to convert.</div>';
        return;
      }
      var converted = amt * rate;
      var adjusted = converted * ratio;
      out.innerHTML =
        '<div class="result-grid">' +
        stat("Converted income", R.formatMoney(converted, to)) +
        stat("Cost-of-living adjusted", R.formatMoney(adjusted, to)) +
        stat("Exchange rate", "1 " + from + " = " + Number(rate).toLocaleString("en-US", { maximumFractionDigits: 6 }) + " " + to) +
        stat("Cost-of-living ratio", ratio.toFixed(2)) +
        "</div>" +
        '<p class="tool-note">The ratio is an editable relative cost index (1.0 = same cost of living). It is an estimate, not a living-wage benchmark.</p>';
    }
    [amount, index].forEach(function (el) { el.addEventListener("input", render); });
    [fromSel, toSel].forEach(function (el) { el.addEventListener("change", render); });
    render();
    onRefresh(render);
  });

  /* ---------- Tool 7: Daily travel budget splitter ---------- */
  document.querySelectorAll("[data-daily-budget]").forEach(function (root) {
    var amount = root.querySelector(".db-amount");
    var days = root.querySelector(".db-days");
    var people = root.querySelector(".db-people");
    var fromSel = root.querySelector(".db-from");
    var toSel = root.querySelector(".db-to");
    var out = root.querySelector(".db-out");
    fillSelect(fromSel, root.getAttribute("data-from") || "USD");
    fillSelect(toSel, root.getAttribute("data-to") || "EUR");

    function render() {
      var amt = num(amount), d = num(days), p = num(people);
      var from = fromSel.value, to = toSel.value;
      var rate = R.pairRate(from, to);
      if (amt == null || amt <= 0 || d == null || d <= 0 || p == null || p <= 0 || rate == null) {
        out.innerHTML = '<div class="tool-empty">Enter a valid budget, days and travellers.</div>';
        return;
      }
      var total = amt * rate;
      var perDay = total / d;
      var perPerson = total / p;
      var perDayPerson = total / (d * p);
      out.innerHTML =
        '<div class="result-grid">' +
        stat("Total budget in " + to, R.formatMoney(total, to)) +
        stat("Per day", R.formatMoney(perDay, to)) +
        stat("Per person", R.formatMoney(perPerson, to)) +
        stat("Per day per person", R.formatMoney(perDayPerson, to)) +
        stat("Exchange rate", "1 " + from + " = " + Number(rate).toLocaleString("en-US", { maximumFractionDigits: 6 }) + " " + to) +
        "</div>" +
        '<p class="tool-note">Planning estimate only; local prices, season and tipping habits will change actual daily spend.</p>';
    }
    [amount, days, people].forEach(function (el) { el.addEventListener("input", render); });
    [fromSel, toSel].forEach(function (el) { el.addEventListener("change", render); });
    render();
    onRefresh(render);
  });

  /* ---------- Tool 8: Recurring transfer cost planner ---------- */
  document.querySelectorAll("[data-recurring-calc]").forEach(function (root) {
    var amount = root.querySelector(".rc-amount");
    var fee = root.querySelector(".rc-fee");
    var margin = root.querySelector(".rc-margin");
    var times = root.querySelector(".rc-times");
    var fromSel = root.querySelector(".rc-from");
    var toSel = root.querySelector(".rc-to");
    var out = root.querySelector(".rc-out");
    fillSelect(fromSel, root.getAttribute("data-from") || "USD");
    fillSelect(toSel, root.getAttribute("data-to") || "INR");

    function render() {
      var amt = num(amount), f = num(fee), m = num(margin), n = num(times);
      var from = fromSel.value, to = toSel.value;
      var ref = R.pairRate(from, to);
      if (amt == null || amt <= 0 || n == null || n <= 0 || ref == null) {
        out.innerHTML = '<div class="tool-empty">Enter a valid per-transfer amount and frequency.</div>';
        return;
      }
      f = f || 0; m = m || 0;
      var annualSent = amt * n;
      var annualFeeFrom = f * n;
      var refAnnualReceived = annualSent * ref;
      var afterMargin = refAnnualReceived * (1 - m / 100);
      var marginCostTo = refAnnualReceived - afterMargin;
      var totalCostFrom = annualFeeFrom + (marginCostTo / ref);
      out.innerHTML =
        '<div class="result-grid">' +
        stat("Annual amount sent", R.formatMoney(annualSent, from)) +
        stat("Annual fixed fees", R.formatMoney(annualFeeFrom, from)) +
        stat("Annual margin cost", R.formatMoney(marginCostTo, to)) +
        stat("Estimated annual cost", R.formatMoney(totalCostFrom, from)) +
        stat("Estimated annual received", R.formatMoney(afterMargin, to)) +
        stat("Margin assumed", m.toFixed(2) + "%") +
        "</div>" +
        '<p class="tool-note">Estimate based on the margin and frequency you enter; real costs depend on the provider\'s quoted rate each transfer day.</p>';
    }
    [amount, fee, margin, times].forEach(function (el) { el.addEventListener("input", render); });
    [fromSel, toSel].forEach(function (el) { el.addEventListener("change", render); });
    render();
    onRefresh(render);
  });

  /* ---------- Tool 9: Savings interest calculator ---------- */
  document.querySelectorAll("[data-savings-calc]").forEach(function (root) {
    var principal = root.querySelector(".sv-principal");
    var rate = root.querySelector(".sv-rate");
    var years = root.querySelector(".sv-years");
    var cur = root.querySelector(".sv-cur");
    var out = root.querySelector(".sv-out");
    fillSelect(cur, root.getAttribute("data-cur") || "USD");

    function render() {
      var p = num(principal), r = num(rate), y = num(years);
      if (p == null || p <= 0 || y == null || y < 0) {
        out.innerHTML = '<div class="tool-empty">Enter a valid principal and number of years.</div>';
        return;
      }
      r = r || 0;
      var future = p * Math.pow(1 + r / 100, y);
      var interest = future - p;
      var gainPct = p > 0 ? (interest / p) * 100 : 0;
      out.innerHTML =
        '<div class="result-grid">' +
        stat("Future value", R.formatMoney(future, cur.value)) +
        stat("Interest earned", R.formatMoney(interest, cur.value)) +
        stat("Total growth", gainPct.toFixed(2) + "%") +
        stat("Annual rate assumed", r.toFixed(2) + "%") +
        stat("Period", y + (y === 1 ? " year" : " years")) +
        "</div>" +
        '<p class="tool-note">Annual-compounding illustration, gross of tax and fees. Deposit rates vary by product and may change over time.</p>';
    }
    [principal, rate, years, cur].forEach(function (el) {
      el.addEventListener("input", render);
      el.addEventListener("change", render);
    });
    render();
    onRefresh(render);
  });

  /* ---------- Tool 10: Two-provider comparison ---------- */
  document.querySelectorAll("[data-provider-compare]").forEach(function (root) {
    var amount = root.querySelector(".pc-amount");
    var fromSel = root.querySelector(".pc-from");
    var toSel = root.querySelector(".pc-to");
    var aType = root.querySelector(".pc-a-fee-type");
    var aFee = root.querySelector(".pc-a-fee");
    var aOff = root.querySelector(".pc-a-offered");
    var bType = root.querySelector(".pc-b-fee-type");
    var bFee = root.querySelector(".pc-b-fee");
    var bOff = root.querySelector(".pc-b-offered");
    var out = root.querySelector(".pc-out");
    fillSelect(fromSel, root.getAttribute("data-from") || "USD");
    fillSelect(toSel, root.getAttribute("data-to") || "EUR");

    function deal(amt, type, feeEl, offEl, ref) {
      var off = num(offEl);
      if (off == null || off <= 0) off = ref;
      var fee = 0;
      if (type.value === "percent") fee = amt * (num(feeEl) || 0) / 100;
      else fee = num(feeEl) || 0;
      var net = Math.max(0, amt - fee);
      return { fee: fee, received: net * off, off: off };
    }

    function render() {
      var amt = num(amount);
      var from = fromSel.value, to = toSel.value;
      var ref = R.pairRate(from, to);
      if (amt == null || amt <= 0 || ref == null) {
        out.innerHTML = '<div class="tool-empty">Enter a valid amount to compare two providers.</div>';
        return;
      }
      var a = deal(amt, aType, aFee, aOff, ref);
      var b = deal(amt, bType, bFee, bOff, ref);
      var winner = a.received > b.received ? "Provider A" : (b.received > a.received ? "Provider B" : "Tie");
      var gap = Math.abs(a.received - b.received);
      out.innerHTML =
        '<div class="result-grid">' +
        stat("Provider A receives", R.formatMoney(a.received, to)) +
        stat("Provider B receives", R.formatMoney(b.received, to)) +
        stat("A fee (in " + from + ")", R.formatMoney(a.fee, from)) +
        stat("B fee (in " + from + ")", R.formatMoney(b.fee, from)) +
        stat("Higher received", winner) +
        stat("Difference", R.formatMoney(gap, to)) +
        "</div>" +
        '<p class="tool-note">Compare on the final amount the recipient receives, not the headline fee. Re-enter each provider\'s quoted rate and fee for an accurate comparison.</p>';
    }

    [amount, aFee, aOff, bFee, bOff].forEach(function (el) { el.addEventListener("input", render); });
    [fromSel, toSel, aType, bType].forEach(function (el) { el.addEventListener("change", render); });
    fromSel.addEventListener("change", function () { aOff.value = R.pairRate(fromSel.value, toSel.value); bOff.value = R.pairRate(fromSel.value, toSel.value); render(); });
    toSel.addEventListener("change", function () { aOff.value = R.pairRate(fromSel.value, toSel.value); bOff.value = R.pairRate(fromSel.value, toSel.value); render(); });
    aOff.value = R.pairRate(fromSel.value, toSel.value);
    bOff.value = R.pairRate(fromSel.value, toSel.value);
    render();
    onRefresh(function () {
      aOff.value = R.pairRate(fromSel.value, toSel.value);
      bOff.value = R.pairRate(fromSel.value, toSel.value);
      render();
    });
  });

  /* ---------- Tool 11: Cash vs card abroad estimator ---------- */
  document.querySelectorAll("[data-cash-card]").forEach(function (root) {
    var amount = root.querySelector(".cc-amount");
    var fromSel = root.querySelector(".cc-from");
    var toSel = root.querySelector(".cc-to");
    var cardFee = root.querySelector(".cc-card-fee");
    var atmFee = root.querySelector(".cc-atm-fee");
    var cashMargin = root.querySelector(".cc-cash-margin");
    var out = root.querySelector(".cc-out");
    fillSelect(fromSel, root.getAttribute("data-from") || "USD");
    fillSelect(toSel, root.getAttribute("data-to") || "EUR");

    function render() {
      var amt = num(amount);
      var from = fromSel.value, to = toSel.value;
      var rate = R.pairRate(from, to);
      if (amt == null || amt <= 0 || rate == null) {
        out.innerHTML = '<div class="tool-empty">Enter a valid spend amount to compare cash and card.</div>';
        return;
      }
      var cardPct = num(cardFee) || 0;
      var atm = num(atmFee) || 0;
      var cashPct = num(cashMargin) || 0;
      var base = amt * rate;
      var cardCost = base * (1 + cardPct / 100);
      var cashCost = base * (1 + cashPct / 100) + atm * rate;
      var cheaper = cardCost < cashCost ? "Card" : (cashCost < cardCost ? "Cash" : "Tie");
      var gap = Math.abs(cardCost - cashCost);
      out.innerHTML =
        '<div class="result-grid">' +
        stat("Converted spend", R.formatMoney(base, to)) +
        stat("Estimated card cost", R.formatMoney(cardCost, to)) +
        stat("Estimated cash cost", R.formatMoney(cashCost, to)) +
        stat("Cheaper method", cheaper) +
        stat("Cost difference", R.formatMoney(gap, to)) +
        stat("Exchange rate", "1 " + from + " = " + Number(rate).toLocaleString("en-US", { maximumFractionDigits: 6 }) + " " + to) +
        "</div>" +
        '<p class="tool-note">Rough planning estimate. Card FX fees, ATM charges, cash-exchange margins and local rules vary by provider and destination.</p>';
    }
    [amount, cardFee, atmFee, cashMargin].forEach(function (el) { el.addEventListener("input", render); });
    [fromSel, toSel].forEach(function (el) { el.addEventListener("change", render); });
    render();
    onRefresh(render);
  });

  /* ---------- Tool 12: ATM withdrawal planner ---------- */
  document.querySelectorAll("[data-atm-plan]").forEach(function (root) {
    var total = root.querySelector(".ap-amount");
    var per = root.querySelector(".ap-per");
    var fee = root.querySelector(".ap-fee");
    var cur = root.querySelector(".ap-cur");
    var out = root.querySelector(".ap-out");
    fillSelect(cur, root.getAttribute("data-cur") || "USD");

    function render() {
      var t = num(total), p = num(per), f = num(fee);
      if (t == null || t <= 0 || p == null || p <= 0) {
        out.innerHTML = '<div class="tool-empty">Enter the total cash needed and a typical withdrawal size.</div>';
        return;
      }
      f = f || 0;
      var withdrawals = Math.ceil(t / p);
      var totalFees = withdrawals * f;
      var feePer100 = t > 0 ? (totalFees / t) * 100 : 0;
      out.innerHTML =
        '<div class="result-grid">' +
        stat("Withdrawals needed", withdrawals) +
        stat("Total cash withdrawn", R.formatMoney(withdrawals * p, cur.value)) +
        stat("Total ATM fees", R.formatMoney(totalFees, cur.value)) +
        stat("Fee per withdrawal", R.formatMoney(f, cur.value)) +
        stat("Fees per 100 " + cur.value, feePer100.toFixed(2)) +
        "</div>" +
        '<p class="tool-note">Larger, fewer withdrawals usually reduce per-transaction fees, but carrying large cash amounts has security trade-offs.</p>';
    }
    [total, per, fee, cur].forEach(function (el) {
      el.addEventListener("input", render);
      el.addEventListener("change", render);
    });
    render();
    onRefresh(render);
  });

  /* ---------- Tool 13: Buy/sell spread calculator ---------- */
  document.querySelectorAll("[data-spread-calc]").forEach(function (root) {
    var amount = root.querySelector(".sp-amount");
    var fromSel = root.querySelector(".sp-from");
    var toSel = root.querySelector(".sp-to");
    var rateA = root.querySelector(".sp-rate-a");
    var rateB = root.querySelector(".sp-rate-b");
    var out = root.querySelector(".sp-out");
    fillSelect(fromSel, root.getAttribute("data-from") || "USD");
    fillSelect(toSel, root.getAttribute("data-to") || "EUR");

    function render() {
      var amt = num(amount);
      var from = fromSel.value, to = toSel.value;
      var ref = R.pairRate(from, to);
      if (amt == null || amt <= 0 || ref == null) {
        out.innerHTML = '<div class="tool-empty">Enter a valid amount to compare the two quoted rates.</div>';
        return;
      }
      var a = num(rateA); if (a == null || a <= 0) a = ref;
      var b = num(rateB); if (b == null || b <= 0) b = ref;
      var spread = Math.abs(a - b);
      var mid = (a + b) / 2;
      var spreadPct = mid > 0 ? (spread / mid) * 100 : 0;
      var recvA = amt * a;
      var recvB = amt * b;
      var better = a >= b ? "Rate A" : "Rate B";
      var diff = Math.abs(recvA - recvB);
      out.innerHTML =
        '<div class="result-grid">' +
        stat("Rate A", "1 " + from + " = " + Number(a).toLocaleString("en-US", { maximumFractionDigits: 6 }) + " " + to) +
        stat("Rate B", "1 " + from + " = " + Number(b).toLocaleString("en-US", { maximumFractionDigits: 6 }) + " " + to) +
        stat("You receive at A", R.formatMoney(recvA, to)) +
        stat("You receive at B", R.formatMoney(recvB, to)) +
        stat("Spread", Number(spread).toLocaleString("en-US", { maximumFractionDigits: 6 })) +
        stat("Spread vs mid", spreadPct.toFixed(3) + "%") +
        stat("Better offer", better + " · " + R.formatMoney(diff, to) + " more") +
        "</div>" +
        '<p class="tool-note">Compare the amount received under each quoted rate against the reference value. A wider spread usually means a larger built-in margin.</p>';
    }
    [amount, rateA, rateB].forEach(function (el) { el.addEventListener("input", render); });
    [fromSel, toSel].forEach(function (el) { el.addEventListener("change", render); });
    render();
    onRefresh(render);
  });

  /* ---------- Tool 14: Multi-currency allocation splitter ---------- */
  document.querySelectorAll("[data-allocation]").forEach(function (root) {
    var amount = root.querySelector(".al-amount");
    var fromSel = root.querySelector(".al-from");
    var toSel = root.querySelector(".al-to");
    var p1 = root.querySelector(".al-p1");
    var p2 = root.querySelector(".al-p2");
    var p3 = root.querySelector(".al-p3");
    var out = root.querySelector(".al-out");
    fillSelect(fromSel, root.getAttribute("data-from") || "USD");
    fillSelect(toSel, root.getAttribute("data-to") || "EUR");

    function render() {
      var amt = num(amount);
      var from = fromSel.value, to = toSel.value;
      var rate = R.pairRate(from, to);
      if (amt == null || amt <= 0 || rate == null) {
        out.innerHTML = '<div class="tool-empty">Enter a valid total amount to split into buckets.</div>';
        return;
      }
      var shares = [num(p1) || 0, num(p2) || 0, num(p3) || 0];
      var totalPct = shares.reduce(function (s, v) { return s + v; }, 0);
      var buckets = shares.map(function (pct, i) {
        var value = amt * pct / 100 * rate;
        return "<li><span>Bucket " + (i + 1) + " · " + pct + "%</span><span class=\"num\">" + R.formatMoney(value, to) + "</span></li>";
      }).join("");
      var total = amt * rate;
      var warn = Math.abs(totalPct - 100) > 0.001
        ? '<p class="tool-warn">Percentages add up to ' + totalPct.toFixed(1) + "%. Adjust them so they total 100%.</p>"
        : "";
      out.innerHTML =
        '<div class="result-grid">' +
        stat("Total in " + to, R.formatMoney(total, to)) +
        stat("Exchange rate", "1 " + from + " = " + Number(rate).toLocaleString("en-US", { maximumFractionDigits: 6 }) + " " + to) +
        "</div>" +
        '<ul class="budget-list">' + buckets + "</ul>" + warn +
        '<p class="tool-note">Planning split only; reference conversion figures are not trading quotes.</p>';
    }
    [amount, p1, p2, p3].forEach(function (el) { el.addEventListener("input", render); });
    [fromSel, toSel].forEach(function (el) { el.addEventListener("change", render); });
    render();
    onRefresh(render);
  });

  /* ---------- Tool 15: Annual transfer savings ---------- */
  document.querySelectorAll("[data-annual-savings]").forEach(function (root) {
    var amount = root.querySelector(".as-amount");
    var times = root.querySelector(".as-times");
    var fromSel = root.querySelector(".as-from");
    var toSel = root.querySelector(".as-to");
    var curFee = root.querySelector(".as-cur-fee");
    var curMargin = root.querySelector(".as-cur-margin");
    var newFee = root.querySelector(".as-new-fee");
    var newMargin = root.querySelector(".as-new-margin");
    var out = root.querySelector(".as-out");
    fillSelect(fromSel, root.getAttribute("data-from") || "USD");
    fillSelect(toSel, root.getAttribute("data-to") || "INR");

    function annualCost(amt, n, fee, margin, ref) {
      var annualSent = amt * n;
      var net = annualSent - fee * n;
      var received = net * ref * (1 - margin / 100);
      var cost = annualSent - received / ref;
      return { annualSent: annualSent, received: received, cost: cost };
    }

    function render() {
      var amt = num(amount), n = num(times);
      var from = fromSel.value, to = toSel.value;
      var ref = R.pairRate(from, to);
      if (amt == null || amt <= 0 || n == null || n <= 0 || ref == null) {
        out.innerHTML = '<div class="tool-empty">Enter a valid transfer amount and frequency.</div>';
        return;
      }
      var cur = annualCost(amt, n, num(curFee) || 0, num(curMargin) || 0, ref);
      var bet = annualCost(amt, n, num(newFee) || 0, num(newMargin) || 0, ref);
      var savings = cur.cost - bet.cost;
      var perTransfer = n > 0 ? savings / n : 0;
      out.innerHTML =
        '<div class="result-grid">' +
        stat("Current annual cost", R.formatMoney(cur.cost, from)) +
        stat("Better annual cost", R.formatMoney(bet.cost, from)) +
        stat("Estimated annual savings", R.formatMoney(savings, from)) +
        stat("Savings per transfer", R.formatMoney(perTransfer, from)) +
        stat("Current received", R.formatMoney(cur.received, to)) +
        stat("Better received", R.formatMoney(bet.received, to)) +
        "</div>" +
        '<p class="tool-note">Estimate based on the fees and margins you enter. Real savings depend on each provider\'s quoted rate and any receiving fees.</p>';
    }
    [amount, times, curFee, curMargin, newFee, newMargin].forEach(function (el) { el.addEventListener("input", render); });
    [fromSel, toSel].forEach(function (el) { el.addEventListener("change", render); });
    render();
    onRefresh(render);
  });

  /* ---------- Tool 16: Card fee breakdown ---------- */
  document.querySelectorAll("[data-card-fee]").forEach(function (root) {
    var amount = root.querySelector(".cf-amount");
    var fromSel = root.querySelector(".cf-from");
    var toSel = root.querySelector(".cf-to");
    var fxPct = root.querySelector(".cf-fx-pct");
    var flat = root.querySelector(".cf-flat");
    var atmPct = root.querySelector(".cf-atm-pct");
    var out = root.querySelector(".cf-out");
    fillSelect(fromSel, root.getAttribute("data-from") || "USD");
    fillSelect(toSel, root.getAttribute("data-to") || "EUR");

    function render() {
      var amt = num(amount);
      var from = fromSel.value, to = toSel.value;
      var rate = R.pairRate(from, to);
      if (amt == null || amt <= 0 || rate == null) {
        out.innerHTML = '<div class="tool-empty">Enter a valid purchase amount to break down card fees.</div>';
        return;
      }
      var fx = num(fxPct) || 0, fl = num(flat) || 0, atm = num(atmPct) || 0;
      var base = amt * rate;
      var fxFee = base * fx / 100;
      var flatFee = fl * rate;
      var atmFee = base * atm / 100;
      var total = base + fxFee + flatFee + atmFee;
      var effPct = amt > 0 ? ((total - base) / amt) * 100 : 0;
      out.innerHTML =
        '<div class="result-grid">' +
        stat("Converted purchase", R.formatMoney(base, to)) +
        stat("FX fee", R.formatMoney(fxFee, to)) +
        stat("Flat foreign fee", R.formatMoney(flatFee, to)) +
        stat("ATM / withdrawal fee", R.formatMoney(atmFee, to)) +
        stat("Estimated total card cost", R.formatMoney(total, to)) +
        stat("Effective fee", effPct.toFixed(2) + "%") +
        "</div>" +
        '<p class="tool-note">Rough breakdown only; actual card charges depend on issuer, card type, currency and whether the purchase is a withdrawal or cash advance.</p>';
    }
    [amount, fxPct, flat, atmPct].forEach(function (el) { el.addEventListener("input", render); });
    [fromSel, toSel].forEach(function (el) { el.addEventListener("change", render); });
    render();
    onRefresh(render);
  });

  /* ============================================================
     Live reference-rate loader with automatic baseline fallback.
     Public source returns rates per 1 USD. Only valid known
     currencies are adopted; anything missing keeps baseline.
     ============================================================ */
  function statusEl() {
    return document.querySelector("[data-rate-status]");
  }

  function setStatus(text, kind) {
    var el = statusEl();
    if (!el) return;
    el.textContent = text;
    el.setAttribute("data-source", kind || R.getSource());
  }

  function applyLive(data) {
    var adopted = R.applyRates(data && data.rates);
    if (adopted > 0) {
      setStatus("Reference rates refreshed from a public source (" + adopted + " currencies).", "live");
    } else {
      R.reset();
      setStatus("Using embedded baseline reference rates; the live source returned no usable values.", "baseline");
    }
    refreshAll();
  }

  function loadLive() {
    setStatus("Loading reference rates…", "loading");
    if (!window.fetch) {
      R.reset();
      setStatus("Using embedded baseline reference rates; live fetch is not supported here.", "baseline");
      refreshAll();
      return;
    }
    var ctrl = (typeof AbortController !== "undefined") ? new AbortController() : null;
    var timer = ctrl ? setTimeout(function () { ctrl.abort(); }, 6000) : null;

    function fallback() {
      R.reset();
      setStatus("Using embedded baseline reference rates; the live source was unavailable or timed out.", "baseline");
      refreshAll();
    }

    fetch("https://open.er-api.com/v6/latest/USD", { cache: "no-store", signal: ctrl ? ctrl.signal : undefined })
      .then(function (res) { if (!res.ok) throw new Error("HTTP " + res.status); return res.json(); })
      .then(applyLive)
      .catch(fallback)
      .then(function () { if (timer) clearTimeout(timer); });
  }

  loadLive();
})();
