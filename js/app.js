/* =========================================================================
   Farm Direct — アプリロジック
   ========================================================================= */
(function () {
  "use strict";

  var FARMS = (window.FARMS || []).slice();

  // ---- 国ごとのアクセント色（小さなドット用） ----
  var COUNTRY = {
    CO: { dot: "#d08a4a" },
    PA: { dot: "#6fb0c2" },
    GT: { dot: "#7fb884" },
    ET: { dot: "#e0b158" },
    CR: { dot: "#6fc2b4" },
    BR: { dot: "#b3c661" },
    KE: { dot: "#e0765a" },
    HN: { dot: "#6fa8d6" },
    JP: { dot: "#e06a72" },
    SV: { dot: "#5aa38f" },
    EC: { dot: "#e0b24a" },
    BO: { dot: "#c9924a" },
    RW: { dot: "#82b06f" },
    BI: { dot: "#cf7f9a" },
    YE: { dot: "#cf6a55" },
    IN: { dot: "#e09a48" },
    _:  { dot: "#a89a86" }
  };
  function country(code) { return COUNTRY[code] || COUNTRY._; }

  // ---- 農園の座標（地図表示用, [緯度, 経度]） ----
  var COORDS = {
    "el-paraiso": [2.63, -76.53],
    "la-palma-y-el-tucan": [4.68, -74.38],
    "hacienda-la-esmeralda": [8.79, -82.43],
    "finca-el-injerto": [15.50, -91.86],
    "finca-deborah": [8.78, -82.63],
    "gesha-village": [7.02, 35.20],
    "finca-santa-teresa": [8.86, -82.75],
    "las-lajas": [10.13, -84.18],
    "daterra": [18.94, -46.99],
    "fazenda-california": [-23.16, -49.97],
    "finca-el-puente": [14.16, -88.02],
    "worka-sakaro": [6.16, 38.20],
    "kiawamururu": [-0.42, 36.95],
    "matayoshi": [26.62, 128.13],
    "miyaide": [27.75, 128.98],
    "yamako": [26.49, 127.98],
    "cafe-granja-la-esperanza": [4.18, -75.83],
    "granja-paraiso-92": [2.65, -76.52],
    "el-vergel-estate": [5.15, -75.03],
    "elida-estate": [8.83, -82.47],
    "aida-batlle": [13.85, -89.63],
    "qima-coffee": [15.20, 43.90],
    "hacienda-la-papaya": [-3.62, -79.24],
    "long-miles-coffee": [-2.98, 29.68],
    "ninety-plus-gesha": [8.85, -82.60],
    "kotowa-coffee": [8.80, -82.44],
    "finca-el-socorro": [14.66, -90.36],
    "hacienda-sonora": [9.95, -84.24],
    "faf-fortaleza": [-21.47, -47.00],
    "carmo-coffees": [-22.12, -45.13],
    "daye-bensa": [6.52, 38.90],
    "buf-coffee": [-2.47, 29.55],
    "finca-la-soledad": [14.55, -90.83],
    "finca-santa-clara": [14.48, -90.73],
    "cafetalera-herbazu": [10.10, -84.38],
    "carmen-estate": [8.77, -82.66],
    "inmaculada-coffee": [3.42, -76.60],
    "pergamino-cafe": [5.87, -75.57],
    "muraho-trading": [-2.40, 29.13],
    "baho-coffee": [-1.95, 29.40],
    "finca-monteblanco": [1.68, -76.05],
    "finca-los-pirineos": [13.49, -88.53],
    "agricafe-bolivia": [-15.83, -67.57],
    "janson-coffee": [8.76, -82.64],
    "sancoffee": [-20.94, -44.92],
    "harley-estate": [12.94, 75.78],
    "testi-coffee": [5.90, 38.90],
    "aricha": [6.20, 38.22],
    "wush-wush-garden": [7.33, 36.10],
    "las-capucas": [14.86, -88.95]
  };
  function coordsOf(f) { return f.coords || COORDS[f.id] || null; }

  // ---- 産地イメージ写真（Unsplash・商用可ライセンス／帰属表示不要） ----
  // 実際の農園の写真ではなく産地の雰囲気を伝えるイメージです。
  // farms.js の各農園に photo: "https://..." を足せば個別に上書きできます。
  var PHOTOS = [
    "1470071459604-3b5ec3a7fe05",
    "1469474968028-56623f02e42e",
    "1454496522488-7a8e488e8606",
    "1472214103451-9374bd1c798e",
    "1500382017468-9049fed747ef",
    "1441974231531-c6227db76b6e",
    "1518495973542-4542c06a5843",
    "1523712999610-f77fbcfc3843",
    "1447752875215-b2761acb3c5d",
    "1509316975850-ff9c5deb0cd9",
    "1501004318641-b39e6451bec6",
    "1466692476868-aef1dfb1e735",
    "1447933601403-0c6688de566e",
    "1511537190424-bbbab87ac5eb",
    "1459755486867-b55449bb39ff"
  ];
  // ---- リレーショナルDB（data/db.js）: 実体×インポーター横断検索 ----
  var DB = window.DB || { meta: { statusLabels: {} }, importers: [], entities: [], products: [] };
  function normText(s) {
    return String(s || "").toLowerCase().replace(/[\s　・･]/g, "");
  }
  var IMPORTER_BY_ID = {};
  DB.importers.forEach(function (im) { IMPORTER_BY_ID[im.id] = im; });
  // 実体の検索キー（正規名 + 別名）
  var ENTITY_KEYS = DB.entities.map(function (e) {
    return { ent: e, keys: [e.name].concat(e.aliases || [], e.keywords || []).map(normText).filter(Boolean) };
  });
  // 農園ID → 別名・キーワード文字列（メイン検索のヒット対象に混ぜる）
  var ALIASES_BY_FARM = {};
  DB.entities.forEach(function (e) {
    if (e.farmId) {
      ALIASES_BY_FARM[e.farmId] = (ALIASES_BY_FARM[e.farmId] || "") + " " + e.name + " " +
        (e.aliases || []).join(" ") + " " + (e.keywords || []).join(" ");
    }
  });
  function findEntities(q) {
    var nq = normText(q);
    if (nq.length < 2) return [];
    return ENTITY_KEYS.filter(function (rec) {
      return rec.keys.some(function (k) { return k.indexOf(nq) >= 0 || (nq.length >= 3 && nq.indexOf(k) >= 0); });
    }).map(function (rec) { return rec.ent; });
  }
  var ENTITY_TYPE_LABEL = { farm: "農園", station: "精製所", producer: "生産者" };

  // ---- 取扱履歴の共有レンダラ（検索パネル/農園モーダル共用） ----
  var STATUS_LABELS = (DB.meta && DB.meta.statusLabels) || {};
  var STATUS_ORDER = { current: 0, expected: 1, carried: 2, unknown: 3 };
  function statusRank(s) { return s in STATUS_ORDER ? STATUS_ORDER[s] : 9; }
  function prodRowHTML(p) {
    var im = IMPORTER_BY_ID[p.importerId] || { name: "?", type: "", url: "" };
    return '<a class="ep-row" href="' + escHtml(p.url || im.url) + '" target="_blank" rel="noopener">' +
      '<span class="ep-imp">' + escHtml(im.name) + '<em>' + escHtml(im.type) + '</em></span>' +
      '<span class="ep-prod">' + escHtml(p.name) + (p.note ? '<em>' + escHtml(p.note) + '</em>' : '') + '</span>' +
      '<span class="ep-status ' + p.status + '">' + escHtml(STATUS_LABELS[p.status] || p.status) +
        (p.checked ? '<em>' + escHtml(p.checked.slice(0, 7)) + '確認</em>' : '') + '</span>' +
      LINKOUT +
    '</a>';
  }
  function historyHTML(prods) {
    if (!prods.length) return "";
    var groups = {};
    prods.forEach(function (p) {
      var m = String(p.crop || "").match(/20\d{2}/);
      var y = m ? m[0] : (p.checked ? p.checked.slice(0, 4) : "—");
      (groups[y] = groups[y] || []).push(p);
    });
    var years = Object.keys(groups).sort().reverse();
    years.forEach(function (y) { groups[y].sort(function (a, b) { return statusRank(a.status) - statusRank(b.status); }); });
    var nowY = String(new Date().getFullYear());
    var head = (years[0] !== "—" && years[0] < nowY)
      ? '<div class="ep-year"><span class="ep-y">' + nowY + '</span><p class="ep-noresearch">未調査</p></div>'
      : "";
    return head + years.map(function (y) {
      return '<div class="ep-year"><span class="ep-y">' + (y === "—" ? "年不明" : y) + '</span>' +
        '<div class="ep-ylist">' + groups[y].map(prodRowHTML).join("") + '</div></div>';
    }).join("");
  }
  function auctionsHTML(aucs) {
    if (!aucs.length) return "";
    aucs = aucs.slice().sort(function (a, b) { return (b.year || 0) - (a.year || 0); });
    return '<div class="ep-auc"><span class="ep-auc-head">オークション履歴</span>' +
      aucs.map(function (a) {
        var inner = '<b>' + escHtml(String(a.year || "—")) + '</b><span>' + escHtml(a.lot || "—") +
          ' ・ 落札: ' + escHtml(a.buyer || "—") + (a.price ? ' ・ ' + escHtml(a.price) : '') + '</span>';
        return a.url
          ? '<a class="ep-auc-row" href="' + escHtml(a.url) + '" target="_blank" rel="noopener">' + inner + LINKOUT + '</a>'
          : '<div class="ep-auc-row">' + inner + '</div>';
      }).join("") + '</div>';
  }
  function farmEntityIds(farmId) {
    var ids = {};
    DB.entities.forEach(function (e) { if (e.farmId === farmId) ids[e.id] = 1; });
    return ids;
  }
  function productsForFarm(farmId) {
    var ids = farmEntityIds(farmId);
    return DB.products.filter(function (p) { return ids[p.entityId]; });
  }
  function auctionsForFarm(farmId) {
    var ids = farmEntityIds(farmId);
    return (DB.auctions || []).filter(function (a) { return ids[a.entityId]; });
  }

  function photoOf(f, w) {
    var src = f.photo;
    if (!src) {
      var h = 0, s = String(f.id);
      for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 997;
      src = "https://images.unsplash.com/photo-" + PHOTOS[h % PHOTOS.length];
    }
    if (src.indexOf("images.unsplash.com") >= 0 && src.indexOf("?") < 0) {
      src += "?w=" + (w || 900) + "&q=60&auto=format&fit=crop";
    }
    return src;
  }

  // ---- SNS 定義（アイコン + URL生成） ----
  var ICON = {
    instagram: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none"/></svg>',
    whatsapp:  '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2a10 10 0 0 0-8.6 15l-1.3 4.7 4.8-1.3A10 10 0 1 0 12 2Zm5.5 14c-.2.7-1.4 1.3-2 1.4-.5.1-1.2.1-1.9-.1-.4-.1-1-.3-1.8-.6-3-1.3-5-4.4-5.1-4.6-.2-.2-1.3-1.7-1.3-3.2s.8-2.3 1.1-2.6c.3-.3.6-.4.8-.4h.6c.2 0 .4 0 .7.5l.9 2.1c.1.2.1.4 0 .6l-.4.6-.4.4c-.1.1-.3.3-.1.6.2.3.8 1.3 1.7 2.1 1.2 1 2.1 1.4 2.4 1.5.3.1.5.1.7-.1l1-1.2c.2-.3.4-.2.7-.1l2 1c.3.1.5.2.5.4.1.2.1.9-.1 1.5Z"/></svg>',
    facebook:  '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M14 9V7c0-.8.2-1 1-1h2V2h-3c-2.5 0-4 1.5-4 4v3H7v4h3v9h4v-9h3l.5-4H14Z"/></svg>',
    email:     '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></svg>',
    website:   '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.5 2.5 15 0 18M12 3c-2.5 2.5-2.5 15 0 18"/></svg>',
    x:         '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M17 3h3l-7 8 8 10h-6l-5-6-5 6H2l7-9L1 3h6l4 5 6-5Zm-1 16h1.6L8 5H6l10 14Z"/></svg>'
  };
  var SNS_LABEL = { instagram: "Instagram", whatsapp: "WhatsApp", facebook: "Facebook", email: "メール", website: "公式サイト", x: "X" };

  function snsURL(kind, val) {
    if (!val) return "";
    switch (kind) {
      case "instagram": return "https://instagram.com/" + val.replace(/^@/, "");
      case "x":         return "https://x.com/" + val.replace(/^@/, "");
      case "whatsapp":  return "https://wa.me/" + val.replace(/[^0-9]/g, "");
      case "facebook":  return /^https?:/.test(val) ? val : "https://facebook.com/" + val;
      case "email":     return "mailto:" + val;
      case "website":   return val;
      default:          return val;
    }
  }
  function snsKeys(farm) {
    return ["instagram", "whatsapp", "facebook", "email", "website", "x"].filter(function (k) {
      return farm.sns && farm.sns[k];
    });
  }

  // ---- 共通の国内チャネル（どの農園の豆も探せる先） ----
  var CHANNELS = [
    { name: "TYPICA", type: "プラットフォーム", url: "https://typica.coffee/ja/", note: "麻袋1袋から農園と直接取引" },
    { name: "海ノ向こうコーヒー", type: "商社", url: "https://uminomukou.com/", note: "生豆卸・200gから" },
    { name: "松屋珈琲", type: "生豆通販", url: "https://matsuyacoffee.shop-pro.jp/", note: "生豆通販専門" }
  ];
  function buyers(farm) { return (farm.buyers || []); }
  function lots(farm) { return (farm.lots || []); }
  var LOTS_UPDATED = "2026年7月";
  var BAG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"/><path d="M3 6h18M16 10a4 4 0 0 1-8 0"/></svg>';
  var LINKOUT = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 3h6v6M10 14 21 3M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/></svg>';

  // ---- 収穫期ユーティリティ ----
  var MONTHS = ["1月", "2月", "3月", "4月", "5月", "6月", "7月", "8月", "9月", "10月", "11月", "12月"];
  function harvestRange(h) {
    if (!h || h.length < 2) return "—";
    return MONTHS[h[0] - 1] + "〜" + MONTHS[h[1] - 1];
  }
  function inSeason(h, month) {
    if (!h || h.length < 2) return false;
    var s = h[0], e = h[1];
    if (s <= e) return month >= s && month <= e;
    return month >= s || month <= e; // 年またぎ
  }
  // 次の収穫開始まで何ヶ月か（並べ替え用、小さいほど近い）
  function monthsToHarvest(h, month) {
    if (!h || h.length < 2) return 99;
    if (inSeason(h, month)) return 0;
    var d = (h[0] - month + 12) % 12;
    return d;
  }

  // ---- 状態 ----
  var state = {
    view: "all",          // all | fav
    layout: "list",       // list | map
    q: "",
    country: null,
    process: null,
    variety: null,
    seasonNow: false,
    directOnly: false,
    sort: "name"
  };

  // ---- localStorage ----
  var LS_FAV = "fd_favorites", LS_NOTE = "fd_notes";
  function load(key) { try { return JSON.parse(localStorage.getItem(key)) || {}; } catch (e) { return {}; } }
  function save(key, v) { try { localStorage.setItem(key, JSON.stringify(v)); } catch (e) {} }
  var favorites = load(LS_FAV);
  var notes = load(LS_NOTE);

  function isFav(id) { return !!favorites[id]; }
  function toggleFav(id) {
    if (favorites[id]) delete favorites[id]; else favorites[id] = 1;
    save(LS_FAV, favorites);
    updateFavCount();
  }
  function updateFavCount() {
    var n = Object.keys(favorites).length;
    document.getElementById("fav-count").textContent = n;
  }

  // ---- ファセット（フィルタ候補）を集計 ----
  function facets() {
    var c = {}, p = {}, v = {};
    FARMS.forEach(function (f) {
      c[f.country] = (c[f.country] || 0) + 1;
      (f.processes || []).forEach(function (x) { p[x] = (p[x] || 0) + 1; });
      (f.varieties || []).forEach(function (x) {
        var key = x.replace(/\s*\(.*\)/, "").trim();
        v[key] = (v[key] || 0) + 1;
      });
    });
    function top(obj, min, limit) {
      return Object.keys(obj).filter(function (k) { return obj[k] >= (min || 1); })
        .sort(function (a, b) { return obj[b] - obj[a]; }).slice(0, limit || 99);
    }
    return { countries: top(c).sort(), processes: top(p), varieties: top(v, 2, 8), cCounts: c };
  }

  // ---- フィルタUI描画 ----
  function renderFilters() {
    var fc = facets();
    var el = document.getElementById("filter-groups");
    var html = "";

    html += filterRow("国", fc.countries.map(function (x) {
      return chip(x, state.country === x, "App.pick('country','" + esc(x) + "')", fc.cCounts[x]);
    }));

    html += filterRow("精製", fc.processes.map(function (x) {
      return chip(x, state.process === x, "App.pick('process','" + esc(x) + "')");
    }));

    html += filterRow("品種", fc.varieties.map(function (x) {
      return chip(x, state.variety === x, "App.pick('variety','" + esc(x) + "')");
    }));

    // 特別フィルタ
    var extra = "";
    extra += '<button class="chip ' + (state.seasonNow ? "on" : "") + '" onclick="App.toggleSeason()">🌱 今が収穫期</button>';
    extra += '<button class="chip ' + (state.directOnly ? "on" : "") + '" onclick="App.toggleDirect()">🤝 直接取引OK</button>';
    html += filterRow("絞り込み", [extra]);

    el.innerHTML = html;
  }
  function filterRow(label, chips) {
    return '<div class="filter-row"><span class="lbl">' + label + '</span>' + chips.join("") + '</div>';
  }
  function chip(text, on, onclick, count) {
    return '<button class="chip ' + (on ? "on" : "") + '" onclick="' + onclick + '">' + escHtml(text) +
      (count ? '<span class="cnt">' + count + '</span>' : '') + '</button>';
  }

  // ---- フィルタ適用 ----
  function filtered() {
    var q = state.q.trim().toLowerCase();
    var month = new Date().getMonth() + 1;
    var list = FARMS.filter(function (f) {
      if (state.view === "fav" && !isFav(f.id)) return false;
      if (state.country && f.country !== state.country) return false;
      if (state.process && (f.processes || []).indexOf(state.process) < 0) return false;
      if (state.variety) {
        var hit = (f.varieties || []).some(function (v) { return v.indexOf(state.variety) >= 0; });
        if (!hit) return false;
      }
      if (state.seasonNow && !inSeason(f.harvest, month)) return false;
      if (state.directOnly && !f.directTrade) return false;
      if (q) {
        var hay = [f.name, f.producer, f.region, f.country, f.cupNotes,
                   (f.varieties || []).join(" "), (f.processes || []).join(" "),
                   (f.importersJP || []).join(" "),
                   (f.awards || []).join(" "),
                   (f.buyers || []).map(function (b) { return b.name; }).join(" "),
                   ((window.FARM_STORIES || {})[f.id] || ""),
                   (ALIASES_BY_FARM[f.id] || "")].join(" ").toLowerCase();
        if (hay.indexOf(q) < 0 && normText(hay).indexOf(normText(q)) < 0) return false;
      }
      return true;
    });

    list.sort(function (a, b) {
      if (state.sort === "country") return a.country.localeCompare(b.country, "ja") || a.name.localeCompare(b.name);
      if (state.sort === "harvest") return monthsToHarvest(a.harvest, month) - monthsToHarvest(b.harvest, month) || a.name.localeCompare(b.name);
      return a.name.localeCompare(b.name);
    });
    return list;
  }

  // ---- カード描画 ----
  function cardHTML(f) {
    var co = country(f.countryCode);
    var month = new Date().getMonth() + 1;
    var seasonNow = inSeason(f.harvest, month);

    var tags = "";
    (f.processes || []).slice(0, 2).forEach(function (p) { tags += '<span class="tag proc">' + escHtml(p) + '</span>'; });
    (f.varieties || []).slice(0, 1).forEach(function (v) { tags += '<span class="tag">' + escHtml(v) + '</span>'; });
    (f.importersJP || []).slice(0, 1).forEach(function (i) { tags += '<span class="tag imp">' + escHtml(i) + '</span>'; });

    var keys = snsKeys(f);
    var snsHtml = keys.length ? keys.map(function (k) {
      return '<a class="sns-ico" href="' + snsURL(k, f.sns[k]) + '" target="_blank" rel="noopener" title="' + SNS_LABEL[k] + '" onclick="event.stopPropagation()">' + ICON[k] + '</a>';
    }).join("") : '<span class="sns-none">直接の連絡先なし（インポーター経由）</span>';

    var alt = f.altitude ? f.altitude.join("–") + " m" : "";
    var metaBits = [escHtml(f.region), alt].filter(Boolean).join('<span class="sep">/</span>');

    return '' +
      '<article class="card" onclick="App.open(\'' + f.id + '\')">' +
        '<div class="card-photo" style="background:' + co.dot + '22">' +
          '<img src="' + photoOf(f, 640) + '" alt="" loading="lazy" decoding="async" onerror="this.style.display=\'none\'" />' +
          '<span class="ph-shade"></span>' +
          '<div class="card-top">' +
            '<span class="origin"><span class="dot" style="background:' + co.dot + '"></span>' + escHtml(f.country) + '</span>' +
            '<button class="fav ' + (isFav(f.id) ? "on" : "") + '" title="お気に入り" onclick="event.stopPropagation();App.fav(\'' + f.id + '\',this)">' + heart() + '</button>' +
          '</div>' +
        '</div>' +
        '<span class="wm">' + escHtml(f.countryCode || "") + '</span>' +
        '<h3 class="card-name">' + escHtml(f.name) +
          (f.verified ? ' <span class="vbadge" title="公式アカウント確認済み"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg></span>' : '') +
        '</h3>' +
        '<p class="card-producer">' + escHtml(f.producer || "") + '</p>' +
        '<p class="card-flavor">' + escHtml(f.cupNotes || "") + '</p>' +
        '<div class="card-meta">' + metaBits + '</div>' +
        lotLine(f) +
        '<div class="card-tags">' + tags + '</div>' +
        buyStrip(f) +
        '<div class="card-foot">' +
          snsHtml +
          '<span class="harvest-badge ' + (seasonNow ? "now" : "") + '">' + (seasonNow ? "◉ 今が収穫期" : harvestRange(f.harvest)) + '</span>' +
        '</div>' +
      '</article>';
  }
  function heart() {
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 21C5 14.5 3 10.5 3 8a4.5 4.5 0 0 1 8.5-2A4.5 4.5 0 0 1 21 8c0 2.5-2 6.5-9 13Z"/></svg>';
  }
  // カード内「取引可能な豆」ライン
  function lotLine(f) {
    var ls = lots(f);
    if (!ls.length) return "";
    var names = ls.slice(0, 3).map(function (l) { return '<span class="lot-pill">' + escHtml(l.name) + '</span>'; }).join("");
    var more = ls.length > 3 ? '<span class="lot-more">+' + (ls.length - 3) + '</span>' : "";
    return '<div class="card-lots"><span class="lots-cap">取引可能な豆</span>' + names + more + '</div>';
  }

  // カード内「取扱先」ストリップ
  function buyStrip(f) {
    var bs = buyers(f);
    var inner;
    if (bs.length) {
      inner = bs.slice(0, 2).map(function (b) {
        return '<a class="buy-chip" href="' + escHtml(b.url) + '" target="_blank" rel="noopener" title="' + escHtml(b.name) + '（' + escHtml(b.type) + '）" onclick="event.stopPropagation()">' + escHtml(b.name) + '</a>';
      }).join("");
      if (bs.length > 2) inner += '<span class="buy-more">+' + (bs.length - 2) + '</span>';
    } else {
      inner = '<span class="buy-fallback">TYPICA・国内商社で探す</span>';
    }
    return '<div class="card-buy"><span class="buy-label">' + BAG + '取扱</span>' + inner + '</div>';
  }

  // ---- メイン描画 ----
  function render() {
    state.sort = document.getElementById("sort").value;
    renderActiveFilters();
    renderEntityPanel();
    var sc = document.getElementById("search-clear");
    if (sc) sc.style.display = state.q ? "" : "none";
    var list = filtered();
    var grid = document.getElementById("grid");
    var rc = document.getElementById("result-count");

    // 取扱先の逆引きビュー（お店 → 扱っている農園）
    var isBuyers = state.view === "buyers";
    var filtersEl = document.querySelector(".filters");
    var tbRight = document.querySelector(".toolbar-right");
    if (filtersEl) filtersEl.style.display = isBuyers ? "none" : "";
    if (tbRight) tbRight.style.display = isBuyers ? "none" : "";
    if (isBuyers) {
      document.getElementById("map-wrap").style.display = "none";
      grid.style.display = "";
      renderBuyersView(grid, rc);
      return;
    }

    var anyFilter = state.q || state.country || state.process || state.variety || state.seasonNow || state.directOnly;
    document.getElementById("btn-clear").style.display = anyFilter ? "" : "none";

    if (state.view === "fav") {
      rc.innerHTML = 'お気に入り <b>' + list.length + '</b> 件';
    } else {
      rc.innerHTML = '<b>' + list.length + '</b> 件の農園' + (anyFilter ? '（絞り込み中）' : '');
    }

    var mapWrap = document.getElementById("map-wrap");
    if (state.layout === "map") {
      grid.style.display = "none";
      mapWrap.style.display = "block";
      renderMap(list);
      return;
    }
    mapWrap.style.display = "none";
    grid.style.display = "";

    if (!list.length) {
      grid.innerHTML = emptyHTML();
      return;
    }
    grid.innerHTML = list.map(cardHTML).join("");
    for (var i = 0; i < grid.children.length; i++) {
      grid.children[i].style.animationDelay = Math.min(i, 12) * 35 + "ms";
    }
  }

  // ---- 実体検索パネル（農園/精製所 → 取扱インポーター） ----
  function renderEntityPanel() {
    var el = document.getElementById("entity-result");
    if (!el) return;
    if (state.view !== "all" || !state.q.trim()) { el.innerHTML = ""; return; }
    var ents = findEntities(state.q).slice(0, 2);
    if (!ents.length) { el.innerHTML = ""; return; }
    var labels = (DB.meta && DB.meta.statusLabels) || {};
    el.innerHTML = ents.map(function (e) {
      var prods = DB.products.filter(function (p) { return p.entityId === e.id; });
      var rows = prods.length
        ? historyHTML(prods)
        : '<p class="ep-empty">取扱インポーターは未登録です。判明し次第ここに追加されます。</p>';
      rows += auctionsHTML((DB.auctions || []).filter(function (a) { return a.entityId === e.id; }));
      var farmBtn = e.farmId
        ? '<button class="ep-open" onclick="App.open(\'' + e.farmId + '\')">農園ページを開く ↗</button>'
        : "";
      return '<section class="entity-panel">' +
        '<div class="ep-head">' +
          '<div>' +
            '<span class="ep-type">' + (ENTITY_TYPE_LABEL[e.type] || e.type) + '</span>' +
            '<h3 class="ep-name">' + escHtml(e.name) + '</h3>' +
            '<p class="ep-meta">' + escHtml(e.country) + ' ・ ' + escHtml(e.region) +
              ((e.aliases || []).length ? ' <span class="ep-alias">別名: ' + escHtml(e.aliases.join(" / ")) + '</span>' : '') + '</p>' +
          '</div>' + farmBtn +
        '</div>' +
        '<div class="ep-rows">' + rows + '</div>' +
      '</section>';
    }).join("");
  }

  // ---- 取扱先の逆引きビュー（ビアバーのタップ検索的な、お店→農園の逆引き） ----
  function renderBuyersView(grid, rc) {
    var idx = {};
    FARMS.forEach(function (f) {
      (f.buyers || []).forEach(function (b) {
        if (!idx[b.name]) idx[b.name] = { name: b.name, type: b.type || "", url: b.url || "", ig: b.ig || "", farms: [] };
        idx[b.name].farms.push(f);
      });
    });
    var list = Object.keys(idx).map(function (k) { return idx[k]; });
    list.sort(function (a, b) { return b.farms.length - a.farms.length || a.name.localeCompare(b.name, "ja"); });
    rc.innerHTML = '取扱先 <b>' + list.length + '</b> 件 — お店から扱っている農園を逆引き';
    if (!list.length) {
      grid.innerHTML = '<div class="empty" style="grid-column:1/-1"><h4>取扱先が未登録です</h4><p>farms.js の buyers に追加すると、ここに表示されます。</p></div>';
      return;
    }
    grid.innerHTML = list.map(function (b) {
      var farmChips = b.farms.map(function (f) {
        return '<button class="bc-farm" onclick="App.open(\'' + f.id + '\')">' + escHtml(f.name) + '</button>';
      }).join("");
      var links = "";
      if (b.ig) links += '<a class="buy-link" href="https://instagram.com/' + escHtml(b.ig) + '" target="_blank" rel="noopener">' + ICON.instagram + 'Instagram</a>';
      if (b.url) links += '<a class="buy-link primary" href="' + escHtml(b.url) + '" target="_blank" rel="noopener">' + LINKOUT + 'サイト</a>';
      return '<article class="card buyer-card">' +
        '<div class="bc-head"><h3 class="card-name" style="font-size:20px">' + escHtml(b.name) + '</h3><span class="buy-type">' + escHtml(b.type) + '</span></div>' +
        '<p class="card-producer">扱っている農園 ' + b.farms.length + ' 件（クリックで詳細）</p>' +
        '<div class="bc-farms">' + farmChips + '</div>' +
        '<div class="card-foot">' + links + '</div>' +
      '</article>';
    }).join("");
    for (var i = 0; i < grid.children.length; i++) grid.children[i].style.animationDelay = Math.min(i, 12) * 35 + "ms";
  }

  // ---- 絞り込み中タグ（ワンタップで解除） ----
  function renderActiveFilters() {
    var el = document.getElementById("active-filters");
    if (!el) return;
    var tags = [];
    function tag(label, fn) {
      tags.push('<span class="af-tag">' + label + '<button onclick="' + fn + '" aria-label="この条件を解除">×</button></span>');
    }
    if (state.q.trim()) tag('“' + escHtml(state.q.trim()) + '”', "App.clearSearch()");
    if (state.country) tag(escHtml(state.country), "App.pick('country','" + esc(state.country) + "')");
    if (state.process) tag(escHtml(state.process), "App.pick('process','" + esc(state.process) + "')");
    if (state.variety) tag(escHtml(state.variety), "App.pick('variety','" + esc(state.variety) + "')");
    if (state.seasonNow) tag("今が収穫期", "App.toggleSeason()");
    if (state.directOnly) tag("直接取引OK", "App.toggleDirect()");
    el.innerHTML = tags.length ? '<span class="af-cap">絞り込み中</span>' + tags.join("") : "";
  }

  // ---- 地図（Leaflet + CARTO ダークタイル） ----
  var lmap = null, lmarkers = null;
  function ensureMap() {
    if (lmap || typeof L === "undefined") return;
    lmap = L.map("map", { zoomControl: true, attributionControl: true, worldCopyJump: true, minZoom: 2 }).setView([12, -20], 2);
    L.tileLayer("https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png", {
      attribution: '&copy; OpenStreetMap &copy; CARTO', subdomains: "abcd", maxZoom: 19
    }).addTo(lmap);
    lmarkers = L.layerGroup().addTo(lmap);
  }
  function renderMap(list) {
    ensureMap();
    if (!lmap) { document.getElementById("map").innerHTML = '<p style="padding:24px;color:var(--ink-soft)">地図を読み込めませんでした。</p>'; return; }
    lmarkers.clearLayers();
    var pts = [];
    list.forEach(function (f) {
      var c = coordsOf(f);
      if (!c) return;
      var co = country(f.countryCode);
      var mk = L.circleMarker(c, { radius: 8, weight: 2, color: "#14100c", fillColor: co.dot, fillOpacity: 1 });
      mk.bindTooltip('<b>' + escHtml(f.name) + '</b> · ' + escHtml(f.country), { direction: "top", offset: [0, -6] });
      mk.on("click", function () { openModal(f.id); });
      lmarkers.addLayer(mk);
      pts.push(c);
    });
    setTimeout(function () {
      lmap.invalidateSize();
      if (pts.length === 1) lmap.setView(pts[0], 5);
      else if (pts.length) lmap.fitBounds(pts, { padding: [50, 50], maxZoom: 6 });
    }, 60);
  }
  function emptyHTML() {
    if (state.view === "fav") {
      return '<div class="empty" style="grid-column:1/-1">' +
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M12 21C5 14.5 3 10.5 3 8a4.5 4.5 0 0 1 8.5-2A4.5 4.5 0 0 1 21 8c0 2.5-2 6.5-9 13Z"/></svg>' +
        '<h4>お気に入りはまだありません</h4><p>カードのハートを押すと、ここに集まります。</p></div>';
    }
    return '<div class="empty" style="grid-column:1/-1">' +
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="11" cy="11" r="7"/><path d="m21 21-4-4"/></svg>' +
      '<h4>該当する農園が見つかりません</h4><p>検索語や絞り込み条件を変えてみてください。</p></div>';
  }

  // ---- 詳細モーダル ----
  function openModal(id) {
    var f = FARMS.find(function (x) { return x.id === id; });
    if (!f) return;
    var co = country(f.countryCode);
    var month = new Date().getMonth() + 1;

    var specs = [
      ["生産者", f.producer],
      ["地域", f.region],
      ["標高", f.altitude ? f.altitude.join("〜") + " m" : "—"],
      ["規模", f.farmSize || "—"],
      ["収穫期", harvestRange(f.harvest) + (inSeason(f.harvest, month) ? "（今）" : "")],
      ["取引", f.directTrade ? "直接取引 可" : "インポーター経由"]
    ];
    var specHtml = specs.map(function (s) {
      return '<div class="spec"><div class="k">' + s[0] + '</div><div class="v">' + escHtml(s[1] || "—") + '</div></div>';
    }).join("");

    var varTags = (f.varieties || []).map(function (v) { return '<span class="tag var">' + escHtml(v) + '</span>'; }).join("");
    var procTags = (f.processes || []).map(function (p) { return '<span class="tag proc">' + escHtml(p) + '</span>'; }).join("");
    var impTags = (f.importersJP || []).length
      ? (f.importersJP).map(function (i) { return '<span class="tag imp">' + escHtml(i) + '</span>'; }).join("")
      : '<span class="sns-none">登録なし</span>';

    var keys = snsKeys(f);
    var snsRow = keys.length ? keys.map(function (k) {
      return '<a class="sns-btn" href="' + snsURL(k, f.sns[k]) + '" target="_blank" rel="noopener">' + ICON[k] + SNS_LABEL[k] + '</a>';
    }).join("") : '<span class="sns-none">連絡先が未登録です。データファイルに追記してください。</span>';

    var awards = (f.awards || []).length ? '<div class="m-section"><h4>受賞歴</h4><div class="m-tags">' +
      f.awards.map(function (a) { return '<span class="tag" style="background:var(--gold-bg);color:var(--gold)">🏆 ' + escHtml(a) + '</span>'; }).join("") + '</div></div>' : "";

    var certs = (f.certifications || []).length ? '<div class="m-section"><h4>認証</h4><div class="m-tags">' +
      f.certifications.map(function (c) { return '<span class="tag" style="background:var(--green-bg);color:var(--green)">✓ ' + escHtml(c) + '</span>'; }).join("") + '</div></div>' : "";

    var verifyNote = f.verified
      ? '<div class="verify-note ok">' +
          '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 6 9 17l-5-5"/></svg>' +
          '公式サイト/公式アカウントを確認済み（2026年7月時点）。連絡前に最新をご確認ください。</div>'
      : '<div class="verify-note">' +
          '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 9v4M12 17h.01"/><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z"/></svg>' +
          '直接の連絡先は未登録です。日本のインポーター経由で取り扱われることが多い産地です。</div>';

    // 取引可能な豆（取扱ロット）
    var ls = lots(f);
    var lotsSection;
    if (ls.length) {
      var lotRows = ls.map(function (l) {
        var link = l.url ? '<a class="lot-buy" href="' + escHtml(l.url) + '" target="_blank" rel="noopener">' + LINKOUT + '在庫を見る</a>' : '';
        return '<div class="lot-row">' +
          '<div class="lot-info"><span class="lot-name">' + escHtml(l.name) + '</span>' +
            (l.process ? '<span class="lot-proc">' + escHtml(l.process) + '</span>' : '') + '</div>' +
          link + '</div>';
      }).join("");
      lotsSection =
        '<div class="m-section"><h4>取引可能な豆 ・ 取扱ロット <span class="lot-updated">最終更新 ' + LOTS_UPDATED + '</span></h4>' +
          '<div class="lot-list">' + lotRows + '</div>' +
          '<p class="lot-note">「在庫を見る」はショップ内検索または商品一覧に飛びます。検索結果が空の場合は売り切れ・シーズン外です。ロットは収穫年や入荷で入れ替わります。</p>' +
        '</div>';
    } else {
      lotsSection =
        '<div class="m-section"><h4>取引可能な豆 ・ 取扱ロット</h4>' +
          '<p class="lot-note">この農園のロット一覧は準備中です。下記の取扱先・チャネルで現在の取扱をご確認ください。</p>' +
        '</div>';
    }

    // 取扱先（農園ごと）＋ 共通の国内チャネル
    var bs = buyers(f);
    // db.js の年別取扱履歴に既に出てくるインポーターは、取扱先リストから除外（重複防止）
    var dbProds = productsForFarm(f.id);
    var dbImpNames = [];
    dbProds.forEach(function (p) {
      var im = IMPORTER_BY_ID[p.importerId];
      if (im) dbImpNames.push(normText(im.name));
    });
    var legacyBs = bs.filter(function (b) {
      var nb = normText(b.name);
      return !dbImpNames.some(function (k) { return nb.indexOf(k) >= 0 || k.indexOf(nb) >= 0; });
    });
    var buyerRows = legacyBs.length
      ? legacyBs.map(function (b) {
          var ig = b.ig ? '<a class="buy-link" href="https://instagram.com/' + escHtml(b.ig) + '" target="_blank" rel="noopener" title="Instagram">' + ICON.instagram + '</a>' : "";
          return '<div class="buy-row">' +
            '<div><span class="buy-name">' + escHtml(b.name) + '</span><span class="buy-type">' + escHtml(b.type) + '</span></div>' +
            '<div class="buy-actions">' + ig +
              '<a class="buy-link primary" href="' + escHtml(b.url) + '" target="_blank" rel="noopener">' + LINKOUT + 'サイト</a>' +
            '</div></div>';
        }).join("")
      : (dbProds.length
          ? ""
          : '<p class="buy-empty">この農園を名指しで扱う国内取扱先は未登録です。下記のチャネルで探せます。</p>');

    var channelChips = CHANNELS.map(function (c) {
      return '<a class="ch-chip" href="' + c.url + '" target="_blank" rel="noopener">' +
        '<span class="ch-name">' + escHtml(c.name) + '</span>' +
        '<span class="ch-note">' + escHtml(c.note) + '</span></a>';
    }).join("");

    var buyersSection =
      '<div class="m-section"><h4>' + (buyerRows ? '取扱先 ・ 買えるところ' : '国内で探せる共通チャネル') + '</h4>' +
        (buyerRows ? '<div class="buy-list">' + buyerRows + '</div>' : '') +
        '<div class="ch-block"' + (buyerRows ? '' : ' style="margin-top:0;padding-top:0;border-top:none"') + '>' +
          (buyerRows ? '<span class="ch-head">国内で探せる共通チャネル</span>' : '') +
          '<div class="ch-grid">' + channelChips + '</div></div>' +
      '</div>';

    // 年別取扱履歴（db.js のリレーショナルDBから。オークション履歴も併合）
    var historySection = dbProds.length
      ? '<div class="m-section"><h4>年別取扱履歴</h4><div class="m-history">' +
          historyHTML(dbProds) + auctionsHTML(auctionsForFarm(f.id)) +
        '</div></div>'
      : "";

    // 農園のストーリー（あれば）
    var story = (window.FARM_STORIES || {})[f.id] || f.story || "";
    var storySection = story
      ? '<div class="m-section"><h4>農園のストーリー</h4><p class="m-story">' + escHtml(story) + '</p></div>'
      : "";

    // 流通ルート（生産 → 輸出 → 国内取扱）
    var exp = (window.FARM_EXPORTERS || {})[f.id] || f.exporter || "";
    var bNames = bs.map(function (b) { return b.name; });
    var lastStep = bNames.length ? bNames.join("・") : "TYPICA・商社の共通チャネルで確認";
    var routeSteps = (f.countryCode === "JP")
      ? [["生産", f.producer || f.name], ["国内流通・直販", lastStep]]
      : [["生産", f.producer || f.name], ["輸出", exp || "未確認"], ["日本での取扱", lastStep]];
    var routeInner = routeSteps.map(function (s) {
      return '<span class="rt"><i>' + s[0] + '</i>' + escHtml(s[1]) + '</span>';
    }).join('<span class="arr">→</span>');
    var routeSection =
      '<div class="m-section"><h4>流通ルート</h4><div class="route">' + routeInner + '</div>' +
      '<p class="lot-note">流通の透明性のための表示です。「未確認」の区間は判明し次第更新します。</p></div>';

    var noteVal = notes[f.id] || "";

    var html = '' +
      '<div class="modal-hd">' +
        '<img class="hd-photo" src="' + photoOf(f, 960) + '" alt="" onerror="this.style.display=\'none\'" />' +
        '<span class="hd-shade"></span>' +
        '<span class="wm">' + escHtml(f.countryCode || "") + '</span>' +
        '<button class="modal-close" onclick="App.close()" aria-label="閉じる">' +
          '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 6 6 18M6 6l12 12"/></svg>' +
        '</button>' +
        '<span class="origin"><span class="dot" style="background:' + co.dot + '"></span>' + escHtml(f.country) + '</span>' +
        '<h2>' + escHtml(f.name) + '</h2>' +
        '<p class="m-producer">' + escHtml(f.region) + ' ・ ' + escHtml(f.producer || "") + '</p>' +
      '</div>' +
      '<div class="modal-body">' +
        '<div class="spec-grid">' + specHtml + '</div>' +
        '<div class="m-section"><h4>カップの特徴</h4><p class="m-notes">' + escHtml(f.cupNotes || "—") + '</p></div>' +
        storySection +
        '<div class="m-section"><h4>精製</h4><div class="m-tags">' + (procTags || "—") + '</div></div>' +
        '<div class="m-section"><h4>品種</h4><div class="m-tags">' + (varTags || "—") + '</div></div>' +
        awards + certs +
        lotsSection +
        routeSection +
        historySection +
        buyersSection +
        '<div class="m-section"><h4>農園へ直接コンタクト <span style="color:var(--ink-mute);font-weight:500;text-transform:none;letter-spacing:0"> ・ 対応言語: ' + escHtml((f.languages || []).join("・") || "—") + '</span></h4>' +
          '<div class="sns-row">' + snsRow + '</div>' + verifyNote + '</div>' +
        '<div class="m-section"><h4>連絡メモ（この端末に保存）</h4>' +
          '<textarea class="note-area" id="note-area" placeholder="いつDMした・返信あり・見積り依頼済み など…" oninput="App.saveNote(\'' + f.id + '\')">' + escHtml(noteVal) + '</textarea>' +
          '<div class="note-saved" id="note-saved"></div></div>' +
      '</div>';

    document.getElementById("modal").innerHTML = html;
    document.getElementById("modal-back").classList.add("open");
    document.body.style.overflow = "hidden";
  }

  var noteTimer = null;
  function saveNote(id) {
    var v = document.getElementById("note-area").value;
    if (v.trim()) notes[id] = v; else delete notes[id];
    save(LS_NOTE, notes);
    var el = document.getElementById("note-saved");
    el.textContent = "保存しました"; el.style.opacity = "1";
    clearTimeout(noteTimer);
    noteTimer = setTimeout(function () { el.style.opacity = "0"; }, 1400);
  }

  function closeModal() {
    document.getElementById("modal-back").classList.remove("open");
    document.body.style.overflow = "";
  }

  // ---- ヘルパ ----
  function escHtml(s) {
    return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
    });
  }
  function esc(s) { return String(s).replace(/'/g, "\\'"); }

  // ---- 公開API（HTMLのonclickから呼ぶ） ----
  window.App = {
    render: render,
    setView: function (v) {
      state.view = v;
      document.getElementById("nav-all").classList.toggle("active", v === "all");
      document.getElementById("nav-fav").classList.toggle("active", v === "fav");
      var nb = document.getElementById("nav-buyers");
      if (nb) nb.classList.toggle("active", v === "buyers");
      window.scrollTo({ top: 0, behavior: "smooth" });
      render();
    },
    pick: function (kind, val) {
      state[kind] = state[kind] === val ? null : val;
      renderFilters(); render();
    },
    toggleSeason: function () { state.seasonNow = !state.seasonNow; renderFilters(); render(); },
    toggleDirect: function () { state.directOnly = !state.directOnly; renderFilters(); render(); },
    clearFilters: function () {
      state.q = ""; state.country = null; state.process = null; state.variety = null;
      state.seasonNow = false; state.directOnly = false;
      document.getElementById("search").value = "";
      renderFilters(); render();
    },
    focusSearch: function () { document.getElementById("search").focus(); },
    clearSearch: function () {
      state.q = "";
      var inp = document.getElementById("search");
      inp.value = "";
      render();
      inp.focus();
    },
    setLayout: function (l) {
      state.layout = l;
      document.getElementById("lay-list").classList.toggle("on", l === "list");
      document.getElementById("lay-map").classList.toggle("on", l === "map");
      render();
    },
    open: openModal,
    close: closeModal,
    closeModalBg: function (e) { if (e.target.id === "modal-back") closeModal(); },
    fav: function (id, btn) {
      toggleFav(id);
      if (btn) btn.classList.toggle("on", isFav(id));
      if (state.view === "fav") render();
    },
    saveNote: saveNote,
    goHome: function () { this.clearFilters(); this.setView("all"); }
  };

  // ---- 初期化 ----
  document.getElementById("search").addEventListener("input", function (e) {
    state.q = e.target.value; render();
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") { closeModal(); return; }
    if (e.key === "/" && !/INPUT|TEXTAREA|SELECT/.test((document.activeElement || {}).tagName || "")) {
      e.preventDefault();
      document.getElementById("search").focus();
    }
  });
  window.addEventListener("scroll", function () {
    var y = window.scrollY;
    document.querySelector(".site-header").classList.toggle("scrolled", y > 8);
    var tt = document.getElementById("to-top");
    if (tt) tt.classList.toggle("show", y > 600);
  }, { passive: true });

  (function setHeroStats() {
    var origins = {};
    FARMS.forEach(function (f) { origins[f.country] = 1; });
    var el = document.getElementById("hero-stats");
    if (!el) return;
    el.innerHTML = '<b data-n="' + FARMS.length + '">0</b> 農園 ・ <b data-n="' + Object.keys(origins).length + '">0</b> の産地 ・ 直接コンタクト対応';
    [].forEach.call(el.querySelectorAll("b[data-n]"), function (b) {
      var target = +b.getAttribute("data-n"), t0 = null;
      function step(t) {
        if (!t0) t0 = t;
        var p = Math.min((t - t0) / 900, 1);
        b.textContent = Math.round(target * (1 - Math.pow(1 - p, 3)));
        if (p < 1) requestAnimationFrame(step);
      }
      requestAnimationFrame(step);
      setTimeout(function () { b.textContent = target; }, 1500);
    });
  })();

  renderFilters();
  updateFavCount();
  render();
})();
