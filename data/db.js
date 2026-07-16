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
    { id: "ent-kiawamururu",  type: "station", name: "Kiawamururu",      aliases: ["キアワムルル"], country: "ケニア", region: "Nyeri", farmId: "kiawamururu" },

    /* ---- 収集ラン #1: 海ノ向こうコーヒー掲載分より（2026-07-03） ---- */
    { id: "ent-gera",          type: "farm",    name: "Gera Estate",           aliases: ["ゲラ農園", "ゲラ", "ジマ ゲラ"], country: "エチオピア", region: "Jimma / Gera", farmId: null },
    { id: "ent-bonga",         type: "station", name: "Bonga (Mother Tree)",   aliases: ["ボンガ", "マザーツリー ボンガ", "マザーツリー"], country: "エチオピア", region: "Kaffa / Bonga", farmId: null },
    { id: "ent-tade-gg",       type: "farm",    name: "Tade GG Estate",        aliases: ["TADE GG", "タデGG", "シャキッソ TADE GG"], country: "エチオピア", region: "Guji / Shakiso", farmId: null },
    { id: "ent-halo-beriti",   type: "station", name: "Halo Beriti",           aliases: ["ハロ ベリティ", "ハロベリティ"], country: "エチオピア", region: "Gedeo / Yirgacheffe", farmId: null },
    { id: "ent-chelbesa",      type: "station", name: "Chelbesa",              aliases: ["チェルベサ", "ワルカ チェルベサ", "ベルヘ ハゴス チェルベサ"], country: "エチオピア", region: "Gedeo / Worka Chelbesa", farmId: null },
    { id: "ent-gakuyuini",     type: "station", name: "Gakuyuini Factory",     aliases: ["ガクユイニ", "ガクユイニファクトリー", "ティリクワ農協"], country: "ケニア", region: "Kirinyaga", farmId: null },
    { id: "ent-thangaini",     type: "station", name: "タンガイニ・ファクトリー", aliases: ["タンガイニ"], country: "ケニア", region: "—", farmId: null },
    { id: "ent-gataithi",      type: "station", name: "ガタイティ・ファクトリー", aliases: ["ガタイティ"], country: "ケニア", region: "Nyeri", farmId: null },
    { id: "ent-othaya",        type: "station", name: "Othaya (ガチュヤニ)",    aliases: ["オタヤ農協", "ガチュヤニ", "ガチュヤニファクトリー"], country: "ケニア", region: "Nyeri", farmId: null },
    { id: "ent-cgle-esperanza", type: "farm",   name: "Finca La Esperanza (CGLE)", aliases: ["ラ・エスペランサ農園", "ラエスペランサ", "CGLE"], country: "コロンビア", region: "Valle del Cauca / Trujillo", farmId: "cafe-granja-la-esperanza" },
    { id: "ent-cgle-potosi",   type: "farm",    name: "Finca Potosí (CGLE)",   aliases: ["ポトシ農園", "エステートポトシ", "CGLE"], country: "コロンビア", region: "Valle del Cauca / Caicedonia", farmId: "cafe-granja-la-esperanza" },
    { id: "ent-las-margaritas", type: "farm",   name: "Finca Las Margaritas (CGLE)", aliases: ["ラス・マルガリータス農園", "ラスマルガリータス", "CGLE"], country: "コロンビア", region: "Valle del Cauca / Caicedonia", farmId: "cafe-granja-la-esperanza" },
    { id: "ent-el-diviso",     type: "farm",    name: "Finca El Diviso",       aliases: ["エルディビゾ", "エル・ディビソ", "El Diviso"], country: "コロンビア", region: "Huila / Pitalito", farmId: null },
    { id: "ent-la-hoya",       type: "farm",    name: "ラ・ホーヤ農園",         aliases: ["La Hoya", "ラホーヤ"], country: "コロンビア", region: "Nariño", farmId: null }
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
    { id: "prd-009", importerId: "imp-matsuya",   entityId: "ent-wush-wush",    name: "エチオピア Wush Wush",              url: "https://matsuyacoffee.shop-pro.jp/", status: "unknown", process: "", crop: "", note: "取扱の有無は要確認", checked: "" },

    /* ---- 収集ラン #1: 海ノ向こうコーヒー 商品一覧より（2026-07-03 取得） ---- */
    /* エチオピア (list.php?c_id=26) */
    { id: "prd-010", importerId: "imp-uminomukou", entityId: "ent-chelchele",     name: "エチオピア イルガチェフェ チェルチェレ ウォッシュ G1", url: "https://uminomukou.bcart.jp/list.php?c_id=26", status: "current", process: "ウォッシュ", crop: "新クロップ", note: "グレード G1", checked: "2026-07-03" },
    { id: "prd-011", importerId: "imp-uminomukou", entityId: "ent-aricha",        name: "エチオピア イルガチェフェ アリーチャ レラ ウォッシュ G1", url: "https://uminomukou.bcart.jp/list.php?c_id=26", status: "current", process: "ウォッシュ", crop: "", note: "在庫限り", checked: "2026-07-03" },
    { id: "prd-012", importerId: "imp-uminomukou", entityId: "ent-aricha",        name: "エチオピア イルガチェフェ イディド ウォッシュ G1", url: "https://uminomukou.bcart.jp/list.php?c_id=26", status: "carried", process: "ウォッシュ", crop: "", note: "完売（Idido ステーション）", checked: "2026-07-03" },
    { id: "prd-013", importerId: "imp-uminomukou", entityId: "ent-gesha-village", name: "エチオピア ゲシャビレッジ シェワ・ジバブ ナチュラル G1【レッドラベル】", url: "https://uminomukou.bcart.jp/list.php?c_id=26", status: "current", process: "ナチュラル", crop: "", note: "", checked: "2026-07-03" },
    { id: "prd-014", importerId: "imp-uminomukou", entityId: "ent-gesha-village", name: "エチオピア ゲシャビレッジ バンギ ナチュラル G1【レッドラベル】", url: "https://uminomukou.bcart.jp/list.php?c_id=26", status: "current", process: "ナチュラル", crop: "", note: "在庫限り", checked: "2026-07-03" },
    { id: "prd-015", importerId: "imp-uminomukou", entityId: "ent-gesha-village", name: "エチオピア ゲシャビレッジ オマ セミアナエロビック ナチュラル G1【ゴールドラベル】", url: "https://uminomukou.bcart.jp/list.php?c_id=26", status: "current", process: "セミアナエロビック ナチュラル", crop: "", note: "", checked: "2026-07-03" },
    { id: "prd-016", importerId: "imp-uminomukou", entityId: "ent-gera",          name: "エチオピア ジマ ゲラ農園 ウォッシュ G1", url: "https://uminomukou.bcart.jp/list.php?c_id=26", status: "current", process: "ウォッシュ", crop: "", note: "", checked: "2026-07-03" },
    { id: "prd-017", importerId: "imp-uminomukou", entityId: "ent-bonga",         name: "エチオピア カッファ マザーツリー ボンガ ウォッシュ G1", url: "https://uminomukou.bcart.jp/list.php?c_id=26", status: "current", process: "ウォッシュ", crop: "", note: "", checked: "2026-07-03" },
    { id: "prd-018", importerId: "imp-uminomukou", entityId: "ent-tade-gg",       name: "【デカフェ】【JAS認証】エチオピア シャキッソ TADE GG ナチュラル G3", url: "https://uminomukou.bcart.jp/list.php?c_id=26", status: "current", process: "ナチュラル", crop: "", note: "デカフェ・JAS認証", checked: "2026-07-03" },
    { id: "prd-019", importerId: "imp-uminomukou", entityId: "ent-halo-beriti",   name: "エチオピア イルガチェフェ ハロ ベリティ ナチュラル G1", url: "https://uminomukou.bcart.jp/list.php?c_id=26", status: "carried", process: "ナチュラル", crop: "", note: "完売", checked: "2026-07-03" },
    { id: "prd-020", importerId: "imp-uminomukou", entityId: "ent-chelbesa",      name: "エチオピア イルガチェフェ ベルヘ ハゴス チェルベサ ナチュラル G2プレミアム", url: "https://uminomukou.bcart.jp/list.php?c_id=26", status: "carried", process: "ナチュラル", crop: "", note: "完売", checked: "2026-07-03" },
    /* ケニア (list.php?c_id=27) */
    { id: "prd-021", importerId: "imp-uminomukou", entityId: "ent-gakuyuini",     name: "ケニア キリニャガ ティリクワ農協 ガクユイニファクトリー ウォッシュ AA", url: "https://uminomukou.bcart.jp/list.php?c_id=27", status: "current", process: "ウォッシュ", crop: "新クロップ", note: "グレード AA", checked: "2026-07-03" },
    { id: "prd-022", importerId: "imp-uminomukou", entityId: "ent-thangaini",     name: "ケニア タンガイニファクトリー ウォッシュ AB", url: "https://uminomukou.bcart.jp/list.php?c_id=27", status: "current", process: "ウォッシュ", crop: "新クロップ", note: "グレード AB", checked: "2026-07-03" },
    { id: "prd-023", importerId: "imp-uminomukou", entityId: "ent-gataithi",      name: "ケニア ニエリ ガタイティファクトリー ウォッシュ AA", url: "https://uminomukou.bcart.jp/list.php?c_id=27", status: "current", process: "ウォッシュ", crop: "新クロップ", note: "グレード AA", checked: "2026-07-03" },
    { id: "prd-024", importerId: "imp-uminomukou", entityId: "ent-othaya",        name: "ケニア ニエリ オタヤ農協 ガチュヤニファクトリー ウォッシュ AB", url: "https://uminomukou.bcart.jp/list.php?c_id=27", status: "current", process: "ウォッシュ", crop: "", note: "グレード AB", checked: "2026-07-03" },
    /* コロンビア (list.php?c_id=33) */
    { id: "prd-025", importerId: "imp-uminomukou", entityId: "ent-cgle-esperanza", name: "コロンビア CGLE ラ・エスペランサ農園 ジャバ ナチュラル", url: "https://uminomukou.bcart.jp/list.php?c_id=33", status: "current", process: "ナチュラル", crop: "", note: "品種 Java", checked: "2026-07-03" },
    { id: "prd-026", importerId: "imp-uminomukou", entityId: "ent-cgle-esperanza", name: "コロンビア CGLE ラ・エスペランサ農園 ゲイシャ ウォッシュ", url: "https://uminomukou.bcart.jp/list.php?c_id=33", status: "current", process: "ウォッシュ", crop: "", note: "品種 Geisha", checked: "2026-07-03" },
    { id: "prd-027", importerId: "imp-uminomukou", entityId: "ent-cgle-potosi",   name: "コロンビア CGLE エステートポトシ ウォッシュ", url: "https://uminomukou.bcart.jp/list.php?c_id=33", status: "current", process: "ウォッシュ", crop: "", note: "", checked: "2026-07-03" },
    { id: "prd-028", importerId: "imp-uminomukou", entityId: "ent-cgle-potosi",   name: "＜25年10月入港＞コロンビア CGLE ポトシ農園 ピンクブルボン ウォッシュ エクセルソ", url: "https://uminomukou.bcart.jp/list.php?c_id=33", status: "expected", process: "ウォッシュ", crop: "2025", note: "2025年10月入港予定・品種 Pink Bourbon", checked: "2026-07-03" },
    { id: "prd-029", importerId: "imp-uminomukou", entityId: "ent-las-margaritas", name: "コロンビア CGLE ラス・マルガリータス農園 CGLE-17 ウォッシュ", url: "https://uminomukou.bcart.jp/list.php?c_id=33", status: "current", process: "ウォッシュ", crop: "", note: "品種 CGLE-17", checked: "2026-07-03" },
    { id: "prd-030", importerId: "imp-uminomukou", entityId: "ent-el-diviso",     name: "コロンビア ウィラ エルディビゾ ブルボン・アヒ アナエロビックウォッシュ", url: "https://uminomukou.bcart.jp/list.php?c_id=33", status: "carried", process: "アナエロビックウォッシュ", crop: "", note: "完売・品種 Bourbon Aji", checked: "2026-07-03" },
    { id: "prd-031", importerId: "imp-uminomukou", entityId: "ent-la-hoya",       name: "コロンビア ナリーニョ ラ・ホーヤ農園 ピンクブルボン ナチュラル", url: "https://uminomukou.bcart.jp/list.php?c_id=33", status: "current", process: "ナチュラル", crop: "", note: "品種 Pink Bourbon", checked: "2026-07-03" }
  ]
};
