/* ============================================================
   RatesLook — currency data layer
   Embedded baseline rates are illustrative values quoted per 1 USD.
   On page load the front-end attempts to fetch public reference
   rates; if the request fails or returns an invalid value, the
   embedded baseline table is kept automatically. Figures are NOT
   live trading quotes. Verify the final rate with your bank or
   transfer provider before sending money.
   ============================================================ */

window.RATESLOOK = (function () {
  "use strict";

  // code: [name, symbol, units per 1 USD] — embedded fallback baseline.
  var BASELINE = {
    USD: ["US Dollar", "$", 1],
    EUR: ["Euro", "€", 0.92],
    GBP: ["British Pound", "£", 0.79],
    CNY: ["Chinese Yuan", "¥", 7.18],
    JPY: ["Japanese Yen", "¥", 152.3],
    INR: ["Indian Rupee", "₹", 83.4],
    AUD: ["Australian Dollar", "A$", 1.52],
    CAD: ["Canadian Dollar", "C$", 1.36],
    CHF: ["Swiss Franc", "Fr", 0.88],
    HKD: ["Hong Kong Dollar", "HK$", 7.81],
    SGD: ["Singapore Dollar", "S$", 1.34],
    NZD: ["New Zealand Dollar", "NZ$", 1.65],
    SEK: ["Swedish Krona", "kr", 10.6],
    NOK: ["Norwegian Krone", "kr", 10.8],
    DKK: ["Danish Krone", "kr", 6.85],
    PLN: ["Polish Zloty", "zł", 3.98],
    HUF: ["Hungarian Forint", "Ft", 362],
    CZK: ["Czech Koruna", "Kč", 23.1],
    KRW: ["South Korean Won", "₩", 1372],
    THB: ["Thai Baht", "฿", 35.8],
    MYR: ["Malaysian Ringgit", "RM", 4.72],
    PHP: ["Philippine Peso", "₱", 58.6],
    IDR: ["Indonesian Rupiah", "Rp", 15820],
    VND: ["Vietnamese Dong", "₫", 25400],
    PKR: ["Pakistani Rupee", "₨", 278],
    BDT: ["Bangladeshi Taka", "৳", 110],
    LKR: ["Sri Lankan Rupee", "Rs", 298],
    EGP: ["Egyptian Pound", "E£", 48.5],
    NGN: ["Nigerian Naira", "₦", 1450],
    KES: ["Kenyan Shilling", "KSh", 129],
    ZAR: ["South African Rand", "R", 18.6],
    BRL: ["Brazilian Real", "R$", 5.05],
    MXN: ["Mexican Peso", "$", 17.1],
    ARS: ["Argentine Peso", "$", 870],
    CLP: ["Chilean Peso", "$", 940],
    COP: ["Colombian Peso", "Col$", 4150],
    TRY: ["Turkish Lira", "₺", 34.2],
    AED: ["UAE Dirham", "د.إ", 3.67],
    SAR: ["Saudi Riyal", "﷼", 3.75],
    ILS: ["Israeli Shekel", "₪", 3.72],
    RUB: ["Russian Ruble", "₽", 91.5],
    RON: ["Romanian Leu", "lei", 4.58],
    BGN: ["Bulgarian Lev", "лв", 1.80],
    RSD: ["Serbian Dinar", "дин", 108],
    UAH: ["Ukrainian Hryvnia", "₴", 41.5],
    ISK: ["Icelandic Krona", "kr", 138],
    GEL: ["Georgian Lari", "₾", 2.75],
    KZT: ["Kazakhstani Tenge", "₸", 480],
    AZN: ["Azerbaijani Manat", "₼", 1.70],
    AMD: ["Armenian Dram", "֏", 388],
    MAD: ["Moroccan Dirham", "د.م.", 10.1],
    TND: ["Tunisian Dinar", "د.ت", 3.15],
    DZD: ["Algerian Dinar", "دج", 134],
    GHS: ["Ghanaian Cedi", "GH₵", 15.6],
    UGX: ["Ugandan Shilling", "USh", 3680],
    TZS: ["Tanzanian Shilling", "TSh", 2650],
    ETB: ["Ethiopian Birr", "Br", 58],
    XOF: ["West African CFA Franc", "CFA", 605],
    QAR: ["Qatari Riyal", "ر.ق", 3.64],
    KWD: ["Kuwaiti Dinar", "KD", 0.31],
    BHD: ["Bahraini Dinar", "BD", 0.38],
    OMR: ["Omani Rial", "ر.ع.", 0.385],
    JOD: ["Jordanian Dinar", "JD", 0.71],
    IQD: ["Iraqi Dinar", "ع.د", 1310],
    NPR: ["Nepalese Rupee", "₨", 133],
    KHR: ["Cambodian Riel", "៛", 4100],
    LAK: ["Lao Kip", "₭", 21500],
    MNT: ["Mongolian Tugrik", "₮", 3400],
    BND: ["Brunei Dollar", "B$", 1.34],
    FJD: ["Fiji Dollar", "FJ$", 2.25],
    PYG: ["Paraguayan Guarani", "₲", 7800],
    UYU: ["Uruguayan Peso", "$U", 43.5],
    PEN: ["Peruvian Sol", "S/", 3.78],
    DOP: ["Dominican Peso", "RD$", 60.5],
    CRC: ["Costa Rican Colon", "₡", 515],
    HNL: ["Honduran Lempira", "L", 25.8],
    GTQ: ["Guatemalan Quetzal", "Q", 7.7],
    JMD: ["Jamaican Dollar", "J$", 156],
    BOB: ["Bolivian Boliviano", "Bs", 6.9],
    XCD: ["East Caribbean Dollar", "EC$", 2.70]
  };

  // Mutable working copy; starts from the embedded baseline.
  var rates = {};
  Object.keys(BASELINE).forEach(function (code) {
    rates[code] = BASELINE[code][2];
  });

  var source = "baseline"; // "baseline" | "live"

  function perUsd(code) {
    return rates[code] != null ? rates[code] : null;
  }

  // Apply a fetched map of code -> units per 1 USD. Only known,
  // finite, positive values are adopted; everything else keeps baseline.
  function applyRates(map) {
    if (!map || typeof map !== "object") return 0;
    var adopted = 0;
    Object.keys(BASELINE).forEach(function (code) {
      var v = map[code];
      if (typeof v === "number" && isFinite(v) && v > 0) {
        rates[code] = v;
        adopted++;
      }
    });
    source = adopted > 0 ? "live" : "baseline";
    return adopted;
  }

  // Restore the embedded baseline table.
  function reset() {
    Object.keys(BASELINE).forEach(function (code) {
      rates[code] = BASELINE[code][2];
    });
    source = "baseline";
  }

  function getSource() {
    return source;
  }

  // Convert `amount` from `from` to `to` using current rates.
  function convert(amount, from, to) {
    var f = perUsd(from);
    var t = perUsd(to);
    if (f == null || t == null || !(amount > 0)) return null;
    var usd = amount / f;
    return usd * t;
  }

  // Rate: 1 unit of `from` = how many `to`.
  function pairRate(from, to) {
    var f = perUsd(from);
    var t = perUsd(to);
    if (f == null || t == null) return null;
    return t / f;
  }

  function formatMoney(value, code) {
    if (value == null || isNaN(value)) return "-";
    var c = BASELINE[code];
    var symbol = c ? c[1] : "";
    var decimals = value >= 1 ? 2 : 4;
    return symbol + Number(value).toLocaleString("en-US", {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals
    });
  }

  function list() {
    return Object.keys(BASELINE).map(function (code) {
      var c = BASELINE[code];
      return { code: code, name: c[0], symbol: c[1], perUsd: rates[code] };
    });
  }

  return {
    currencies: BASELINE,
    perUsd: perUsd,
    convert: convert,
    pairRate: pairRate,
    formatMoney: formatMoney,
    list: list,
    applyRates: applyRates,
    reset: reset,
    getSource: getSource,
    baseline: BASELINE
  };
})();
