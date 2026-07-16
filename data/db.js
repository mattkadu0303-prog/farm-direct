/*
 * Farm Direct — リレーショナルDB層
 * =========================================================================
 * 「AIが読み取りやすい構造」を意識した3テーブル構造。
 *
 *   importers … インポーター/取扱店（実体）
 *   entities  … 農園・精製所・生産者（実体）。canonical name + aliases で正規化
 *   products  … 販売商品/取扱レコード。importerId と entityId を参照する
 *
 * ▼ 正規化ルール
 *   name(正規名) は英語表記を基本とし、カタカナ・大文字・併記などの
 *   表記ゆれはすべて aliases に入れる。検索は name + aliases 両方に効く。
 *
 * ▼ status 語彙（products）
 *   current  = 取扱中（確認日を checked に）
 *   carried  = 取扱実績（過去に扱っていた/掲載実績あり）
 *   expected = 今季入荷予定
 *   unknown  = 要確認
 *
 * ▼ AIによる収集を追加する場合
 *   1商品=1レコードで products に追記し、農園/精製所が entities に
 *   無ければ新規IDを発行して追加する。既存の実体には aliases を足す。
 * =========================================================================
 */
window.DB = {
  meta: {
    version: 1,
    updated: "2026-07-03",
    statusLabels: { current: "取扱中", carried: "取扱実績", expected: "入荷予定", unknown: "要確認" }
  },

  importers: [
    { id: "imp-matsuya",    name: "松屋珈琲",           type: "生豆通販",       url: "https://matsuyacoffee.shop-pro.jp/" },
    { id: "imp-uminomukou", name: "海ノ向こうコーヒー", type: "商社",           url: "https://uminomukou.com/" },
    { id: "imp-typica",     name: "TYPICA",             type: "プラットフォーム", url: "https://typica.coffee/ja/" },
    { id: "imp-toden",      name: "Toden Coffee",       type: "商社",           url: "https://todencoffee.com/" },
    { id: "imp-coffeedot",  name: "Coffeedot",          type: "ロースター",     url: "https://coffeedot.stores.jp/" },
    { id: "imp-kuumuus",    name: "KUUMUUS COFFEE",     type: "ロースター",     url: "https://kuumuuscoffee.stores.jp/" },
    { id: "imp-rec",        name: "REC COFFEE",         type: "ロースター",     url: "https://rec-coffee.com/" },
    { id: "imp-ogawa",      name: "小川珈琲",           type: "ロースター",     url: "https://ogawa-pro.jp/" },
    { id: "imp-ginga",      name: "銀河コーヒー",       type: "ロースター",     url: "https://shop.ginga.coffee/" }
  ],

  /*
   * type: "farm"(農園) | "station"(精製所/ウォッシングステーション) | "producer"(生産者)
   * farmId: farms.js の農園IDに紐づく場合のみ（詳細ページが開ける）
   */
  entities: [
    { id: "ent-chelchele",    type: "station", name: "Chelchele",        aliases: ["チェルチェレ", "CHELCHELE", "Chelbesa Chelchele"], country: "エチオピア", region: "Gedeo / Gedeb", farmId: null },
    { id: "ent-worka-sakaro", type: "station", name: "Worka Sakaro",     aliases: ["ワルカサカロ", "ウォルカ・サカロ", "Worka Sacharo"], country: "エチオピア", region: "Gedeo / Yirgacheffe", farmId: "worka-sakaro" },
    { id: "ent-aricha",       type: "station", name: "Aricha",           aliases: ["アリーチャ", "アリチャ", "Idido", "イディド"], country: "エチオピア", region: "Gedeo / Yirgacheffe", farmId: "aricha" },
    { id: "ent-wush-wush",    type: "station", name: "Wush Wush",        aliases: ["ウッシュウッシュ", "ウシュウシュ"], country: "エチオピア", region: "Keffa", farmId: "wush-wush-garden" },
    { id: "ent-el-paraiso",   type: "farm",    name: "Finca El Paraíso", aliases: ["エルパライソ", "エル・パライソ", "El Paraiso"], country: "コロンビア", region: "Cauca / Piendamó", farmId: "el-paraiso" },
    { id: "ent-daterra",      type: "farm",    name: "Daterra",          aliases: ["ダテーラ", "ダテラ", "Daterra Coffee"], country: "ブラジル", region: "Cerrado Mineiro", farmId: "daterra" },
    { id: "ent-gesha-village", type: "farm",   name: "Gesha Village",    aliases: ["ゲシャビレッジ", "ゲシャ・ビレッジ", "ゲイシャビレッジ"], country: "エチオピア", region: "West Omo", farmId: "gesha-village" },
    { id: "ent-las-lajas",    type: "farm",    name: "Finca Las Lajas",  aliases: ["ラスラハス", "ラス・ラハス"], country: "コスタリカ", region: "Alajuela / Sabanilla", farmId: "las-lajas" },
    { id: "ent-esmeralda",    type: "farm",    name: "Hacienda La Esmeralda", aliases: ["エスメラルダ", "ラ・エスメラルダ"], country: "パナマ", region: "Chiriquí / Boquete", farmId: "hacienda-la-esmeralda" },
    { id: "ent-kiawamururu",  type: "station", name: "Kiawamururu",      aliases: ["キアワムルル"], country: "ケニア", region: "Nyeri", farmId: "kiawamururu" }
  ],

  /*
   * 1商品（取扱レコード）= 1行。checked は最終確認日。
   * 未確認の推定は入れず、確認できた事実のみ status を上げる。
   */
  products: [
    { id: "prd-001", importerId: "imp-rec",       entityId: "ent-daterra",      name: "Daterra 各ロット（農園特設ページ）", url: "https://rec-coffee.com/search?q=daterra", status: "current", process: "", crop: "", note: "農園パートナーシップページあり", checked: "2026-07-03" },
    { id: "prd-002", importerId: "imp-ogawa",     entityId: "ent-daterra",      name: "OGAWA PLOT（Daterra提携区画）",     url: "https://ogawa-pro.jp/", status: "carried", process: "", crop: "", note: "提携プログラムの掲載実績", checked: "2026-07-03" },
    { id: "prd-003", importerId: "imp-coffeedot", entityId: "ent-el-paraiso",   name: "コロンビア エル・パライソ（ライチ等）", url: "https://coffeedot.stores.jp/", status: "carried", process: "嫌気性ダブル発酵", crop: "", note: "取扱実績あり。最新在庫はショップで確認", checked: "2026-07-03" },
    { id: "prd-004", importerId: "imp-toden",     entityId: "ent-gesha-village", name: "Gesha Village 各ロット",           url: "https://todencoffee.com/?s=gesha+village", status: "carried", process: "ナチュラル/ウォッシュト", crop: "", note: "コーヒー豆一覧に掲載実績", checked: "2026-07-03" },
    { id: "prd-005", importerId: "imp-ginga",     entityId: "ent-gesha-village", name: "Gesha Village Chaka",              url: "https://shop.ginga.coffee/", status: "carried", process: "ナチュラル", crop: "", note: "", checked: "2026-07-03" },
    { id: "prd-006", importerId: "imp-kuumuus",   entityId: "ent-las-lajas",    name: "Las Lajas（Perla Negra 等）",       url: "https://kuumuuscoffee.stores.jp/", status: "carried", process: "ナチュラル/ハニー", crop: "", note: "", checked: "2026-07-03" },
    { id: "prd-007", importerId: "imp-uminomukou", entityId: "ent-kiawamururu", name: "ケニア Kiawamururu",               url: "https://uminomukou.com/", status: "unknown", process: "ウォッシュト", crop: "", note: "取扱の有無は要確認", checked: "" },
    { id: "prd-008", importerId: "imp-matsuya",   entityId: "ent-aricha",       name: "エチオピア イルガチェフェ（Aricha 系）", url: "https://matsuyacoffee.shop-pro.jp/", status: "unknown", process: "ナチュラル", crop: "", note: "取扱の有無は要確認", checked: "" },
    { id: "prd-009", importerId: "imp-matsuya",   entityId: "ent-wush-wush",    name: "エチオピア Wush Wush",              url: "https://matsuyacoffee.shop-pro.jp/", status: "unknown", process: "", crop: "", note: "取扱の有無は要確認", checked: "" }
  ]
};
