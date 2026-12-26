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
  const pl = (n, one, many = one + 's') => `${n} ${+n === 1 ? one : many}`;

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
    'ダイヤモンド富士・パール富士': 'Diamond Fuji & Pearl Fuji', 'まもなく': 'Soon', 'リンクをコピーしました。LINE やメールに貼り付けて送れます': 'Link copied. Paste it into a message or email.',
    'Google カレンダーに登録': 'Add to Google Calendar', 'その他のカレンダー（.ics ファイル）': 'Other calendars (.ics file)',
    '📅 カレンダーに登録': '📅 Add to calendar', 'やめる': 'Cancel', '前日の19時と30分前': '7 pm the day before and 30 minutes before',
    '「その他のカレンダー」では、': 'With "Other calendars", reminders are set for ',
    'に通知が出るようにして登録します。Google カレンダーでは、お使いのカレンダーの通知の設定（ふつうは30分前）になります。': '. Google Calendar uses your own reminder setting (usually 30 minutes before).',
    '📷 写真を追加': '📷 Add photos', '保存しています…': 'Saving…', '写真を見る': 'View photo', '前の写真': 'Previous photo', '次の写真': 'Next photo',
    '保存': 'Save', '削除': 'Delete', 'もう一度押すと削除': 'Tap again to delete', '写真': 'Photo',
    'バックアップ・機種変更': 'Backup & moving devices', '⬇ 書き出す': '⬇ Export', '⬆ 読み込む': '⬆ Import',
    '撮影記録・写真・お気に入りを1つのファイル（.zip）に書き出し、別の端末やブラウザで読み込めます。読み込むと、今の記録に足します（同じものは飛ばします）。': 'Export your photo log, photos and favorites to one file (.zip) and import it on another device or browser. Importing adds to what you have (duplicates are skipped).',
    '書き出しています…': 'Exporting…', '読み込んでいます…': 'Importing…', '書き出せませんでした': 'Export failed',
    '読み込めませんでした（このマップで書き出した .zip を選んでください）': 'Import failed (choose a .zip exported from this map)',
    '一覧': 'List', 'まとめ': 'Summary', '表示': 'View', '天体別': 'Sun / moon', '地点別': 'By place', '月別': 'By month',
    '写真の撮影時刻と計算の時刻': 'Photo time vs. calculated time', '写真を調べています…': 'Checking photos…', '月ごとの記録の数': 'Entries per month',
    '撮影時刻の分かる写真（計算の時刻の前後2時間）がまだありません。': 'No photos with a capture time (within 2 hours of the calculated time) yet.',
    '日付・地点': 'Date / place', '計算': 'Calc.', '撮影': 'Photo', '差': 'Diff.',
    '次に見える日を計算しています…': 'Finding the next date…', '手前の地形で山頂が隠れるため、見られません': 'Not visible: terrain hides the summit', 'これから1年は見られません': 'Not visible in the coming year',
    '次にここで見られる日': 'Next date here', 'これから1年は、ここでは見られません': 'Not visible here in the coming year',
    '有名な地点ごとの見られる日（一覧）': 'Dates for well-known spots (list)',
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
    '🔔 お気に入りの見られる日を、まとめてカレンダーに登録（前日に通知）': '🔔 Add all favorite dates to your calendar (reminder the day before)',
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
    [/^(日の出|日の入り|月の出|月の入り) (\d+:\d\d)ごろ、(太陽|月)の中心が富士山頂に重なります。$/, (m, e, t, b) => `${cap(EV[e])} around ${t}: the center of the ${b === '太陽' ? 'sun' : 'moon'} meets the summit of Mt. Fuji.`],
    [/^場所：(.+)$/, (m, a) => `Location: ${a}`],
    [/^(.+?)から見る(ダイヤモンド富士|パール富士)$/, (m, a, b) => `${BODY[b]} from ${a === 'この場所' ? 'this place' : a}`],
    [/^(.+?)に(ダイヤモンド富士|パール富士)が見える場所$/, (m, d, b) => `Where to see ${BODY[b]} on ${d}`],
    [/^(ダイヤモンド富士|パール富士)マップ$/, (m, b) => `${BODY[b]} Map`],
    [/^(\d+) 枚の写真を読み込めませんでした（この端末で開けない形式の可能性があります）$/, (m, n) => `Could not read ${n} photo${n > 1 ? 's' : ''} (the format may not be supported on this device)`],
    [/^写真 (\d+) 枚$/, (m, n) => `${n} photo${n > 1 ? 's' : ''}`],
    [/^(\d+) \/ (\d+)・撮影 (\d+:\d\d)（計算の時刻ちょうど）$/, (m, a, b, t) => `${a} / ${b} · taken ${t} (exactly the calculated time)`],
    [/^(\d+) \/ (\d+)・撮影 (\d+:\d\d)（計算の(\d+)分(前|後)）$/, (m, a, b, t, n, d) => `${a} / ${b} · taken ${t} (${n} min ${d === '前' ? 'before' : 'after'} the calculated time)`],
    [/^(\d+) \/ (\d+)・撮影 (\d+:\d\d)$/, (m, a, b, t) => `${a} / ${b} · taken ${t}`],
    [/^(\d+) 件の記録・(\d+) 枚の写真・(\d+) 件のお気に入りを書き出しました（([\d.]+) MB）$/, (m, a, b, c, mb) => `Exported ${pl(a, 'entry', 'entries')}, ${pl(b, 'photo')} and ${pl(c, 'favorite')} (${mb} MB)`],
    [/^(\d+) 件の記録・(\d+) 枚の写真・(\d+) 件のお気に入りを読み込みました（同じものは飛ばしました）$/, (m, a, b, c) => `Imported ${pl(a, 'entry', 'entries')}, ${pl(b, 'photo')} and ${pl(c, 'favorite')} (duplicates skipped)`],
    [/^見えた (\d+) 回・少し (\d+) 回・見えなかった (\d+) 回$/, (m, a, b, c) => `Seen ${a} · partly ${b} · not seen ${c}`],
    [/^(\d+) 回のうち、結果を付けた (\d+) 回の (\d+)% で見えました$/, (m, n, d, p) => `Of ${pl(n, 'visit')}, seen in ${p}% of the ${d} with a result`],
    [/^(\d+) 回のうち、まだ結果を付けていません$/, (m, n) => `${pl(n, 'visit')}, no results yet`],
    [/^(\d+) 回$/, (m, n) => pl(n, 'visit')],
    [/^最後：(.+)$/, (m, d) => `Last: ${d}`],
    [/^(\d{1,2})月$/, (m, n) => MS[n - 1] || m],
    [/^([+−])(\d+)分$/, (m, sg, n) => `${sg}${n} min`],
    [/^(\d+) 回の平均：計算の時刻ちょうど（カメラの時計のずれも含みます）$/, (m, n) => `Average of ${n}: exactly the calculated time (includes camera clock error)`],
    [/^(\d+) 回の平均：計算の([\d.]+)分(前|後)（カメラの時計のずれも含みます）$/, (m, n, v, d) => `Average of ${n}: ${v} min ${d === '前' ? 'before' : 'after'} the calculated time (includes camera clock error)`],
    [/^★ お気に入り（(\d+)）$/, (m, n) => `★ Favorites (${n})`],
    [/^あと (\d+) 日$/, (m, n) => `in ${pl(n, 'day')}`],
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
    [/(\d{4})年(\d+)月(\d+)日（([日月火水木金土])(・祝)?）/g, (m, y, mo, d, w, h, o, str) => `${wd(w)}, ${MS[mo - 1]} ${d}, ${y}${h ? ' (holiday)' : ''}` + (/\w/.test(str[o + m.length] || '') ? ' ' : '')],
    [/(\d+)月(\d+)日（([日月火水木金土])(・祝)?）/g, (m, mo, d, w, h, o, str) => `${wd(w)}, ${MS[mo - 1]} ${d}${h ? ' (holiday)' : ''}` + (/\w/.test(str[o + m.length] || '') ? ' ' : '')],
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

  // 有名な地点の英語名（ローマ字）。見出しでは日本語も添える
  const NAMES_EN = {"田貫湖（湖の中心）": "Lake Tanuki (center)", "長者ヶ岳": "Mt. Chojagatake", "天子ヶ岳": "Mt. Tenshigatake", "毛無山": "Mt. Kenashi", "雨ヶ岳": "Mt. Amagatake", "竜ヶ岳": "Mt. Ryugatake", "本栖湖（湖の中心）": "Lake Motosu (center)", "道の駅 朝霧高原": "Michi-no-Eki Asagiri Kogen", "七面山": "Mt. Shichimen", "身延山": "Mt. Minobu", "高下（富士川町）": "Kooge (Fujikawa)", "塩見岳": "Mt. Shiomi", "三伏峠小屋": "Sanpuku Pass Hut", "悪沢岳（荒川東岳）": "Mt. Warusawa (Arakawa-Higashidake)", "千枚小屋": "Senmai Hut", "荒川小屋": "Arakawa Hut", "赤石岳": "Mt. Akaishi", "赤石岳避難小屋": "Akaishi Emergency Hut", "笊ヶ岳": "Mt. Zarugatake", "聖岳": "Mt. Hijiri", "聖平小屋": "Hijiridaira Hut", "光岳": "Mt. Tekari", "北岳山荘": "Kitadake Sanso Hut", "間ノ岳": "Mt. Ainodake", "農鳥小屋": "Notori Hut", "農鳥岳": "Mt. Notori", "御嶽山 剣ヶ峰": "Mt. Ontake (Kengamine)", "千畳敷（駒ヶ岳ロープウェイ）": "Senjojiki (Komagatake Ropeway)", "宝剣山荘": "Hoken Sanso Hut", "檜尾岳": "Mt. Hinokio", "熊沢岳": "Mt. Kumazawa", "空木岳": "Mt. Utsugi", "南駒ヶ岳": "Mt. Minami-Komagatake", "恵那山": "Mt. Ena", "木曽駒ヶ岳": "Mt. Kiso-Komagatake", "御在所岳（三重）": "Mt. Gozaisho (Mie)", "二見浦 夫婦岩（伊勢）": "Meoto Iwa, Futami (Ise)", "本宮山（愛知）": "Mt. Hongu (Aichi)", "朝熊山 展望台（伊勢）": "Mt. Asama Observatory (Ise)", "石巻山（豊橋）": "Mt. Ishimaki (Toyohashi)", "山中湖（湖の中心）": "Lake Yamanaka (center)", "石割山": "Mt. Ishiwari", "二十曲峠": "Nijumagari Pass", "三国山": "Mt. Mikuni", "塔ノ岳": "Mt. Tonodake", "丹沢山": "Mt. Tanzawa", "蛭ヶ岳": "Mt. Hirugatake", "鍋割山": "Mt. Nabewari", "大山": "Mt. Oyama", "檜洞丸": "Mt. Hinokiboramaru", "大室山": "Mt. Omuro", "弘法山（秦野）": "Mt. Kobo (Hadano)", "三ノ塔": "Mt. Sannoto", "権現山（丹沢）": "Mt. Gongen (Tanzawa)", "畦ヶ丸": "Mt. Azegamaru", "菰釣山": "Mt. Komotsuri", "不老山": "Mt. Furo", "大野山（山北）": "Mt. Ono (Yamakita)", "座間谷戸山公園": "Zama Yatoyama Park", "高尾山 山頂": "Mt. Takao Summit", "峰山（藤野）": "Mt. Mine (Fujino)", "東京都庁 展望室": "Tokyo Metropolitan Gov. Bldg. Observatory", "スカイツリー 天望回廊": "Tokyo Skytree Tembo Galleria", "東京タワー 展望台": "Tokyo Tower Observatory", "サンシャイン60 展望台": "Sunshine 60 Observatory", "六本木ヒルズ 東京シティビュー": "Roppongi Hills Tokyo City View", "麻布台ヒルズ 展望台": "Azabudai Hills Observatory", "ニュウマン高輪 ルフトバウム（28階）": "NEWoMan Takanawa LUFTBAUM (28F)", "渋谷スカイ": "Shibuya Sky", "丸ビル 35階": "Marunouchi Bldg. 35F", "恵比寿ガーデンプレイス 展望台": "Yebisu Garden Place Observatory", "文京シビックセンター 展望台": "Bunkyo Civic Center Observatory", "練馬区役所 展望ロビー": "Nerima City Office Observation Lobby", "スカイキャロット 展望ロビー（三軒茶屋）": "Carrot Tower Observation Lobby (Sangenjaya)", "フジテレビ はちたま（お台場）": "Fuji TV Hachitama (Odaiba)", "テレコムセンター 展望室（お台場）": "Telecom Center Observatory (Odaiba)", "スカイツリー イーストタワー": "Tokyo Skytree East Tower", "タワーホール船堀 展望台": "Tower Hall Funabori Observatory", "豊洲ぐるり公園": "Toyosu Gururi Park", "若洲海浜公園": "Wakasu Seaside Park", "羽田空港 第1ターミナル 展望デッキ": "Haneda Airport T1 Observation Deck", "二子玉川公園": "Futako Tamagawa Park", "多摩川浅間神社 見晴台": "Tamagawa Sengen Shrine Lookout", "自由が丘 デュ アオーネ 屋上": "Jiyugaoka Du Aone Rooftop", "経堂コルティ 屋上庭園": "Kyodo Corty Rooftop Garden", "葛西臨海公園": "Kasai Rinkai Park", "夢の島公園": "Yumenoshima Park", "お台場海浜公園": "Odaiba Seaside Park", "晴海ふ頭公園": "Harumi Futo Park", "城南島海浜公園": "Jonanjima Seaside Park", "浅間山公園（府中）": "Sengenyama Park (Fuchu)", "多摩川台公園": "Tamagawadai Park", "桜ヶ丘公園 ゆうひの丘（多摩）": "Sakuragaoka Park Yuhi-no-Oka (Tama)", "小山田緑地 みはらし広場（町田）": "Oyamada Ryokuchi Miharashi Hill (Machida)", "光町もみじ公園（国分寺）": "Hikari-cho Momiji Park (Kokubunji)", "成城 不動橋（世田谷）": "Seijo Fudo Bridge (Setagaya)", "薬師池公園（町田）": "Yakushiike Park (Machida)", "金時山": "Mt. Kintoki", "江の島": "Enoshima", "稲村ヶ崎": "Inamuragasaki", "明神ヶ岳": "Mt. Myojingatake", "吾妻山公園（二宮）": "Azumayama Park (Ninomiya)", "照ヶ崎（大磯）": "Terugasaki (Oiso)", "茅ヶ崎 サザンビーチ": "Chigasaki Southern Beach", "由比ヶ浜": "Yuigahama Beach", "湘南平": "Shonandaira", "高麗山": "Mt. Koma (Komayama)", "片瀬東浜": "Katase Higashihama Beach", "七里ヶ浜": "Shichirigahama Beach", "材木座海岸": "Zaimokuza Beach", "湘南海岸公園（藤沢）": "Shonan Kaigan Park (Fujisawa)", "茅ヶ崎 ヘッドランド": "Chigasaki Headland", "茅ヶ崎里山公園": "Chigasaki Satoyama Park", "浄明寺緑地（鎌倉）": "Jomyoji Ryokuchi (Kamakura)", "平塚海岸": "Hiratsuka Beach", "湘南銀河大橋（平塚）": "Shonan Ginga Bridge (Hiratsuka)", "大磯城山公園": "Oiso Shiroyama Park", "中井中央公園": "Nakai Chuo Park", "西平畑公園（松田）": "Nishihirabatake Park (Matsuda)", "逗子海岸": "Zushi Beach", "森戸海岸（葉山）": "Morito Beach (Hayama)", "秋谷（横須賀）": "Akiya (Yokosuka)", "大楠山": "Mt. Ogusu", "城ヶ島": "Jogashima", "長者ヶ崎": "Chojagasaki", "鷹取山（横須賀）": "Mt. Takatori (Yokosuka)", "衣笠山公園": "Kinugasayama Park", "ソレイユの丘（横須賀）": "Soleil Hill (Yokosuka)", "武山 見晴台（横須賀）": "Takeyama Lookout (Yokosuka)", "三ヶ岡山（葉山）": "Mt. Sangagaoka (Hayama)", "湘南国際村（葉山）": "Shonan Village (Hayama)", "川崎マリエン 展望室": "Kawasaki Marien Observation Room", "東扇島東公園": "Higashi-Ogishima East Park", "川崎市役所 展望ロビー": "Kawasaki City Hall Observation Lobby", "等々力緑地": "Todoroki Ryokuchi", "宿河原堰（多摩川）": "Shukugawara Weir (Tama River)", "王禅寺ふるさと公園": "Ozenji Furusato Park", "生田緑地": "Ikuta Ryokuchi", "横浜ランドマークタワー": "Yokohama Landmark Tower", "横浜マリンタワー": "Yokohama Marine Tower", "横浜ベイブリッジ スカイウォーク": "Yokohama Bay Bridge Sky Walk", "大黒ふ頭西緑地": "Daikoku Futo West Park", "港の見える丘公園": "Harbor View Park", "大さん橋": "Osanbashi Pier", "野毛山公園": "Nogeyama Park", "野島公園": "Nojima Park", "海の公園": "Umi-no-Koen Park", "臨港パーク": "Rinko Park", "三ツ池公園": "Mitsuike Park", "本牧山頂公園": "Honmoku Sancho Park", "鶴見川多目的遊水地（新横浜）": "Tsurumi River Basin (Shin-Yokohama)", "大黒大橋（鶴見区）": "Daikoku Bridge (Tsurumi)", "瀬上市民の森（栄区）": "Segami Citizens' Forest (Sakae)", "日野中央二丁目公園（港南区）": "Hino Chuo 2-chome Park (Konan)", "日野公園墓地（港南区）": "Hino Park Cemetery (Konan)", "鍛冶ヶ谷南公園（港南区）": "Kajigaya Minami Park (Konan)", "芹が谷一丁目公園（港南区）": "Serigaya 1-chome Park (Konan)", "下永谷市民の森（港南区）": "Shimonagaya Citizens' Forest (Konan)", "円海山（港南区）": "Mt. Enkai (Konan)", "俣野公園（戸塚区）": "Matano Park (Totsuka)", "平戸みはらし公園（戸塚区）": "Hirado Miharashi Park (Totsuka)", "八幡山（戸塚区吉田町）": "Mt. Hachiman (Totsuka)", "鴨池大橋（緑区）": "Kamoike Bridge (Midori)", "川和富士公園（都筑区）": "Kawawa Fuji Park (Tsuzuki)", "荒川運動公園（川口）": "Arakawa Sports Park (Kawaguchi)", "戸田橋（荒川）": "Toda Bridge (Arakawa River)", "都市農業公園（足立）": "Urban Agriculture Park (Adachi)", "小菅西公園（葛飾）": "Kosuge Nishi Park (Katsushika)", "戸定が丘歴史公園（松戸）": "Tojo-ga-oka Historical Park (Matsudo)", "古利根沼（我孫子）": "Kotone Pond (Abiko)", "玉葉橋（野田）": "Gyokuyo Bridge (Noda)", "成田山公園": "Naritasan Park", "昭和の森（千葉）": "Showa-no-Mori (Chiba)", "片貝海岸（九十九里）": "Katakai Beach (Kujukuri)", "一宮海岸": "Ichinomiya Beach", "屏風ヶ浦（銚子）": "Byobugaura Cliffs (Choshi)", "犬吠埼（銚子）": "Cape Inubo (Choshi)", "牛久沼": "Lake Ushiku", "霞ヶ浦総合公園（土浦）": "Kasumigaura Park (Tsuchiura)", "鹿島神宮": "Kashima Shrine", "香取神宮": "Katori Shrine", "刑部岬 展望館（旭）": "Cape Gyobu Observatory (Asahi)", "狭山湖": "Lake Sayama", "所沢航空記念公園": "Tokorozawa Aviation Memorial Park", "さいたま新都心": "Saitama Shintoshin", "しらこばと公園（越谷）": "Shirakobato Park (Koshigaya)", "千波湖（水戸）": "Lake Senba (Mito)", "富津岬": "Cape Futtsu", "鋸山": "Mt. Nokogiri", "北条海岸（館山）": "Hojo Beach (Tateyama)", "舞浜（浦安）": "Maihama (Urayasu)", "幕張海浜公園": "Makuhari Seaside Park", "稲毛海浜公園": "Inage Seaside Park", "千葉ポートタワー": "Chiba Port Tower", "アイ・リンクタウン 展望台（市川）": "I-Link Town Observatory (Ichikawa)", "ふなばし三番瀬海浜公園": "Funabashi Sanbanze Seaside Park", "浦安市総合公園": "Urayasu General Park", "検見川の浜": "Kemigawa Beach", "竹岡（富津）": "Takeoka (Futtsu)", "大房岬": "Cape Taibusa", "洲崎灯台": "Sunosaki Lighthouse", "海ほたる": "Umihotaru", "中の島大橋（木更津）": "Nakanoshima Bridge (Kisarazu)", "江川海岸（木更津）": "Egawa Beach (Kisarazu)", "茜浜緑道（習志野）": "Akanehama Promenade (Narashino)", "金田さざなみ公園（木更津）": "Kaneda Sazanami Park (Kisarazu)", "きみさらづタワー（太田山公園）": "Kimisarazu Tower (Otayama Park)", "元名海岸（鋸南）": "Motona Beach (Kyonan)", "岩井海岸（南房総）": "Iwai Beach (Minamiboso)", "原岡海岸（富浦）": "Haraoka Beach (Tomiura)", "城山公園（館山）": "Shiroyama Park (Tateyama)", "伊戸（館山）": "Ido (Tateyama)"};
  window.FUJI_NAMES_EN = NAMES_EN;
  const HEAD = '#pvt b, #geo .vp b, #cmpt b, .spop > b:first-child, #calt';
  // 地点名・お気に入りの名前は訳さない（いったん記号に置き換えて、最後に戻す。有名な地点は英語名に）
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
    const back = t => t.replace(/\uE000(\d+)\uE001/g, (m, i) => NAMES_EN[keep[+i]] || keep[+i]);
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
    cache.set(s0, s); cache.set(s, s);
    return lead + s + trail;
  }
  window.trEn = tr;
  window.trOut = t => String(t).split('\n').map(l => l.startsWith('http') ? l : tr(l)).join('\n');


  // 「このマップについて」は、英語の文章で丸ごと置き換える
  window.FUJI_INFO_EN = () => {
    const d = document.getElementById('info'); if (!d) return;
    const h = d.querySelector('.dh'); d.setAttribute('data-noi18n', '');
    d.innerHTML = '';
    h.querySelector('h2').textContent = 'About this map'; h.querySelector('.x').setAttribute('aria-label', 'Close');
    d.append(h);
    d.insertAdjacentHTML('beforeend', `<h3>Methods</h3>
<p>The sun's position uses a simplified astronomical formula and the moon's uses Meeus's formulas (main terms of ELP-2000/82), including parallax from the observer, the earth's curvature and atmospheric refraction. Accuracy is about ±1 day and a few minutes for the sun, and a few minutes for the moon. Blocking by terrain is judged from GSI elevation tiles resampled to about 300 m (about 1 km beyond 120 km from Mt. Fuji). Small ridges, trees, buildings and weather are not considered. Mt. Fuji itself (within 10 km of the summit) is excluded, and the summit is Kengamine (3,776 m). The moon moves several degrees a day, so a place does not see Pearl Fuji every month. Days when it passes within 1° of the summit are also listed.</p>
<h3>Weather</h3>
<p>The ☀⛅☁☂ marks are estimates from forecast cloud cover and precipitation probability at your spot and at Mt. Fuji (Open-Meteo, up to 16 days ahead).</p>
<h3>View preview</h3>
<p>The mountain shape is computed from GSI elevation data; trees and buildings in front are not included. Focal lengths are full-frame (35 mm) values; use about 2/3 for APS-C and 1/2 for Micro Four Thirds.</p>
<h3>Gray areas</h3>
<p>Gray areas on the map are where the sun or moon never meets the summit during the year (for Pearl Fuji, within the moon's range): either the sun/moon never comes in the direction of the summit, or terrain hides it. A 1 km square is left clear if any point in it can see it. Places farther than 250 km from Mt. Fuji are not checked.</p>
<h3>Privacy</h3>
${window.FUJI_STATS ? '<p>This map does not collect information that identifies you. There is no advertising.</p>' : '<p>This map does not collect information about you. There is no analytics or advertising.</p>'}
<ul class="ipriv">${window.FUJI_STATS ? '<li>Visit counts: to learn how often each page is viewed, visits are counted with <a href="https://www.cloudflare.com/web-analytics/">Cloudflare Web Analytics</a>. No cookies, and you cannot be identified. It sends the page address, the referring site, screen size, browser type and page speed. Pages whose address carries a spot name or coordinates (such as shared links) are not counted.</li>' : ''}<li>Your location is used only inside your browser, to find dates and show you on the map. It is never sent or stored ("Stop showing my location" turns it off).</li>
<li>Favorites, photo log and settings such as language are saved in this browser (localStorage), not on a server.</li>
<li>Photo log pictures are resized and saved in this browser (IndexedDB); location and other Exif data are removed. They are never sent to a server. Clearing browser data deletes them too, so use "Save" to keep copies on your device.</li>
<li>Weather: to show forecasts for dates within 16 days, the coordinates of your spot and Mt. Fuji are sent to <a href="https://open-meteo.com/">Open-Meteo</a>.</li>
<li>Addresses and place search: coordinates and search words are sent to the Geospatial Information Authority of Japan (GSI).</li>
<li>Base map and fonts are loaded from GSI and Google Fonts, which receive your IP address and similar request data.</li></ul>
<h3>Data sources</h3>
<p>Weather: <a href="https://open-meteo.com/">Open-Meteo</a> forecasts (up to 16 days; the coordinates of your spot and Mt. Fuji are sent).</p>
<p>Base map: <a href="https://maps.gsi.go.jp/development/ichiran.html">GSI tiles</a> (Geospatial Information Authority of Japan). Elevation: GSI elevation tiles. Boundaries: simplified from <a href="https://github.com/dataofjapan/land">dataofjapan/land</a> (Global Map Japan, GSI). Spot coordinates and elevations: GSI place-name search and elevation API (mountain summits and lake centers, slightly off from where you would stand). Addresses: GSI reverse geocoder. Popular spots are shown with English names; addresses and map labels stay in Japanese.</p>`);
  };

  const ATTR = ['placeholder', 'aria-label', 'title', 'alt'];
  // 文字のノードを訳す。見出しが有名な地点名だけなら「英語名 (日本語)」にする
  function trText(n) {
    const k = n.nodeValue.trim();
    let v = tr(n.nodeValue);
    if (NAMES_EN[k] && n.parentElement?.matches(HEAD)) { v = `${NAMES_EN[k]} (${k})`; cache.set(v, v) }
    if (v !== n.nodeValue) n.nodeValue = v;
  }
  function walk(root) {
    if (root.nodeType === 3) { if (JP.test(root.nodeValue)) trText(root); return }
    if (root.nodeType !== 1 && root.nodeType !== 11) return;
    if (root.nodeType === 1) {
      if (root.closest?.('[data-noi18n]')) return;
      for (const a of ATTR) { const v = root.getAttribute?.(a); if (v && JP.test(v)) { const t = tr(v); if (t !== v) root.setAttribute(a, t) } }
      if (root.tagName === 'SCRIPT' || root.tagName === 'STYLE') return;
    }
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
    let n;
    while ((n = w.nextNode())) {
      if (n.nodeType === 3) { if (JP.test(n.nodeValue) && !n.parentElement?.closest('script,style,[data-noi18n],.leaflet-tile-pane')) trText(n) }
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
