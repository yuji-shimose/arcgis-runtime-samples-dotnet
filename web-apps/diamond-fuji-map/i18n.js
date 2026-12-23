// 英語表示：画面の日本語を、表示されたあとに英語へ置き換える（index.html の中身はそのまま）
// 地点名・住所・地図の地名は日本語のまま残す（固有名詞のため）
(() => {
  const LK = 'diamond-fuji-lang';
  let lang = new URLSearchParams(location.search).get('lang');
  try { if (lang) localStorage.setItem(LK, lang); else lang = localStorage.getItem(LK) } catch (e) {}
  if (!lang) lang = (navigator.language || 'ja').toLowerCase().startsWith('ja') ? 'ja' : 'en';
  window.LANG = lang;
  if (lang !== 'en') return;
  document.documentElement.lang = 'en';

  const MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const MS = MON.map(m => m.slice(0, 3));
  const WDJ = '日月火水木金土', WDE = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const wd = c => WDE[WDJ.indexOf(c)] || c;
  const DIRJ = ['北北東', '東北東', '東南東', '南南東', '南南西', '西南西', '西北西', '北北西', '北東', '南東', '南西', '北西', '北', '東', '南', '西'];
  const DIRE = ['NNE', 'ENE', 'ESE', 'SSE', 'SSW', 'WSW', 'WNW', 'NNW', 'NE', 'SE', 'SW', 'NW', 'N', 'E', 'S', 'W'];
  const dir = d => DIRE[DIRJ.indexOf(d)] || d;
  const BODY = { 'ダイヤモンド富士': 'Diamond Fuji', 'パール富士': 'Pearl Fuji' };
  const EV = { '日の出': 'sunrise', '日の入り': 'sunset', '月の出': 'moonrise', '月の入り': 'moonset' };
  const cap = s => s[0].toUpperCase() + s.slice(1);

  // ---- 文全体が一致したら置き換える ----
  const EXACT = {
    'ダイヤモンド富士・パール富士マップ': 'Diamond Fuji & Pearl Fuji Map',
    'ダイヤモンド富士・パール富士の地図': 'Diamond Fuji & Pearl Fuji Map',
    'ダイヤモンド富士・': 'Diamond Fuji &', 'パール富士マップ': 'Pearl Fuji Map', '変更 ›': 'Change ›', '選ぶ ›': 'Choose ›',
    '地図をクリックして場所を選ぶ': 'Click the map to choose a place', '地図をクリックして観測地点を選ぶ': 'Click the map to choose a viewpoint', '地理院タイル': 'GSI Tiles',
    'この日、どこで見える？': 'Where can I see it on this day?',
    'ここでは、いつ見える？': 'When can I see it from here?',
    '地名・現在地・地図・お気に入りから': 'by name, location, map or favorites',
    '場所を選ぶと表示します': 'Choose a place to see results',
    '有名な地点・お気に入りでは見られません': 'Not visible from popular spots or favorites',
    '地図の線の上なら見られます。': 'Visible anywhere on the lines on the map.',
    '太陽（月）が富士山頂に重なる場所がありません。': 'Nowhere does the sun (moon) meet the summit on this day.',
    '日': 'S', '月': 'M', '火': 'T', '水': 'W', '木': 'T', '金': 'F', '土': 'S',
    '北': 'N', '東': 'E', '南': 'S', '西': 'W', '線': 'Lines', '点': 'Markers',
    'ここ': 'You',
    '見え方': 'View', '作例': 'Photos', 'マップ': 'Map', '道順': 'Directions', '共有': 'Share', 'お気に入り': 'Favorite', '登録済み': 'Saved',
    '寄る': 'Zoom in', '広く': 'Wide', 'カレンダー': 'Calendar', '方角ガイド': 'Compass', 'ほかの場所': 'Other spots',
    '計算の日': 'This day', 'ほぼ山頂': 'On summit', '通らない': '—',
    'カメラ': 'Camera', 'スマホ': 'Phone', '富士山の全体': 'Whole mountain', '富士山を大きく': 'Mountain close-up', '太陽を大きく': 'Large sun', '月を大きく': 'Large moon',
    '届かない': 'Out of reach', '1倍': '1×', '24mm 未満': 'under 24 mm',
    '○ 見えた': '○ Seen', '△ 少し': '△ Partly', '× 見えなかった': '× Not seen', '保存しました。': 'Saved.', '記録を消す': 'Delete',
    '晴れそう': 'Clear', '雲あり': 'Some clouds', 'くもり': 'Cloudy', '雨かも': 'Rain likely',
    '見る場所': 'Your spot', '富士山': 'Mt. Fuji', '風 m/s': 'Wind m/s',
    '映りそう': 'likely', '少し揺れそう': 'some ripples', '映りにくい': 'unlikely',
    '次へ': 'Next', '戻る': 'Back', 'はじめる': 'Start', '使い方': 'How to use', '閉じる': 'Close',
    '今日': 'Today', '明日': 'Tomorrow', '検索': 'Search', '変更': 'Change',
    '日の出': 'Sunrise', '日の入り': 'Sunset', '月の出': 'Moonrise', '月の入り': 'Moonset',
    '淡色地図': 'Pale', '標準地図': 'Standard', '陰影起伏図': 'Hillshade', '写真': 'Photo', 'なし（塗り分け）': 'None (simple map)',
    '昼': 'day', '夜': 'night', '薄明': 'twilight',
    '再生': 'Play', '一時停止': 'Pause', '停止': 'Stop',
    // 使い方の案内
    '日付から場所を探す': 'Find places by date',
    '場所から日付を探す': 'Find dates by place',
    '見え方の画面': 'The view screen',
    '日付を選ぶと、その日にダイヤモンド富士（☾ でパール富士）が見える場所を、地図の線と一覧で出します。日付欄を押すと、見える場所の数が分かるカレンダーが開きます。':
      'Pick a date to see where Diamond Fuji (Pearl Fuji with ☾) is visible that day, as lines on the map and a list. Tap the date to open a calendar showing how many spots can see it each day.',
    '「場所を選ぶ」から、有名な地点・現在地・地図・地名検索で場所を選ぶと、見られるかどうかと、これから1年の見られる日を出します。☆ でお気に入りに登録できます。':
      'Choose a place (popular spots, your location, the map or a name search) to see whether it can be seen there and every date over the next year. Tap ☆ to save it as a favorite.',
    '一覧の日付や地点の「見え方」を押すと、その場所から見た富士山と太陽（月）の動き、当日の時間割、雲の予報、方角ガイド、レンズの目安が見られます。カレンダー登録もここから。':
      'Tap a date in the list or "View" on a spot to see Mt. Fuji and the sun (moon) from there, the day\'s timeline, cloud forecast, compass and lens guide. You can add it to your calendar here too.',
    'メニューの「近くで見られる日」で、現在地から ○ km 以内で見られる日を1年分まとめて探せます。ホーム画面に追加すると、電波のない山の上でも使えます。':
      'Menu → "Nearby dates" finds every date within a set distance of you for the next year. Add the app to your Home Screen to use it offline in the mountains.',
    '撮影記録': 'Photo log',
    '設定': 'Settings', 'ヘルプ': 'Help', '言語': 'Language',
    '1日1行・いちばん近い地点（赤字は日曜・祝日、青字は土曜）': 'One row per day, nearest spot (red = Sunday/holiday, blue = Saturday)',
    '新しい順。押すとその日の見え方を開きます。保存先はこのブラウザです。': 'Newest first. Tap to open that day\'s view. Saved in this browser.', '当日の時間割': "Day's timeline", '雲の予報': 'Cloud forecast', '前後の日のずれ': 'Nearby days',
    '撮影の目安（フルサイズ換算）': 'Lens guide (full-frame equivalent)',
    '見え方プレビュー': 'View preview', '近くで見られる日': 'Nearby dates', '現在地から近い順': 'Nearest first',
    '見通しの断面図とくわしい数値': 'Line-of-sight profile & details',
    '富士山まで': 'To Mt. Fuji', '方角': 'Direction', '山頂を見上げる角度': 'Angle up to the summit', '緯度・経度': 'Lat, Lon',
    '空が明るくなり始める': 'Sky starts to brighten', 'ブルーアワー': 'Blue hour', 'マジックアワー': 'Golden hour',
    '日の出（地平線）': 'Sunrise (horizon)', '日の入り（地平線）': 'Sunset (horizon)', '暗くなる': 'Dark', '着いておきたい時刻（45分前）': 'Arrive by (45 min before)',
    '16日先までの日に、雲の量の予報を表示します。': 'Cloud forecasts appear for dates within 16 days.',
    '予報を読み込んでいます…': 'Loading forecast…', '予報を取得できませんでした（電波のない所では表示されません）。': 'Could not load the forecast (not available offline).',
    '棒は雲の量。黄色＝晴れそう・灰色＝雲あり・濃い灰色＝くもり・☂＝雨かも': 'Bars show cloud cover. Yellow = clear, gray = some clouds, dark = cloudy, ☂ = rain likely',
    '棒は雲の量。黄色＝晴れそう・灰色＝雲あり・濃い灰色＝くもり・☂＝雨かも。逆さ富士は風 2 m/s 以下で映りやすくなります': 'Bars show cloud cover. Yellow = clear, gray = some clouds, dark = cloudy, ☂ = rain likely. Reflections are likely at wind ≤ 2 m/s',
    '今の富士山をライブカメラで見る：': 'Live cameras of Mt. Fuji:', '静岡県側（県の富士山ビュー）↗': 'Shizuoka side ↗', '山梨県側（富士五湖TV）↗': 'Yamanashi side (Fujigoko TV) ↗',
    'この地点の作例の写真を探す ↗': 'Find example photos of this spot ↗',
    '当日になると「見えた／見えなかった」とメモを残せます（メニューの「撮影記録」で一覧）。': 'On the day you can log whether you saw it and add notes (see Menu → Photo log).',
    'メモ（天気・場所の様子など）': 'Notes (weather, conditions…)',
    'スマホの向きで案内する': 'Use phone orientation', '正面が富士山頂です': 'The summit is straight ahead',
    'この端末では方位センサーが使えないようです。上を北として表示しています。': 'No compass sensor found. North is shown at the top.',
    'センサーの使用が許可されませんでした。': 'Sensor access was not allowed.',
    '方位はスマホのセンサーの目安です。金属や車の近くではずれることがあります。': 'The heading comes from your phone\'s sensor and may be off near metal or cars.',
    '現在地から': 'From your location', '現在地を調べています…': 'Finding your location…',
    'メニュー': 'Menu', '凡例': 'Legend', '天気の目安（16日先まで）': 'Weather (up to 16 days ahead)',
    '点線：手前の山で山頂が隠れる': 'Dotted: summit hidden by terrain', 'グレー：1年中見えない地域': 'Gray: never visible', '見られる地点': 'Spots',
    '★ お気に入り': '★ Favorites', '現在地': 'Your location', '富士山（点線の円は距離）': 'Mt. Fuji (circles show distance)',
    '背景地図': 'Base map', 'アプリとして使う': 'Use as an app', 'ホーム画面に追加': 'Add to Home Screen', 'このマップについて': 'About this map', '計算方法・データの出典など': 'Methods, data sources, etc.',
    '一度開いた後は、電波がない山の上でも日付の計算や見え方プレビューが使えます（背景の地図は一度見た範囲だけ）。': 'Once opened, date calculations and the view preview work offline in the mountains (base map only for areas already viewed).',
    'すでにアプリとして開いています。': 'Already running as an app.', 'ホーム画面に追加しました。': 'Added to Home Screen.',
    '日付を選ぶ': 'Choose a date', '見える場所の数（濃いほど多い）': 'Number of spots (darker = more)',
    '場所を選ぶ': 'Choose a place', '地名・住所・緯度,経度': 'Name, address, or lat,lon', '現在地を使う': 'Use your location', '今いる場所から見える日を調べます': 'Find dates visible from where you are',
    '地図で選ぶ': 'Pick on the map', '地図を動かして ＋ を合わせます': 'Move the map to put ＋ on the spot', '有名な地点': 'Popular spots',
    'この場所に決定': 'Use this place', '地点': 'Place', '検索条件': 'Search', '検索結果': 'Results',
    '今日から1年間': 'Next 12 months', '昼間や新月前後など、月が見えにくい日を除く': 'Hide days when the moon is hard to see (daytime, near new moon)',
    '住所を調べています…': 'Looking up address…', '住所を取得できませんでした': 'Address unavailable', '住所が見つかりません（海や湖の上など）': 'No address (over water, etc.)',
    'この場所から見える日を表示': 'Dates visible from here', 'この日に見える場所をすべて見る': 'All spots on this day',
    '富士山頂が見えません': 'The summit of Mt. Fuji is not visible', '手前の地形で山頂が隠れます': 'Terrain in front hides the summit',
    '山頂まで見通せます': 'Clear line of sight to the summit', '山頂がぎりぎり見えます': 'The summit is barely visible',
    '手前に山頂をさえぎる地形はありません。': 'No terrain blocks the summit.', '標高データの誤差や木・建物で見えないことがあります。': 'Elevation-data error, trees or buildings may block the view.',
    'お気に入りに登録': 'Save as favorite', '共有（リンクを送る）': 'Share (send a link)', 'リンクをコピーしました。': 'Link copied.',
    'このリンクをコピーしてください': 'Copy this link', '例：自宅の屋上': 'e.g. My rooftop', '名前': 'Name', '登録': 'Save',
    'お気に入りの見られる日を、まとめてカレンダーに登録（前日に通知）': 'Add all favorite dates to your calendar (reminder the day before)',
    'お気に入りで、これから1年に見られる日はありません': 'No favorite has a visible date in the next year',
    'カレンダーに登録': 'Add to calendar', '参考：地形がなければ見られる日': 'For reference: dates if terrain did not block',
    '計算中…': 'Calculating…', '計算中': 'Calculating', '検索中…': 'Searching…', '標高データを読み込み中…': 'Loading elevation data…',
    'このブラウザでは現在地を使えません。': 'This browser cannot use your location.', '現在地を取得できませんでした。': 'Could not get your location.',
    '位置情報の利用が許可されていません。ブラウザの設定で許可してください。': 'Location access is not allowed. Please allow it in your browser settings.',
    '現在地の表示をやめる': 'Stop showing my location', '現在地を表示': 'Show my location',
    'まだ記録はありません。見え方の画面の「撮影記録」から、行った日の結果とメモを残せます。': 'No entries yet. Use "Photo log" on the view screen to record results and notes on the day.',
    '（結果なし）': '(no result)', '○ 見えた': '○ Seen', '△ 少し見えた': '△ Partly seen',
    'ダイヤモンド富士（太陽）': 'Diamond Fuji (sun)', 'パール富士（月）': 'Pearl Fuji (moon)',
    '言語 / Language': 'Language',
    'お気に入りのお知らせ': 'Favorites reminder',
    // 地域の名前
    '朝霧・本栖（日の出）': 'Asagiri / Motosu (sunrise)', '身延・富士川（日の出）': 'Minobu / Fujikawa (sunrise)', '南アルプス（日の出）': 'Southern Alps (sunrise)',
    '南アルプス（パール富士のみ）': 'Southern Alps (Pearl Fuji only)', '中央アルプス・御嶽・恵那山（日の出）': 'Central Alps / Ontake / Ena (sunrise)', '中央アルプス（パール富士のみ）': 'Central Alps (Pearl Fuji only)',
    '三重・愛知（日の出）': 'Mie / Aichi (sunrise)', '三重・愛知（パール富士のみ）': 'Mie / Aichi (Pearl Fuji only)', '山中湖・道志（日の入り）': 'Yamanakako / Doshi (sunset)',
    '丹沢・秦野（日の入り）': 'Tanzawa / Hadano (sunset)', '高尾（日の入り）': 'Takao (sunset)', '東京の展望台（日の入り）': 'Tokyo observation decks (sunset)',
    '東京の公園・街（日の入り）': 'Tokyo parks & streets (sunset)', '箱根・湘南（日の入り）': 'Hakone / Shonan (sunset)', '平塚・大磯・足柄（日の入り）': 'Hiratsuka / Oiso / Ashigara (sunset)',
    '三浦半島（日の入り）': 'Miura Peninsula (sunset)', '川崎（日の入り）': 'Kawasaki (sunset)', '横浜（日の入り）': 'Yokohama (sunset)',
    '東京東部・埼玉・千葉北西（日の入り）': 'East Tokyo / Saitama / NW Chiba (sunset)', '千葉北東・茨城（日の入り）': 'NE Chiba / Ibaraki (sunset)',
    '埼玉・茨城（パール富士のみ）': 'Saitama / Ibaraki (Pearl Fuji only)', '千葉・房総（日の入り）': 'Chiba / Boso (sunset)',
    // 祝日
    '元日': "New Year's Day", '成人の日': 'Coming of Age Day', '建国記念の日': 'National Foundation Day', '天皇誕生日': "Emperor's Birthday", '春分の日': 'Vernal Equinox Day',
    '昭和の日': 'Showa Day', '憲法記念日': 'Constitution Day', 'みどりの日': 'Greenery Day', 'こどもの日': "Children's Day", '海の日': 'Marine Day', '山の日': 'Mountain Day',
    '敬老の日': 'Respect for the Aged Day', '秋分の日': 'Autumnal Equinox Day', 'スポーツの日': 'Sports Day', '文化の日': 'Culture Day', '勤労感謝の日': 'Labor Thanksgiving Day',
    '振替休日': 'Substitute holiday', '国民の休日': "Citizens' holiday",
  };

  // ---- 決まった形の文（数や名前が入る） ----
  const RULES = [
    [/見える場所 (\d+)か所/, (m, n) => `${n} spot${n > 1 ? 's' : ''}`], [/見える場所なし/, () => 'no spots'],
    [/・(夜|昼|薄明)$/, (m, w) => ` · ${w === '夜' ? 'night' : w === '昼' ? 'day' : 'twilight'}`],
    [/^これから1年で (\d+) 日$/, (m, n) => `${n} day${n > 1 ? 's' : ''} in the next year`],
    [/^(\d+) 件の記録（見えた (\d+) 回）$/, (m, n, k) => `${n} entr${n > 1 ? 'ies' : 'y'} (seen ${k})`],
    [/^(.+?)から富士山頂$/, (m, a) => `From ${a === '現在地' ? 'your location' : a} to the summit`],
    [/^(.+?) (\d+:\d\d) ごろ、(太陽|月)がこの方角の山頂に重なります$/, (m, d, t, b) => `${d} around ${t}: the ${b === '太陽' ? 'sun' : 'moon'} meets the summit in this direction`],
    [/^(\d+)か所で(ダイヤモンド富士|パール富士)が見られます$/, (m, n, b) => `${BODY[b]} is visible from ${n} spot${n > 1 ? 's' : ''}`],
    [/^(ダイヤモンド富士|パール富士)が見られます$/, (m, b) => `${BODY[b]} is visible here`],
    [/^富士山頂は見えますが、(ダイヤモンド富士|パール富士)は見られません$/, (m, b) => `Mt. Fuji is visible, but not ${BODY[b]}`],
    [/^この日は(ダイヤモンド富士|パール富士)が見られません$/, (m, b) => `${BODY[b]} is not visible anywhere on this day`],
    [/^(日の出|日の入り|月の出|月の入り)の(ダイヤモンド富士|パール富士)$/, (m, e, b) => `${BODY[b]} at ${EV[e]}`],
    [/^(日の出|日の入り|月の出|月の入り)（富士山の(西|東)側）$/, (m, e, d) => `${cap(EV[e])} (${d === '西' ? 'west' : 'east'} of Mt. Fuji)`],
    [/^見える場所（(時刻順|近い順)）$/, (m, o) => `Spots (${o === '時刻順' ? 'by time' : 'nearest first'})`],
    [/^いちばん近い地点（(.+?)へ）$/, (m, d) => `Nearest point (to the ${dir(d)})`],
    [/^今いる場所のすぐ近く$/, () => 'Right where you are'], [/^すぐ近く$/, () => 'Very close'],
    [/いちばん視線に近い山（●）でも、視線より約 ([\d,]+) m 下です。/, (m, h) => `Even the closest ridge (●) is about ${h} m below the line of sight. `],
    [/●の山（富士山から ([\d.]+) km の地点（標高 ([\d,]+) m））が、山頂への視線より約 ([\d,]+) m 高く、山頂を隠します。地図の赤い点の場所です。/, (m, k, z, h) => `The ridge (●) ${k} km from Mt. Fuji (elev. ${z} m) rises about ${h} m above the line of sight and hides the summit (red dot on the map).`],
    [/^ここで隠れる：標高 ([\d,]+) m$/, (m, z) => `Blocked here: elev. ${z} m`],
    [/^これから1年で (\d+) 日。近い地点を表示します（赤字は日曜・祝日、青字は土曜）。$/, (m, n) => `${n} days in the next year, showing the nearest spot (red = Sunday/holiday, blue = Saturday).`],
    [/^(.+?)から (\d+) km 以内の (\d+) 地点と(.+?)そのものを調べています…$/, (m, a, r, n) => `Checking ${n} spots within ${r} km and the place itself…`],
    [/^(.+?)から (\d+) km 以内の地点では、これから1年に(ダイヤモンド富士|パール富士)は見られません。距離を広げてみてください。$/, (m, a, r, b) => `No ${BODY[b]} within ${r} km in the next year. Try a larger distance.`],
    [/^(\d+) 件（新しい順）。押すとその日の見え方を開きます。保存先はこのブラウザです。$/, (m, n) => `${n} entr${n > 1 ? 'ies' : 'y'} (newest first). Tap to open that day's view. Saved in this browser.`],
    [/^撮影記録 (\d+) 回（見えた (\d+) 回）$/, (m, n, k) => `Photo log: ${n} visit${n > 1 ? 's' : ''} (seen ${k})`],
    [/^(.+?)に映る逆さ富士も狙える地点です。16日以内なら風の予報から映りやすさを出します。$/, (m, l) => `You can also catch Fuji reflected in ${l} here. Within 16 days, the wind forecast shows how likely it is.`],
    [/逆さ富士（(.+?)）：/, (m, l) => `Reflection (${l}): `],
    [/（(\d+:\d\d)ごろの風 ([\d.]+) m\/s）/, (m, t, w) => ` (wind around ${t}: ${w} m/s)`],
    [/^(.+?)から富士山頂$/, (m, a) => `From ${a === '現在地' ? 'your location' : a} to the summit`],
    [/^(右|左)へ (\d+)°$/, (m, d, n) => `Turn ${d === '右' ? 'right' : 'left'} ${n}°`],
    [/^(.+?)（北から (\d+)°）$/, (m, d, n) => `${dir(d)} (${n}° from north)`],
    [/^(北北東|東北東|東南東|南南東|南南西|西南西|西北西|北北西|北東|南東|南西|北西|北|東|南|西)（([\d.]+)°）$/, (m, d, n) => `${dir(d)} (${n}°)`],
    [/ごろ、(太陽|月)がこの方角の山頂に重なります。/, (m, b) => ` — the ${b === '太陽' ? 'sun' : 'moon'} meets the summit in this direction. `],
    [/^(.+?)から$/, (m, a) => `From ${a}`],
    [/ほか(\d+)か所/, (m, n) => `+${n} more`],
    [/(\d+)か所/g, (m, n) => `${n} spot${n > 1 ? 's' : ''}`],
    [/山頂より(太陽|月)([\d.]+)個分(上|下)/, (m, b, n, d) => `${n} ${b === '太陽' ? 'sun' : 'moon'} widths ${d === '上' ? 'above' : 'below'} the summit`],
    [/(\d+) km 先/, (m, n) => `${n} km away`],
    [/^(左|右)に([\d.]+)個$/, (m, d, n) => `${d === '左' ? 'Left' : 'Right'} ${n}`],
    [/（(\d+)分前）/, (m, n) => ` (${n} min before)`], [/（(\d+)分後）/, (m, n) => ` (${n} min after)`], [/（ちょうど）/, () => ' (exact)'],
    [/(\d+:\d\d) ごろ/g, (m, t) => `around ${t}`],
    [/富士山から ([\d,.]+) km/g, (m, n) => `${n} km from Mt. Fuji`],
    [/地面の高さ ([\d,]+) m/g, (m, n) => `ground ${n} m`],
    [/見上げる角度 ([\d.]+)°/g, (m, n) => `elevation ${n}°`],
    [/^富士山 (\d+) km$/, (m, n) => `Mt. Fuji ${n} km`],
    [/^富士山 剣ヶ峰 3,776 m$/, () => 'Mt. Fuji (Kengamine) 3,776 m'],
    [/次・あと\s?(\d+)\s?日/, (m, n) => `Next · in ${n} days`], [/次・今日/, () => 'Next · today'], [/次・明日/, () => 'Next · tomorrow'],
    [/あと\s?(\d+)\s?日/g, (m, n) => `in ${n} days`],
    [/月齢 ([\d.]+)/g, (m, n) => `moon age ${n}`],
    [/^(\d{4})年・今日$/, (m, y) => `${y} · today`],
    [/(\d{4})年(\d+)月(\d+)日（([日月火水木金土])(・祝)?）/g, (m, y, mo, d, w, h) => `${wd(w)}, ${MS[mo - 1]} ${d}, ${y}${h ? ' (holiday)' : ''}`],
    [/(\d+)月(\d+)日（([日月火水木金土])(・祝)?）/g, (m, mo, d, w, h) => `${wd(w)}, ${MS[mo - 1]} ${d}${h ? ' (holiday)' : ''}`],
    [/^（([日月火水木金土])(・祝)?）$/, (m, w, h) => `\uE002(${wd(w)}${h ? ', holiday' : ''})`],
    [/(\d{4})年(\d+)月(\d+)日/g, (m, y, mo, d) => `${MS[mo - 1]} ${d}, ${y}`],
    [/(\d{4})年(\d+)月/g, (m, y, mo) => `${MON[mo - 1]} ${y}`],
    [/(\d+)月(\d+)日/g, (m, mo, d) => `${MS[mo - 1]} ${d}`],
    [/^(\d{4})年$/, (m, y) => y + '\uE002'], [/^(\d+)時$/, (m, h) => `${h}:00`],
    [/(\d+)倍/g, (m, n) => `${n}×`],
    [/見える場所 (\d+)か所/, (m, n) => `${n} spots`], [/見える場所なし/, () => 'no spots'],
  ];

  // ---- 文の一部を置き換える（長いものから） ----
  const PHR = Object.entries({
    'ダイヤモンド富士': 'Diamond Fuji', 'パール富士': 'Pearl Fuji', '逆さ富士': 'reflection',
    '方位はスマホのセンサーの目安です。金属や車の近くではずれることがあります。': 'The heading comes from your phone\'s sensor and may be off near metal or cars.',
    'このページでは背景地図を読み込めません。': 'Base map tiles cannot load on this page. ', 'GitHub Pages などで開くと表示されます。': 'They appear when opened from GitHub Pages.',
    'ここへの道順をGoogleマップで見る': 'Directions in Google Maps', 'Googleマップで見る': 'Open in Google Maps', 'ここへの道順': 'Directions', '作例の写真を探す': 'Find example photos', '新しいタブ': 'new tab',
    '見え方を見る': 'Open view', '前の日': 'Previous day', '次の日': 'Next day', '前の月': 'Previous month', '次の月': 'Next month', '基準': 'From', '天体': 'Sun or moon',
    '拡大': 'Zoom', '日を選ぶ': 'Choose a day', '時刻': 'Time', '結果': 'Result', '距離': 'Distance', '調べ方': 'Mode', '見通しの断面図': 'Line-of-sight profile',
    '富士山と太陽の見え方': 'View of Mt. Fuji and the sun', '富士山の方角': 'Direction to Mt. Fuji', '場所（地名・住所・緯度,経度）': 'Place (name, address, lat,lon)',
    '日付：': 'Date: ', 'カレンダーで選ぶ': 'choose in calendar', '地点：': 'Place: ', '（変更する）': '(change)',
    '日の出': 'Sunrise', '日の入り': 'Sunset', '月の出': 'Moonrise', '月の入り': 'Moonset',
    '山頂に重なる': 'on the summit', '山頂をかすめる': 'grazes the summit', 'ほぼ水平': 'nearly level',
    '地図の緑の点': 'green dot on map', '富士山頂': 'the summit', '富士山まで': 'to Mt. Fuji', '富士山': 'Mt. Fuji',
    '見えなかった': 'not seen', '見えた': 'seen', '少し見えた': 'partly seen',
    '昼間で見えにくい': 'daytime, hard to see', '新月に近く、見えません': 'near new moon, not visible',
    '月が見えにくい': 'moon hard to see', '回は除いています。': ' hidden.',
    '晴れそう': 'Clear', '雲あり': 'Some clouds', 'くもり': 'Cloudy', '雨かも': 'Rain likely',
    '共有された地点': 'Shared place', '地図で選んだ地点': 'Point on map', '選んだ地点': 'Chosen place', '近くの見える地点': 'Nearby point',
    '現在地': 'your location', '標高': 'elev.', '前日に通知': 'reminder the day before',
    '月齢': 'moon age', '輝面': 'lit',
  }).sort((a, b) => b[0].length - a[0].length);

  const PUNCT = [[/・/g, ' · '], [/、/g, ', '], [/。/g, '. '], [/（/g, ' ('], [/）/g, ')'], [/：/g, ': '], [/〜/g, '–'], [/「/g, '"'], [/」/g, '"'], [/？/g, '?'], [/！/g, '!'], [/　/g, ' '], [/ {2,}/g, ' ']];
  const JP = /[ぁ-んァ-ヶ一-龠々]/;

  // 地点名・お気に入りの名前は訳さない（いったん記号に置き換えて、最後に戻す）
  let names = [], namesAt = 0;
  function nameList() {
    if (Date.now() - namesAt < 3000) return names;
    namesAt = Date.now();
    const set = new Set(window.FUJI_NAMES || []);
    try { for (const f of JSON.parse(localStorage.getItem('diamond-fuji-favs') || '[]')) if (f?.name) set.add(f.name) } catch (e) {}
    names = [...set].filter(n => n && !EXACT[n]).sort((a, b) => b.length - a.length);
    return names;
  }

  const cache = new Map();
  function tr(src) {
    if (!src || !JP.test(src)) return src;
    const lead = src.match(/^\s*/)[0], trail = src.match(/\s*$/)[0], s0 = src.trim();
    if (cache.has(s0)) return lead + cache.get(s0) + trail;
    let s = s0;
    if (EXACT[s] != null) { cache.set(s0, EXACT[s]); return lead + EXACT[s] + trail }
    const keep = [];
    for (const n of nameList()) if (s.includes(n)) s = s.split(n).join(`\uE000${keep.push(n) - 1}\uE001`);
    const back = t => t.replace(/\uE000(\d+)\uE001/g, (m, i) => keep[+i]);
    if (EXACT[s] != null) s = EXACT[s];
    else {
      for (const [re, f] of RULES) s = s.replace(re, (...a) => f(...a));
      if (JP.test(s.replace(/\uE000\d+\uE001/g, ''))) for (const [j, e] of PHR) if (s.includes(j)) s = s.split(j).join(e);
      for (const [re, r] of PUNCT) s = s.replace(re, r);
      s = s.replace(/((?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) \d+(?:, \d{4})?)(?=[A-Za-z])/g, '$1 ');
      s = s.replace(/\(\s+/g, '(').replace(/\s+\)/g, ')').replace(/ \./g, '.').trim();
    }
    s = back(s).replace(/\uE002/g, ' ');
    if (cache.size > 3000) cache.clear();
    cache.set(s0, s);
    return lead + s + trail;
  }
  window.trEn = tr;


  // 「このマップについて」は、英語の文章で丸ごと置き換える
  window.FUJI_INFO_EN = () => {
    const d = document.getElementById('info'); if (!d) return;
    const h = d.querySelector('.dh'); d.setAttribute('data-noi18n', '');
    d.innerHTML = '';
    h.querySelector('h2').textContent = 'About this map'; h.querySelector('.x').setAttribute('aria-label', 'Close');
    d.append(h);
    d.insertAdjacentHTML('beforeend', `<h3>Methods</h3>
<p>The sun's position uses a simplified astronomical formula and the moon's uses Schlyter's method with the main perturbation terms, including parallax from the observer, the earth's curvature and atmospheric refraction. Accuracy is about ±1 day and a few minutes for the sun, and a few minutes for the moon. Blocking by terrain is judged from GSI elevation tiles resampled to about 300 m (about 1 km beyond 120 km from Mt. Fuji). Small ridges, trees, buildings and weather are not considered. Mt. Fuji itself (within 10 km of the summit) is excluded, and the summit is Kengamine (3,776 m). The moon moves several degrees a day, so a place does not see Pearl Fuji every month. Days when it passes within 1° of the summit are also listed.</p>
<h3>Weather</h3>
<p>The ☀⛅☁☂ marks are estimates from forecast cloud cover and precipitation probability at your spot and at Mt. Fuji (Open-Meteo, up to 16 days ahead).</p>
<h3>View preview</h3>
<p>The mountain shape is computed from GSI elevation data; trees and buildings in front are not included. Focal lengths are full-frame (35 mm) values; use about 2/3 for APS-C and 1/2 for Micro Four Thirds.</p>
<h3>Gray areas</h3>
<p>Gray areas on the map are where the sun or moon never meets the summit during the year (for Pearl Fuji, within the moon's range): either the sun/moon never comes in the direction of the summit, or terrain hides it. A 1 km square is left clear if any point in it can see it. Places farther than 250 km from Mt. Fuji are not checked.</p>
<h3>Data sources</h3>
<p>Weather: <a href="https://open-meteo.com/">Open-Meteo</a> forecasts (up to 16 days; the coordinates of your spot and Mt. Fuji are sent).</p>
<p>Base map: <a href="https://maps.gsi.go.jp/development/ichiran.html">GSI tiles</a> (Geospatial Information Authority of Japan). Elevation: GSI elevation tiles. Boundaries: simplified from <a href="https://github.com/dataofjapan/land">dataofjapan/land</a> (Global Map Japan, GSI). Spot coordinates and elevations: GSI place-name search and elevation API (mountain summits and lake centers, slightly off from where you would stand). Addresses: GSI reverse geocoder. Spot names, addresses and map labels are shown in Japanese.</p>`);
  };

  const ATTR = ['placeholder', 'aria-label', 'title', 'alt'];
  function walk(root) {
    if (root.nodeType === 3) { const v = tr(root.nodeValue); if (v !== root.nodeValue) root.nodeValue = v; return }
    if (root.nodeType !== 1 && root.nodeType !== 11) return;
    if (root.nodeType === 1) {
      if (root.closest?.('[data-noi18n]')) return;
      for (const a of ATTR) { const v = root.getAttribute?.(a); if (v && JP.test(v)) { const t = tr(v); if (t !== v) root.setAttribute(a, t) } }
      if (root.tagName === 'SCRIPT' || root.tagName === 'STYLE') return;
    }
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
    let n;
    while ((n = w.nextNode())) {
      if (n.nodeType === 3) { if (JP.test(n.nodeValue) && !n.parentElement?.closest('script,style,[data-noi18n],.leaflet-tile-pane')) { const v = tr(n.nodeValue); if (v !== n.nodeValue) n.nodeValue = v } }
      else for (const a of ATTR) { const v = n.getAttribute(a); if (v && JP.test(v)) { const t = tr(v); if (t !== v) n.setAttribute(a, t) } }
    }
  }
  const mo = new MutationObserver(ms => {
    for (const m of ms) {
      if (m.type === 'characterData') walk(m.target);
      else if (m.type === 'attributes') { const v = m.target.getAttribute(m.attributeName); if (v && JP.test(v)) { const t = tr(v); if (t !== v) m.target.setAttribute(m.attributeName, t) } }
      else m.addedNodes.forEach(walk);
    }
  });
  const start = () => {
    document.title = 'Diamond Fuji & Pearl Fuji Map';
    window.FUJI_INFO_EN && window.FUJI_INFO_EN();
    walk(document.body);
    mo.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTR });
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
