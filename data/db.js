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
 * ▼ AIによる収集を追加する場合（AI用メモ）
 *   ・商品名だけで判断しない。説明文から農園名/ウォッシングステーションを抽出する
 *   ・同一農園でも商品は別レコード（1商品=1レコード）
 *   ・URLを必ず保存。在庫がなくても過去商品は保存（status: carried）
 *   ・crop にクロップ年（例 "2025", "2023/2024"）を入れると年別取扱履歴に並ぶ
 *   ・「確認済」は商品ページ等で実際に確認できたものだけ。推測は入れない
 *   ・実体が entities に無ければ新規IDを発行、あれば aliases/keywords を足す
 *
 * ▼ 設計思想（最重要）
 *   商品ではなく「農園」というエンティティを管理する。
 *   農園に年別の取扱履歴（どの年に・どのインポーターが扱ったか）がぶら下がり、
 *   農園名で検索するだけで 年別履歴・インポーター・商品ページ まで辿れる。
 *
 * ▼ v2 追加フィールド
 *   entities.keywords … aliases 以外の検索語（生産者名・地区名・著名ロット名等）
 *   auctions          … オークション履歴 { entityId, year, lot, buyer, price, url }
 * =========================================================================
 */
window.DB = {
  meta: {
    version: 2,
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
    { id: "imp-ginga",      name: "銀河コーヒー",       type: "ロースター",     url: "https://shop.ginga.coffee/" },
    { id: "imp-wataru",     name: "ワタル",             type: "商社",           url: "https://specialtycoffee.wataru.co.jp/" }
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
    { id: "ent-esmeralda",    type: "farm",    name: "Hacienda La Esmeralda", aliases: ["エスメラルダ", "ラ・エスメラルダ", "Esmeralda"], keywords: ["Peterson", "Peterson Family", "Panama Geisha", "Jaramillo", "Cañas Verdes", "El Velo"], country: "パナマ", region: "Chiriquí / Boquete", farmId: "hacienda-la-esmeralda" },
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
    { id: "ent-la-hoya",       type: "farm",    name: "ラ・ホーヤ農園",         aliases: ["La Hoya", "ラホーヤ"], country: "コロンビア", region: "Nariño", farmId: null },

    /* ---- 収集ラン #2: 海ノ向こうコーヒー 中南米・アフリカ・アジア（2026-07-03） ---- */
    { id: "ent-el-molito",     type: "farm",     name: "エル・モリート農園",      aliases: ["エルモリート"], country: "グアテマラ", region: "—", farmId: null },
    { id: "ent-esvin-vasquez", type: "producer", name: "エスヴィン・バスケス",    aliases: ["Esvin Vasquez", "エスビン・バスケス"], country: "グアテマラ", region: "Nuevo Oriente", farmId: null },
    { id: "ent-fjo-salchi",    type: "farm",     name: "FJO サルチ農園",          aliases: ["FJO Salchi", "サルチ"], country: "コスタリカ", region: "West Valley", farmId: null },
    { id: "ent-patalillo",     type: "farm",     name: "パタリージョ農園",        aliases: ["Patalillo"], country: "コスタリカ", region: "—", farmId: null },
    { id: "ent-chaparral",     type: "farm",     name: "チャパラル農園",          aliases: ["Chaparral"], country: "コスタリカ", region: "—", farmId: null },
    { id: "ent-bela-vista",    type: "farm",     name: "ベラビスタ農園",          aliases: ["Bela Vista", "ベラ・ビスタ"], country: "ブラジル", region: "南ミナス", farmId: null },
    { id: "ent-vista-alegre",  type: "farm",     name: "ビスタアレグレ農園",      aliases: ["Vista Alegre"], country: "ブラジル", region: "—", farmId: null },
    { id: "ent-morro-alto",    type: "farm",     name: "モロアルト農園",          aliases: ["Morro Alto", "ハロルドさん"], country: "ブラジル", region: "南ミナス", farmId: null },
    { id: "ent-humure",        type: "station",  name: "Humure",                  aliases: ["フムレ", "Baho Humure"], country: "ルワンダ", region: "—", farmId: "baho-coffee" },
    { id: "ent-ngoma",         type: "station",  name: "Ngoma",                   aliases: ["ンゴマ", "Baho Ngoma"], country: "ルワンダ", region: "—", farmId: "baho-coffee" },
    { id: "ent-tuk",           type: "station",  name: "TUK 農協",                aliases: ["TUK", "TUKコーポラティブ", "ウーマンコーヒー TUK"], country: "ルワンダ", region: "—", farmId: null },
    { id: "ent-kajabure",      type: "station",  name: "カジャブーレ",            aliases: ["Kajabure"], country: "ブルンジ", region: "—", farmId: null },
    { id: "ent-san-ramon",     type: "farm",     name: "サンラモン農園",          aliases: ["San Ramon"], country: "エルサルバドル", region: "—", farmId: null },
    { id: "ent-puerto-arturo", type: "farm",     name: "プエルトアルトゥーロ農園", aliases: ["Puerto Arturo"], country: "エルサルバドル", region: "—", farmId: null },
    { id: "ent-taramancas",    type: "farm",     name: "タラマンカス農園",        aliases: ["Taramancas"], country: "パナマ", region: "—", farmId: null },
    { id: "ent-adwin",         type: "producer", name: "アドウィン",              aliases: ["アドウィンさん"], country: "インドネシア", region: "Aceh", farmId: null },
    { id: "ent-jabahal",       type: "farm",     name: "ジャバハル",              aliases: ["Java Halu", "ジャバ ハル"], country: "インドネシア", region: "West Java", farmId: null },
    { id: "ent-simalen",       type: "farm",     name: "シマレン農園",            aliases: ["Simalen"], country: "インドネシア", region: "Sumatra", farmId: null },
    { id: "ent-insrit",        type: "producer", name: "インスリット",            aliases: ["インスリットさん", "トンナム"], country: "タイ", region: "Doi Pangkhon", farmId: null },
    { id: "ent-nawin",         type: "producer", name: "ナーウィン",              aliases: ["ナーウィンさん"], country: "タイ", region: "Mae Suai", farmId: null },
    { id: "ent-sue",           type: "producer", name: "スエ（レイジーマン）",    aliases: ["スエさん", "レイジーマン"], country: "タイ", region: "—", farmId: null },
    { id: "ent-mae-lak",       type: "producer", name: "メーラーク",              aliases: ["Mae Lak"], country: "タイ", region: "Doi Pangkhon", farmId: null },
    { id: "ent-eliza",         type: "farm",     name: "エリザ農園",              aliases: ["Eliza"], country: "エクアドル", region: "—", farmId: null },
    { id: "ent-el-dorado-ec",  type: "farm",     name: "エル・ドラド農園",        aliases: ["El Dorado", "エルドラド"], country: "エクアドル", region: "—", farmId: null },
    { id: "ent-lugmapata",     type: "farm",     name: "Lugmapata",               aliases: ["ルグマパタ農園", "ルグマパタ"], country: "エクアドル", region: "Chimborazo", farmId: null },
    { id: "ent-cofradia",      type: "farm",     name: "コフラディア農園",        aliases: ["Cofradia", "コフラディア"], country: "エクアドル", region: "—", farmId: null },
    { id: "ent-el-amarillo",   type: "farm",     name: "エル・アマリージョ農園",  aliases: ["El Amarillo"], country: "エクアドル", region: "Galápagos", farmId: null },
    { id: "ent-vinka",         type: "farm",     name: "ビンカ農園",              aliases: ["Vinka"], country: "エクアドル", region: "—", farmId: null },
    { id: "ent-dolcecafe",     type: "farm",     name: "ドルチェカフェ農園",      aliases: ["Dulce Cafe", "ハビエル・カストロ"], country: "エクアドル", region: "—", farmId: null },
    { id: "ent-chirinos",      type: "station",  name: "Chirinos 農協",           aliases: ["チリノス", "チリノス組合", "La Prosperidad de Chirinos"], country: "ペルー", region: "Cajamarca / San Ignacio", farmId: null },
    { id: "ent-congoni",       type: "farm",     name: "コンゴニ農園",            aliases: ["Congoni", "アガワルファミリー"], country: "タンザニア", region: "Kilimanjaro / Ngorongoro", farmId: null },
    { id: "ent-kanyobu",       type: "station",  name: "カンヨブ組合",            aliases: ["Kanyovu", "カニョブ"], country: "タンザニア", region: "Kigoma", farmId: null },
    { id: "ent-uteungule",     type: "farm",     name: "ウテングル農園",          aliases: ["Utengule"], country: "タンザニア", region: "Mbeya", farmId: null },
    { id: "ent-mlimani",       type: "station",  name: "ムリマニ・ンガラシ組合",  aliases: ["Mlimani Ngarashi"], country: "タンザニア", region: "Kilimanjaro", farmId: null }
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
    { id: "prd-031", importerId: "imp-uminomukou", entityId: "ent-la-hoya",       name: "コロンビア ナリーニョ ラ・ホーヤ農園 ピンクブルボン ナチュラル", url: "https://uminomukou.bcart.jp/list.php?c_id=33", status: "current", process: "ナチュラル", crop: "", note: "品種 Pink Bourbon", checked: "2026-07-03" },

    /* ---- 収集ラン #2: 海ノ向こうコーヒー（2026-07-03 取得） ---- */
    /* グアテマラ (c_id=30) */
    { id: "prd-032", importerId: "imp-uminomukou", entityId: "ent-el-molito",     name: "＜2023/2024＞グアテマラ エル・モリート農園 ゲイシャ ウォッシュ", url: "https://uminomukou.bcart.jp/list.php?c_id=30", status: "current", process: "ウォッシュ", crop: "2023/2024", note: "品種 Geisha", checked: "2026-07-03" },
    { id: "prd-033", importerId: "imp-uminomukou", entityId: "ent-esvin-vasquez", name: "グアテマラ ニューオリエンテ エスヴィン・バスケスさん マラゴジッペ ウォッシュ SHB 【オーロラプロジェクト】", url: "https://uminomukou.bcart.jp/list.php?c_id=30", status: "current", process: "ウォッシュ", crop: "", note: "品種 Maragogype・SHB", checked: "2026-07-03" },
    /* コスタリカ (c_id=31) */
    { id: "prd-034", importerId: "imp-uminomukou", entityId: "ent-fjo-salchi",    name: "コスタリカ ウエストバレー FJO サルチ農園 レセルバ・プレジデンテ ウォッシュ SHB EP", url: "https://uminomukou.bcart.jp/list.php?c_id=31", status: "current", process: "ウォッシュ", crop: "", note: "SHB EP", checked: "2026-07-03" },
    { id: "prd-035", importerId: "imp-uminomukou", entityId: "ent-patalillo",     name: "コスタリカ パタリージョ農園 ウォッシュ SHB EP", url: "https://uminomukou.bcart.jp/list.php?c_id=31", status: "current", process: "ウォッシュ", crop: "", note: "", checked: "2026-07-03" },
    { id: "prd-036", importerId: "imp-uminomukou", entityId: "ent-patalillo",     name: "コスタリカ パタリージョ農園 ハニー SHB EP", url: "https://uminomukou.bcart.jp/list.php?c_id=31", status: "current", process: "ハニー", crop: "", note: "", checked: "2026-07-03" },
    { id: "prd-037", importerId: "imp-uminomukou", entityId: "ent-chaparral",     name: "コスタリカ チャパラル農園 ナチュラル SHB EP", url: "https://uminomukou.bcart.jp/list.php?c_id=31", status: "carried", process: "ナチュラル", crop: "", note: "完売", checked: "2026-07-03" },
    /* ブラジル (c_id=32) */
    { id: "prd-038", importerId: "imp-uminomukou", entityId: "ent-bela-vista",    name: "ブラジル 南ミナス ベラビスタ農園 ブルボンアマレロ パルプドナチュラル No.2", url: "https://uminomukou.bcart.jp/list.php?c_id=32", status: "current", process: "パルプドナチュラル", crop: "", note: "品種 Yellow Bourbon", checked: "2026-07-03" },
    { id: "prd-039", importerId: "imp-uminomukou", entityId: "ent-vista-alegre",  name: "ブラジル ビスタアレグレ農園 パイナップルハニー ナチュラル No.2", url: "https://uminomukou.bcart.jp/list.php?c_id=32", status: "current", process: "ハニー/ナチュラル", crop: "", note: "", checked: "2026-07-03" },
    { id: "prd-040", importerId: "imp-uminomukou", entityId: "ent-morro-alto",    name: "ブラジル マイクロロット 南ミナス モロアルト農園 ハロルドさんのコーヒー ウォッシュ No.2", url: "https://uminomukou.bcart.jp/list.php?c_id=32", status: "carried", process: "ウォッシュ", crop: "", note: "完売", checked: "2026-07-03" },
    /* ルワンダ (c_id=61) */
    { id: "prd-041", importerId: "imp-uminomukou", entityId: "ent-humure",        name: "ルワンダ Baho Coffee フムレ ウォッシングステーション ウォッシュ A", url: "https://uminomukou.bcart.jp/list.php?c_id=61", status: "carried", process: "ウォッシュ", crop: "", note: "完売・Baho Coffee 運営", checked: "2026-07-03" },
    { id: "prd-042", importerId: "imp-uminomukou", entityId: "ent-ngoma",         name: "ルワンダ Baho Coffee ンゴマ ウォッシングステーション ナチュラル", url: "https://uminomukou.bcart.jp/list.php?c_id=61", status: "carried", process: "ナチュラル", crop: "", note: "完売・Baho Coffee 運営", checked: "2026-07-03" },
    { id: "prd-043", importerId: "imp-uminomukou", entityId: "ent-tuk",           name: "ルワンダ ウーマンコーヒー TUK農協 ウォッシュ A", url: "https://uminomukou.bcart.jp/list.php?c_id=61", status: "current", process: "ウォッシュ", crop: "新クロップ", note: "女性生産者プロジェクト", checked: "2026-07-03" },
    { id: "prd-044", importerId: "imp-uminomukou", entityId: "ent-tuk",           name: "ルワンダ ウーマンコーヒー TUK農協 ハニー A", url: "https://uminomukou.bcart.jp/list.php?c_id=61", status: "carried", process: "ハニー", crop: "", note: "完売", checked: "2026-07-03" },
    /* ブルンジ (c_id=164) */
    { id: "prd-045", importerId: "imp-uminomukou", entityId: "ent-kajabure",      name: "ブルンジ カジャブーレ ウォッシングステーション ウォッシュ", url: "https://uminomukou.bcart.jp/list.php?c_id=164", status: "current", process: "ウォッシュ", crop: "", note: "", checked: "2026-07-03" },
    /* エルサルバドル (c_id=29) */
    { id: "prd-046", importerId: "imp-uminomukou", entityId: "ent-san-ramon",     name: "エルサルバドル サンラモン農園 マイクロロット ウォッシュ SHG", url: "https://uminomukou.bcart.jp/list.php?c_id=29", status: "carried", process: "ウォッシュ", crop: "", note: "完売", checked: "2026-07-03" },
    { id: "prd-047", importerId: "imp-uminomukou", entityId: "ent-puerto-arturo", name: "エルサルバドル プエルトアルトゥーロ農園 マイクロロット ナチュラル SHG", url: "https://uminomukou.bcart.jp/list.php?c_id=29", status: "carried", process: "ナチュラル", crop: "", note: "完売", checked: "2026-07-03" },
    /* パナマ (c_id=40) */
    { id: "prd-048", importerId: "imp-uminomukou", entityId: "ent-taramancas",    name: "＜2023/2024＞パナマ タラマンカス農園 ゲイシャ ウォッシュ", url: "https://uminomukou.bcart.jp/list.php?c_id=40", status: "carried", process: "ウォッシュ", crop: "2023/2024", note: "完売・品種 Geisha", checked: "2026-07-03" },
    /* インドネシア (c_id=17) */
    { id: "prd-049", importerId: "imp-uminomukou", entityId: "ent-adwin",         name: "インドネシア アチェ アドウィンさん ロングベリー ウォッシュ G1", url: "https://uminomukou.bcart.jp/list.php?c_id=17", status: "current", process: "ウォッシュ", crop: "", note: "品種 Longberry", checked: "2026-07-03" },
    { id: "prd-050", importerId: "imp-uminomukou", entityId: "ent-jabahal",       name: "インドネシア ジャバハル ナチュラル イチャ G1", url: "https://uminomukou.bcart.jp/list.php?c_id=17", status: "current", process: "ナチュラル", crop: "新作", note: "", checked: "2026-07-03" },
    { id: "prd-051", importerId: "imp-uminomukou", entityId: "ent-simalen",       name: "インドネシア シマレン農園 ストロベリー インフューズド ファーメンテーション G1", url: "https://uminomukou.bcart.jp/list.php?c_id=17", status: "current", process: "インフューズド", crop: "", note: "", checked: "2026-07-03" },
    /* タイ (c_id=14) */
    { id: "prd-052", importerId: "imp-uminomukou", entityId: "ent-insrit",        name: "タイ ドイパンコン トンナム インスリットさん ケニアスタイル ウォッシュ", url: "https://uminomukou.bcart.jp/list.php?c_id=14", status: "current", process: "ウォッシュ（ケニアスタイル）", crop: "", note: "", checked: "2026-07-03" },
    { id: "prd-053", importerId: "imp-uminomukou", entityId: "ent-nawin",         name: "タイ メースアイ ナーウィンさん ケニアスタイル ウォッシュ", url: "https://uminomukou.bcart.jp/list.php?c_id=14", status: "current", process: "ウォッシュ（ケニアスタイル）", crop: "", note: "在庫限り", checked: "2026-07-03" },
    { id: "prd-054", importerId: "imp-uminomukou", entityId: "ent-sue",           name: "タイ レイジーマン スエさん ナチュラル", url: "https://uminomukou.bcart.jp/list.php?c_id=14", status: "carried", process: "ナチュラル", crop: "", note: "完売", checked: "2026-07-03" },
    { id: "prd-055", importerId: "imp-uminomukou", entityId: "ent-mae-lak",       name: "タイ ドイパンコン メーラーク イエローハニー", url: "https://uminomukou.bcart.jp/list.php?c_id=14", status: "carried", process: "イエローハニー", crop: "", note: "完売", checked: "2026-07-03" },
    /* エクアドル (c_id=166) */
    { id: "prd-056", importerId: "imp-uminomukou", entityId: "ent-eliza",         name: "エクアドル エリザ農園 ティピカメホラード アナエロビックウォッシュ", url: "https://uminomukou.bcart.jp/list.php?c_id=166", status: "current", process: "アナエロビックウォッシュ", crop: "", note: "品種 Typica Mejorado", checked: "2026-07-03" },
    { id: "prd-057", importerId: "imp-uminomukou", entityId: "ent-eliza",         name: "エクアドル エリザ農園 ゲイシャ ダブルファーメンテッド アナエロビックウォッシュ", url: "https://uminomukou.bcart.jp/list.php?c_id=166", status: "carried", process: "アナエロビックウォッシュ", crop: "", note: "完売・品種 Geisha", checked: "2026-07-03" },
    { id: "prd-058", importerId: "imp-uminomukou", entityId: "ent-el-dorado-ec",  name: "エクアドル エル・ドラド農園 ウシュウシュ エクストラファーメンテッド アナエロビックウォッシュ", url: "https://uminomukou.bcart.jp/list.php?c_id=166", status: "current", process: "アナエロビックウォッシュ", crop: "", note: "品種 Wush Wush", checked: "2026-07-03" },
    { id: "prd-059", importerId: "imp-uminomukou", entityId: "ent-lugmapata",     name: "エクアドル ルグマパタ農園 L1 ウォッシュ", url: "https://uminomukou.bcart.jp/list.php?c_id=166", status: "current", process: "ウォッシュ", crop: "", note: "", checked: "2026-07-03" },
    { id: "prd-060", importerId: "imp-uminomukou", entityId: "ent-cofradia",      name: "エクアドル コフラディア農園 シドラ アナエロビックナチュラル", url: "https://uminomukou.bcart.jp/list.php?c_id=166", status: "current", process: "アナエロビックナチュラル", crop: "", note: "在庫限り・品種 Sidra", checked: "2026-07-03" },
    { id: "prd-061", importerId: "imp-uminomukou", entityId: "ent-el-amarillo",   name: "エクアドル ガラパゴス エル・アマリージョ農園 ウォッシュ", url: "https://uminomukou.bcart.jp/list.php?c_id=166", status: "current", process: "ウォッシュ", crop: "", note: "ガラパゴス産", checked: "2026-07-03" },
    { id: "prd-062", importerId: "imp-uminomukou", entityId: "ent-vinka",         name: "エクアドル ビンカ農園 シドラ アナエロビックナチュラル", url: "https://uminomukou.bcart.jp/list.php?c_id=166", status: "current", process: "アナエロビックナチュラル", crop: "", note: "在庫限り・品種 Sidra", checked: "2026-07-03" },
    { id: "prd-063", importerId: "imp-uminomukou", entityId: "ent-dolcecafe",     name: "エクアドル ドルチェカフェ農園 ハビエル・カストロさん シドラ ウォッシュ", url: "https://uminomukou.bcart.jp/list.php?c_id=166", status: "current", process: "ウォッシュ", crop: "", note: "品種 Sidra", checked: "2026-07-03" },
    /* ペルー (c_id=42) */
    { id: "prd-064", importerId: "imp-uminomukou", entityId: "ent-chirinos",      name: "【JAS認証】ペルー チリノス農協 ウォッシュ G1", url: "https://uminomukou.bcart.jp/list.php?c_id=42", status: "current", process: "ウォッシュ", crop: "", note: "JAS認証", checked: "2026-07-03" },
    { id: "prd-065", importerId: "imp-uminomukou", entityId: "ent-chirinos",      name: "【JAS認証】ペルー チリノス農協 ゲイシャ ウォッシュ G1", url: "https://uminomukou.bcart.jp/list.php?c_id=42", status: "current", process: "ウォッシュ", crop: "", note: "JAS認証・品種 Geisha", checked: "2026-07-03" },
    /* タンザニア (c_id=44) */
    { id: "prd-066", importerId: "imp-uminomukou", entityId: "ent-congoni",       name: "タンザニア キリマンジャロ ンゴロンゴロ コンゴニ農園 アガワルファミリー ウォッシュ AA", url: "https://uminomukou.bcart.jp/list.php?c_id=44", status: "current", process: "ウォッシュ", crop: "", note: "グレード AA", checked: "2026-07-03" },
    { id: "prd-067", importerId: "imp-uminomukou", entityId: "ent-kanyobu",       name: "タンザニア キゴマ カンヨブ組合 ウォッシュ AA", url: "https://uminomukou.bcart.jp/list.php?c_id=44", status: "current", process: "ウォッシュ", crop: "", note: "グレード AA", checked: "2026-07-03" },
    { id: "prd-068", importerId: "imp-uminomukou", entityId: "ent-uteungule",     name: "タンザニア ンベヤ ウテングル農園 ナチュラル SC15UP", url: "https://uminomukou.bcart.jp/list.php?c_id=44", status: "current", process: "ナチュラル", crop: "新クロップ", note: "", checked: "2026-07-03" },
    { id: "prd-069", importerId: "imp-uminomukou", entityId: "ent-mlimani",       name: "【JAS認証】タンザニア キリマンジャロ ムリマニ・ンガラシ組合 ウォッシュ AA", url: "https://uminomukou.bcart.jp/list.php?c_id=44", status: "current", process: "ウォッシュ", crop: "", note: "在庫限り・JAS認証", checked: "2026-07-03" },

    /* ---- 年別取扱履歴: Hacienda La Esmeralda（農園データテンプレート v1 より・確認済のみ） ---- */
    { id: "prd-070", importerId: "imp-wataru", entityId: "ent-esmeralda", name: "Private Collection 等", url: "", status: "carried", process: "", crop: "2025", note: "ロット: Regular", checked: "2026-07" },
    { id: "prd-071", importerId: "imp-typica", entityId: "ent-esmeralda", name: "ロット販売", url: "", status: "carried", process: "", crop: "2025", note: "ロット: Direct Trade", checked: "2026-07" },
    { id: "prd-072", importerId: "imp-wataru", entityId: "ent-esmeralda", name: "Esmeralda", url: "", status: "carried", process: "", crop: "2024", note: "ロット: Regular", checked: "2026-07" }
  ],

  /*
   * オークション履歴（確認できたもののみ）
   */
  auctions: [
    { id: "auc-001", entityId: "ent-esmeralda", year: 2024, lot: "GW-01 ほか", buyer: "Julith Coffee ほか", country: "", price: "", url: "https://auction.haciendaesmeralda.com/" }
  ]
};
