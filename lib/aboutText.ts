// "순위는 이렇게 매깁니다" 페이지 문구 (언어별)
import type { Locale } from "@/lib/i18n";

type AboutText = {
  intro: string;
  sourcesTitle: string;
  sourceCols: [string, string, string];
  upTo: (n: number) => string;
  howTitle: string;
  how: string[];
  markTitle: string;
  marks: [string, string][];
  timeTitle: string;
  time: string;
  regionsTitle: (n: number) => string;
  aiTitle: string;
  ai: string;
  licenseTitle: string;
  licenseCols: [string, string];
  newsItem: string;
  newsRights: string;
};

export const ABOUT: Record<Locale, AboutText> = {
  ko: {
    intro:
      "Nowtop은 여러 나라의 공개된 인기 검색어·인기 영상 목록을 모아, 같은 이슈끼리 묶은 뒤 하나의 순위로 합칩니다. 각 출처가 공개한 원래 숫자(검색량, 조회수)는 쓰지 않고, 목록 안의 순위만 씁니다.",
    sourcesTitle: "모으는 곳",
    sourceCols: ["출처", "가중치", "반영하는 순위"],
    upTo: (n) => `${n}위까지`,
    howTitle: "점수 매기는 방법",
    how: [
      "나라별 목록 하나(예: 일본 유튜브)에서 1위는 1점이고, 아래로 갈수록 빠르게 줄어듭니다. 10위까지 보는 목록이면 2위 0.81점, 3위 0.64점, 5위 0.36점입니다. 각 나라의 1~2위 대형 이슈가 여러 나라 중간쯤에 늘 있는 키워드에 밀리지 않게 하려는 것입니다.",
      "여기에 출처 가중치를 곱합니다. 실제 검색을 가장 잘 보여주는 구글 트렌드가 가장 높습니다.",
      "나라마다 받을 수 있는 점수는 최대 1점으로 맞춥니다. 출처가 하나뿐인 중국과 셋인 나라가 똑같이 한 표씩입니다.",
      "모든 나라의 점수를 더한 값이 높은 순서대로 줄을 세웁니다. 그래서 여러 나라에서 함께 뜬 이슈가 위로 올라옵니다.",
      "이름이 달라도 같은 대상(예: 영화 제목과 그 예고편 영상)은 AI가 하나의 이슈로 묶습니다.",
    ],
    markTitle: "목록의 표시",
    marks: [
      ["▲2 · ▼1 · NEW", "직전 수집(약 1시간 전)과 비교한 순위 변화"],
      ["미국 구글 트렌드 1위", "이 이슈가 가장 높이 오른 나라와 출처 (비슷하면 이용자가 많은 나라를 먼저)"],
      ["한때 2위", "이번에 순위에 머무는 동안 가장 높았던 종합 순위"],
      ["3시간 연속", "끊기지 않고 순위에 머문 시간"],
    ],
    timeTitle: "갱신 주기",
    time: "1시간마다 새로 모읍니다. 위키백과는 하루 단위로 공개되어 하루 한 번 바뀝니다.",
    regionsTitle: (n) => `대상 지역 ${n}곳`,
    aiTitle: "AI 설명에 대해",
    ai: "이슈 이름, 설명, 짧은 문구는 AI가 검색어와 관련 뉴스 제목을 근거로 작성합니다. 한국어·영어 외의 언어는 AI가 영어 설명을 번역한 것입니다. 틀린 내용이 있을 수 있으니 중요한 내용은 원문 뉴스로 확인해 주세요.",
    licenseTitle: "출처와 라이선스",
    licenseCols: ["대상","출처 · 라이선스"],
    newsItem: "뉴스 제목",
    newsRights: "각 언론사 (제목과 원문 링크만 표시)",
  },
  en: {
    intro:
      "Nowtop collects public trending-search and trending-video lists from many countries, groups entries about the same subject into one topic, and merges them into a single ranking. It never uses the raw numbers (search volume, views), only the position in each list.",
    sourcesTitle: "Sources",
    sourceCols: ["Source", "Weight", "Positions counted"],
    upTo: (n) => `Top ${n}`,
    howTitle: "How the score works",
    how: [
      "In each list (for example YouTube in Japan), #1 gets 1 point and the score drops quickly below it: in a top-10 list, #2 gets 0.81, #3 0.64 and #5 0.36. This keeps a country's top story from being buried by keywords that sit mid-list everywhere.",
      "That is multiplied by the source weight. Google Trends, the closest signal to real searches, weighs the most.",
      "Each country can give at most 1 point, so China (one source) and countries with three sources count equally.",
      "Scores from every country are added up, so topics trending in many countries at once rise to the top.",
      "Entries with different names about the same subject (a film and its trailer video) are grouped into one topic by AI.",
    ],
    markTitle: "What the labels mean",
    marks: [
      ["▲2 · ▼1 · NEW", "Change since the previous collection (about an hour earlier)"],
      ["#1 on Google Trends United States", "Where this topic ranks highest (larger markets first when close)"],
      ["Peaked at #2", "Its highest overall rank during this stay on the list"],
      ["3h on list", "How long it has stayed on the list without a break"],
    ],
    timeTitle: "Update cycle",
    time: "Lists are collected every hour. Wikipedia publishes daily, so it changes once a day.",
    regionsTitle: (n) => `${n} regions`,
    aiTitle: "About AI text",
    ai: "Topic names, summaries and short phrases are written by AI from the search terms and related news headlines. Languages other than English and Korean are AI translations of the English text. They may contain mistakes, so check the original news for anything important.",
    licenseTitle: "Sources and licenses",
    licenseCols: ["Item","Source · license"],
    newsItem: "News headlines",
    newsRights: "Each publisher (headline and link only)",
  },
  ja: {
    intro:
      "Nowtopは各国で公開されている急上昇検索・急上昇動画のランキングを集め、同じ話題をひとつにまとめてから、ひとつのランキングに統合します。各情報源の実数（検索数・再生数）は使わず、ランキング内の順位だけを使います。",
    sourcesTitle: "情報源",
    sourceCols: ["情報源", "重み", "反映する順位"],
    upTo: (n) => `${n}位まで`,
    howTitle: "スコアの付け方",
    how: [
      "国ごとのランキング（例：日本のYouTube）で1位は1点、下に行くほど急に減ります。10位まで見るランキングなら2位0.81点、3位0.64点、5位0.36点です。各国の1〜2位の大きな話題が、どの国でも中位にいるキーワードに埋もれないようにするためです。",
      "これに情報源の重みを掛けます。実際の検索を最もよく表すGoogleトレンドが最も高くなっています。",
      "1つの国が出せる点数は最大1点にそろえます。情報源が1つだけの中国も、3つある国も同じ1票です。",
      "すべての国の点数を合計し、高い順に並べます。そのため、多くの国で同時に話題になったトピックが上位に来ます。",
      "名前が違っても同じ対象（例：映画のタイトルとその予告編動画）は、AIがひとつのトピックにまとめます。",
    ],
    markTitle: "表示の意味",
    marks: [
      ["▲2 · ▼1 · NEW", "前回の収集（約1時間前）と比べた順位の変化"],
      ["アメリカ Googleトレンド 1位", "このトピックが最も上位に入った国と情報源（近い場合は利用者の多い国を優先）"],
      ["最高2位", "今回ランクインしている間の最高の総合順位"],
      ["3時間連続", "途切れずにランキングにとどまっている時間"],
    ],
    timeTitle: "更新の間隔",
    time: "1時間ごとに集め直します。ウィキペディアは1日単位で公開されるため、1日1回変わります。",
    regionsTitle: (n) => `対象地域 ${n}か所`,
    aiTitle: "AIによる説明について",
    ai: "トピック名、説明、短いフレーズは、検索語と関連ニュースの見出しをもとにAIが作成し、英語の説明をAIが日本語に翻訳しています。誤りを含む場合があるため、重要な内容は元のニュースでご確認ください。",
    licenseTitle: "出典とライセンス",
    licenseCols: ["対象","出典・ライセンス"],
    newsItem: "ニュースの見出し",
    newsRights: "各報道機関（見出しと元記事へのリンクのみ表示）",
  },
  zh: {
    intro:
      "Nowtop 汇总各国公开的热搜榜和热门视频榜，把同一话题的条目归为一个话题，再合并成一个排行。我们不使用各来源公布的原始数字（搜索量、播放量），只使用榜单内的名次。",
    sourcesTitle: "数据来源",
    sourceCols: ["来源", "权重", "计入的名次"],
    upTo: (n) => `前${n}名`,
    howTitle: "评分方式",
    how: [
      "在每个国家的单个榜单（例如日本的 YouTube）中，第1名得1分，越往下分数降得越快。在只看前10名的榜单里，第2名0.81分，第3名0.64分，第5名0.36分。这样可以避免各国排名前一两位的大话题被那些在各国都处于中游的关键词挤下去。",
      "再乘以来源权重。最能反映真实搜索的 Google 趋势权重最高。",
      "每个国家最多贡献1分。只有一个来源的中国和有三个来源的国家同样只算一票。",
      "把所有国家的分数相加，按从高到低排列。因此在多个国家同时走红的话题会排在前面。",
      "名称不同但指向同一对象的条目（例如电影名和它的预告片视频），会由 AI 归为同一个话题。",
    ],
    markTitle: "标记说明",
    marks: [
      ["▲2 · ▼1 · NEW", "与上次采集（约1小时前）相比的名次变化"],
      ["美国 Google 趋势 第1名", "这个话题排名最高的国家和来源（接近时优先显示用户多的国家）"],
      ["最高第2名", "本次在榜期间的最高综合名次"],
      ["连续3小时", "不间断留在榜上的时间"],
    ],
    timeTitle: "更新频率",
    time: "每小时重新采集一次。维基百科按天公布，所以每天变化一次。",
    regionsTitle: (n) => `覆盖 ${n} 个地区`,
    aiTitle: "关于 AI 说明",
    ai: "话题名称、说明和短语由 AI 根据搜索词和相关新闻标题撰写，中文内容由 AI 从英文说明翻译而来。内容可能有误，重要信息请以原始新闻为准。",
    licenseTitle: "来源与许可",
    licenseCols: ["项目","来源 · 许可"],
    newsItem: "新闻标题",
    newsRights: "各媒体（仅显示标题和原文链接）",
  },
  es: {
    intro:
      "Nowtop reúne las listas públicas de búsquedas y videos en tendencia de muchos países, agrupa las entradas sobre un mismo asunto en un solo tema y las combina en un único ranking. Nunca usa las cifras originales (volumen de búsqueda, reproducciones), solo la posición en cada lista.",
    sourcesTitle: "Fuentes",
    sourceCols: ["Fuente", "Peso", "Posiciones que cuentan"],
    upTo: (n) => `Top ${n}`,
    howTitle: "Cómo se calcula la puntuación",
    how: [
      "En cada lista (por ejemplo, YouTube en Japón), el n.º 1 recibe 1 punto y la puntuación baja rápido: en una lista de 10, el n.º 2 recibe 0,81, el n.º 3 0,64 y el n.º 5 0,36. Así, el gran tema de un país no queda enterrado por palabras que están a media tabla en todas partes.",
      "Eso se multiplica por el peso de la fuente. Google Trends, la señal más cercana a las búsquedas reales, es la que más pesa.",
      "Cada país aporta como máximo 1 punto, así que China (una fuente) y los países con tres fuentes cuentan lo mismo.",
      "Se suman las puntuaciones de todos los países, de modo que los temas que son tendencia en muchos países a la vez suben arriba.",
      "Las entradas con nombres distintos sobre lo mismo (una película y el video de su tráiler) se agrupan en un solo tema mediante IA.",
    ],
    markTitle: "Qué significan las marcas",
    marks: [
      ["▲2 · ▼1 · NEW", "Cambio desde la recogida anterior (hace aproximadamente una hora)"],
      ["N.º 1 en Google Trends Estados Unidos", "Dónde ocupa este tema su mejor posición (primero los mercados más grandes si están cerca)"],
      ["Llegó al n.º 2", "Su mejor posición general durante esta estancia en la lista"],
      ["3 h en la lista", "Cuánto tiempo lleva en la lista sin interrupción"],
    ],
    timeTitle: "Frecuencia de actualización",
    time: "Las listas se recogen cada hora. Wikipedia publica a diario, así que cambia una vez al día.",
    regionsTitle: (n) => `${n} regiones`,
    aiTitle: "Sobre los textos de IA",
    ai: "Los nombres de los temas, los resúmenes y las frases cortas los escribe una IA a partir de los términos de búsqueda y los titulares relacionados; el texto en español es una traducción automática del inglés. Pueden contener errores, así que comprueba en la noticia original cualquier dato importante.",
    licenseTitle: "Fuentes y licencias",
    licenseCols: ["Elemento","Fuente · licencia"],
    newsItem: "Titulares de noticias",
    newsRights: "Cada medio (solo titular y enlace)",
  },
  pt: {
    intro:
      "O Nowtop reúne as listas públicas de pesquisas e vídeos em alta de vários países, agrupa as entradas sobre o mesmo assunto em um único tema e as junta em um só ranking. Ele nunca usa os números brutos (volume de pesquisa, visualizações), apenas a posição em cada lista.",
    sourcesTitle: "Fontes",
    sourceCols: ["Fonte", "Peso", "Posições consideradas"],
    upTo: (n) => `Top ${n}`,
    howTitle: "Como a pontuação funciona",
    how: [
      "Em cada lista (por exemplo, YouTube no Japão), o nº 1 recebe 1 ponto e a pontuação cai rápido: em uma lista de 10, o nº 2 recebe 0,81, o nº 3 0,64 e o nº 5 0,36. Assim, o grande assunto de um país não fica soterrado por palavras que estão no meio da lista em todo lugar.",
      "Isso é multiplicado pelo peso da fonte. O Google Trends, o sinal mais próximo das pesquisas reais, é o que mais pesa.",
      "Cada país dá no máximo 1 ponto, então a China (uma fonte) e os países com três fontes contam igual.",
      "As pontuações de todos os países são somadas, então os temas em alta em muitos países ao mesmo tempo sobem para o topo.",
      "Entradas com nomes diferentes sobre a mesma coisa (um filme e o vídeo do trailer) são agrupadas em um único tema por IA.",
    ],
    markTitle: "O que as marcas significam",
    marks: [
      ["▲2 · ▼1 · NEW", "Mudança desde a coleta anterior (cerca de uma hora antes)"],
      ["Nº 1 no Google Trends Estados Unidos", "Onde este tema tem sua melhor posição (mercados maiores primeiro quando estão próximos)"],
      ["Chegou ao nº 2", "Sua melhor posição geral durante esta permanência na lista"],
      ["3 h na lista", "Há quanto tempo está na lista sem interrupção"],
    ],
    timeTitle: "Frequência de atualização",
    time: "As listas são coletadas a cada hora. A Wikipédia publica diariamente, então muda uma vez por dia.",
    regionsTitle: (n) => `${n} regiões`,
    aiTitle: "Sobre os textos de IA",
    ai: "Os nomes dos temas, os resumos e as frases curtas são escritos por IA com base nos termos de pesquisa e nas manchetes relacionadas; o texto em português é uma tradução automática do inglês. Eles podem conter erros, então confira na notícia original qualquer informação importante.",
    licenseTitle: "Fontes e licenças",
    licenseCols: ["Item","Fonte · licença"],
    newsItem: "Manchetes",
    newsRights: "Cada veículo (apenas manchete e link)",
  },
  id: {
    intro:
      "Nowtop mengumpulkan daftar pencarian dan video yang sedang tren dari banyak negara, menggabungkan entri tentang hal yang sama menjadi satu topik, lalu menyatukannya dalam satu peringkat. Angka asli (volume pencarian, jumlah tayangan) tidak pernah dipakai, hanya posisi di setiap daftar.",
    sourcesTitle: "Sumber",
    sourceCols: ["Sumber", "Bobot", "Posisi yang dihitung"],
    upTo: (n) => `${n} teratas`,
    howTitle: "Cara skor dihitung",
    how: [
      "Di setiap daftar (misalnya YouTube di Jepang), #1 mendapat 1 poin dan skor turun cepat di bawahnya: di daftar 10 teratas, #2 mendapat 0,81, #3 0,64, dan #5 0,36. Ini supaya topik utama sebuah negara tidak tenggelam oleh kata kunci yang selalu berada di tengah daftar di mana-mana.",
      "Skor itu dikalikan dengan bobot sumber. Google Trends, sinyal yang paling dekat dengan pencarian nyata, berbobot paling tinggi.",
      "Setiap negara memberi paling banyak 1 poin, jadi Tiongkok (satu sumber) dan negara dengan tiga sumber dihitung sama.",
      "Skor dari semua negara dijumlahkan, sehingga topik yang tren di banyak negara sekaligus naik ke atas.",
      "Entri dengan nama berbeda tentang hal yang sama (sebuah film dan video trailernya) digabung menjadi satu topik oleh AI.",
    ],
    markTitle: "Arti tanda",
    marks: [
      ["▲2 · ▼1 · NEW", "Perubahan sejak pengumpulan sebelumnya (sekitar satu jam lalu)"],
      ["#1 di Google Trends Amerika Serikat", "Tempat topik ini mencapai posisi tertinggi (negara dengan pengguna lebih banyak didahulukan jika berdekatan)"],
      ["Tertinggi #2", "Peringkat keseluruhan tertingginya selama berada di daftar kali ini"],
      ["3 jam di daftar", "Berapa lama topik ini bertahan di daftar tanpa terputus"],
    ],
    timeTitle: "Jadwal pembaruan",
    time: "Daftar dikumpulkan setiap jam. Wikipedia terbit harian, jadi berubah sekali sehari.",
    regionsTitle: (n) => `${n} wilayah`,
    aiTitle: "Tentang teks AI",
    ai: "Nama topik, ringkasan, dan frasa singkat ditulis oleh AI berdasarkan kata kunci dan judul berita terkait; teks bahasa Indonesia adalah terjemahan AI dari bahasa Inggris. Teks ini mungkin mengandung kesalahan, jadi periksa berita aslinya untuk hal yang penting.",
    licenseTitle: "Sumber dan lisensi",
    licenseCols: ["Item","Sumber · lisensi"],
    newsItem: "Judul berita",
    newsRights: "Masing-masing media (hanya judul dan tautan)",
  },
  de: {
    intro:
      "Nowtop sammelt öffentliche Listen mit Suchtrends und Trendvideos aus vielen Ländern, fasst Einträge zum selben Thema zusammen und führt sie zu einem einzigen Ranking zusammen. Rohzahlen (Suchvolumen, Aufrufe) werden nie verwendet, nur die Position in jeder Liste.",
    sourcesTitle: "Quellen",
    sourceCols: ["Quelle", "Gewicht", "Gezählte Plätze"],
    upTo: (n) => `Top ${n}`,
    howTitle: "So wird gewertet",
    how: [
      "In jeder Liste (zum Beispiel YouTube in Japan) bekommt Platz 1 einen Punkt, darunter sinkt der Wert schnell: In einer Top-10-Liste bekommt Platz 2 0,81, Platz 3 0,64 und Platz 5 0,36 Punkte. So wird das große Thema eines Landes nicht von Begriffen verdrängt, die überall im Mittelfeld stehen.",
      "Das wird mit dem Gewicht der Quelle multipliziert. Google Trends, das echten Suchen am nächsten kommt, zählt am meisten.",
      "Jedes Land gibt höchstens 1 Punkt, sodass China (eine Quelle) und Länder mit drei Quellen gleich zählen.",
      "Die Punkte aller Länder werden addiert, sodass Themen, die in vielen Ländern zugleich gefragt sind, nach oben rücken.",
      "Einträge mit unterschiedlichen Namen zum selben Gegenstand (ein Film und das Video seines Trailers) fasst eine KI zu einem Thema zusammen.",
    ],
    markTitle: "Was die Kennzeichen bedeuten",
    marks: [
      ["▲2 · ▼1 · NEW", "Veränderung seit der letzten Erfassung (etwa eine Stunde zuvor)"],
      ["Platz 1 bei Google Trends USA", "Wo das Thema am höchsten steht (bei knappen Werten größere Märkte zuerst)"],
      ["Höchstens Platz 2", "Sein bester Gesamtplatz während dieses Aufenthalts im Ranking"],
      ["3 Std. im Ranking", "Wie lange es ohne Unterbrechung im Ranking ist"],
    ],
    timeTitle: "Aktualisierung",
    time: "Die Listen werden stündlich erfasst. Wikipedia veröffentlicht täglich und ändert sich daher einmal am Tag.",
    regionsTitle: (n) => `${n} Regionen`,
    aiTitle: "Zu den KI-Texten",
    ai: "Themennamen, Zusammenfassungen und kurze Sätze schreibt eine KI auf Grundlage der Suchbegriffe und passender Schlagzeilen; der deutsche Text ist eine KI-Übersetzung aus dem Englischen. Er kann Fehler enthalten. Prüfe Wichtiges daher in der Originalmeldung.",
    licenseTitle: "Quellen und Lizenzen",
    licenseCols: ["Inhalt","Quelle · Lizenz"],
    newsItem: "Schlagzeilen",
    newsRights: "Jeweiliges Medium (nur Schlagzeile und Link)",
  },
  fr: {
    intro:
      "Nowtop rassemble les listes publiques de recherches et de vidéos en tendance de nombreux pays, regroupe les entrées portant sur un même sujet et les fusionne en un seul classement. Les chiffres bruts (volume de recherche, vues) ne sont jamais utilisés, seulement la position dans chaque liste.",
    sourcesTitle: "Sources",
    sourceCols: ["Source", "Poids", "Positions prises en compte"],
    upTo: (n) => `Top ${n}`,
    howTitle: "Comment le score est calculé",
    how: [
      "Dans chaque liste (par exemple YouTube au Japon), le n° 1 reçoit 1 point et le score baisse vite ensuite : dans un top 10, le n° 2 reçoit 0,81, le n° 3 0,64 et le n° 5 0,36. Ainsi, le grand sujet d'un pays n'est pas noyé sous des mots-clés qui se trouvent partout en milieu de liste.",
      "Ce score est multiplié par le poids de la source. Google Trends, le signal le plus proche des vraies recherches, pèse le plus.",
      "Chaque pays apporte au maximum 1 point : la Chine (une seule source) et les pays à trois sources comptent autant.",
      "Les scores de tous les pays sont additionnés, si bien que les sujets en tendance dans plusieurs pays à la fois montent en tête.",
      "Les entrées aux noms différents portant sur la même chose (un film et la vidéo de sa bande-annonce) sont regroupées en un seul sujet par une IA.",
    ],
    markTitle: "Ce que signifient les repères",
    marks: [
      ["▲2 · ▼1 · NEW", "Évolution depuis la collecte précédente (environ une heure plus tôt)"],
      ["N° 1 sur Google Trends États-Unis", "Là où ce sujet est le mieux classé (les plus grands marchés d'abord en cas d'écart faible)"],
      ["Jusqu'au n° 2", "Son meilleur rang général pendant ce passage dans la liste"],
      ["3 h dans la liste", "Depuis combien de temps il est dans la liste sans interruption"],
    ],
    timeTitle: "Fréquence de mise à jour",
    time: "Les listes sont collectées toutes les heures. Wikipédia publie chaque jour, donc elle change une fois par jour.",
    regionsTitle: (n) => `${n} régions`,
    aiTitle: "À propos des textes rédigés par IA",
    ai: "Les noms de sujets, les résumés et les phrases courtes sont rédigés par une IA à partir des termes recherchés et des titres d'actualité liés ; le texte en français est une traduction automatique de l'anglais. Ils peuvent contenir des erreurs : vérifiez dans l'article d'origine toute information importante.",
    licenseTitle: "Sources et licences",
    licenseCols: ["Élément","Source · licence"],
    newsItem: "Titres d'actualité",
    newsRights: "Chaque média (titre et lien uniquement)",
  },
};
