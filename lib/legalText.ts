// 개인정보처리방침·이용약관 문구 (언어별). 실제로 하는 일이 바뀌면(광고·방문 통계 추가 등) 여기를 먼저 고친다.
// 마지막 수정일: LEGAL_UPDATED
import type { Locale } from "@/lib/i18n";

export const LEGAL_UPDATED = "2026-12-16";

type Doc = { title: string; updated: string; sections: [string, string][] };
type Legal = { privacy: Doc; terms: Doc };

export const LEGAL: Record<Locale, Legal> = {
  ko: {
    privacy: {
      title: "개인정보처리방침",
      updated: "최종 수정일",
      sections: [
        ["수집하는 정보", "Nowtop은 회원 가입이 없으며 이름, 이메일 등 개인을 알아볼 수 있는 정보를 받지 않습니다. 광고 추적 도구는 쓰지 않습니다."],
        ["방문 통계", "방문자 수를 알기 위해 Cloudflare Web Analytics를 씁니다. 쿠키를 쓰지 않고 개인을 알아보지 않으며, 본 페이지, 들어온 경로(이전 사이트), 국가, 브라우저·기기 종류 같은 정보를 익명으로 모은 합계만 남깁니다."],
        ["브라우저에 저장하는 것", "고른 언어(쿠키 nowtop-locale, 1년), 밝은/어두운 화면 선택(로컬 저장소), 직전에 보던 목록(세션 저장소)만 이용자의 브라우저에 저장합니다. 화면을 편하게 쓰기 위한 것이며 추적에 쓰지 않습니다. 브라우저 설정에서 언제든 지울 수 있습니다."],
        ["서버 기록", "사이트를 운영하는 호스팅 업체가 보안과 장애 대응을 위해 IP 주소, 브라우저 종류, 접속 시각을 짧은 기간 기록할 수 있습니다."],
        ["외부 링크", "뉴스, 유튜브 등 다른 사이트로 가는 링크를 누르면 그 사이트의 개인정보처리방침이 적용됩니다."],
        ["변경", "이 방침이 바뀌면 이 페이지에 바뀐 내용과 날짜를 게시합니다. 광고를 도입하면 시작하기 전에 이 페이지에 먼저 알립니다."],
        ["문의", "개인정보에 관한 문의는 페이지 아래의 문의 링크로 보내 주세요."],
      ],
    },
    terms: {
      title: "이용약관",
      updated: "최종 수정일",
      sections: [
        ["서비스", "Nowtop은 여러 나라의 공개된 인기 검색어·인기 영상 목록을 모아 보여 주는 무료 서비스입니다. 내용과 기능은 예고 없이 바뀌거나 중단될 수 있습니다."],
        ["AI가 작성한 내용", "이슈 이름, 설명, 짧은 문구와 번역은 AI가 공개된 검색어와 뉴스 제목을 바탕으로 작성합니다. 틀리거나 오래된 내용이 있을 수 있으며 언론 보도가 아닙니다. 중요한 내용은 원문 뉴스로 확인해 주세요."],
        ["책임의 한계", "서비스는 있는 그대로 제공되며, 이 사이트의 정보를 바탕으로 한 결정이나 그로 인한 손해에 대해 책임지지 않습니다."],
        ["권리", "검색어 속 이름, 작품 제목, 상표는 각 권리자의 것입니다. 뉴스 제목과 링크는 각 언론사의 것이며, 순위 데이터는 구글 트렌드, 유튜브, 위키백과(위키미디어), 바이두의 공개 자료를 이용합니다."],
        ["이용 시 지켜 주실 것", "자동 프로그램으로 짧은 시간에 대량으로 접속해 서비스에 부담을 주거나, 이 사이트의 내용을 사실과 다르게 바꾸어 퍼뜨리지 말아 주세요."],
        ["변경", "약관이 바뀌면 이 페이지에 바뀐 내용과 날짜를 게시합니다."],
      ],
    },
  },
  en: {
    privacy: {
      title: "Privacy policy",
      updated: "Last updated",
      sections: [
        ["What we collect", "Nowtop has no accounts and does not ask for your name, email or any other information that identifies you. We use no ad-tracking tools."],
        ["Visitor statistics", "To count visits we use Cloudflare Web Analytics. It uses no cookies and does not identify you; it keeps only anonymous totals such as pages viewed, the referring site, country, and browser and device type."],
        ["What is stored in your browser", "Only your language choice (cookie nowtop-locale, 1 year), your light/dark choice (local storage) and the list you last viewed (session storage). They exist to make the site easier to use and are not used for tracking. You can delete them in your browser settings at any time."],
        ["Server logs", "Our hosting provider may briefly record IP addresses, browser type and access times for security and to fix outages."],
        ["Links to other sites", "When you follow a link to news sites, YouTube or other sites, their own privacy policies apply."],
        ["Changes", "If this policy changes, we will post the new version and date on this page. If we add ads, we will announce it here before they start."],
        ["Contact", "For privacy questions, use the contact link at the bottom of the page."],
      ],
    },
    terms: {
      title: "Terms of use",
      updated: "Last updated",
      sections: [
        ["The service", "Nowtop is a free service that collects and shows public trending-search and trending-video lists from many countries. Content and features may change or stop without notice."],
        ["AI-written content", "Topic names, summaries, short phrases and translations are written by AI from public search terms and news headlines. They may be wrong or out of date and are not news reporting. Check the original news for anything important."],
        ["No warranty", "The service is provided as is. We are not responsible for decisions made on the basis of information on this site or for any resulting loss."],
        ["Rights", "Names, titles and trademarks in search terms belong to their owners. News headlines and links belong to their publishers. Ranking data comes from public data by Google Trends, YouTube, Wikipedia (Wikimedia) and Baidu."],
        ["Fair use", "Please do not overload the service with automated mass requests, and do not spread this site's content in a misleading, altered form."],
        ["Changes", "If these terms change, we will post the new version and date on this page."],
      ],
    },
  },
  ja: {
    privacy: {
      title: "プライバシーポリシー",
      updated: "最終更新日",
      sections: [
        ["収集する情報", "Nowtopには会員登録がなく、氏名やメールアドレスなど個人を特定できる情報は受け取りません。広告トラッキングツールは使用していません。"],
        ["アクセス解析", "訪問者数を把握するためにCloudflare Web Analyticsを使用しています。Cookieは使わず、個人を特定することもありません。閲覧したページ、参照元サイト、国、ブラウザや端末の種類などを匿名の合計として記録するだけです。"],
        ["ブラウザに保存するもの", "選んだ言語（Cookie nowtop-locale、1年）、ライト/ダークの選択（ローカルストレージ）、直前に見ていた一覧（セッションストレージ）だけを保存します。サイトを使いやすくするためのもので、追跡には使いません。ブラウザの設定からいつでも削除できます。"],
        ["サーバーの記録", "サイトを運営するホスティング事業者が、セキュリティと障害対応のためにIPアドレス、ブラウザの種類、アクセス日時を短期間記録することがあります。"],
        ["外部リンク", "ニュースやYouTubeなど他のサイトへのリンクを開いた場合は、そのサイトのプライバシーポリシーが適用されます。"],
        ["変更", "本ポリシーを変更した場合は、このページに内容と日付を掲載します。広告を導入する場合は、開始前にこのページでお知らせします。"],
        ["お問い合わせ", "個人情報に関するお問い合わせは、ページ下部のお問い合わせリンクからご連絡ください。"],
      ],
    },
    terms: {
      title: "利用規約",
      updated: "最終更新日",
      sections: [
        ["サービス", "Nowtopは、各国で公開されている急上昇検索・急上昇動画のランキングを集めて表示する無料サービスです。内容や機能は予告なく変更または終了することがあります。"],
        ["AIが作成した内容", "トピック名、説明、短いフレーズ、翻訳は、公開されている検索語とニュース見出しをもとにAIが作成しています。誤りや古い内容を含む場合があり、報道ではありません。重要な内容は元のニュースでご確認ください。"],
        ["免責", "本サービスは現状のまま提供されます。本サイトの情報にもとづく判断や、それによって生じた損害について責任を負いません。"],
        ["権利", "検索語に含まれる名称、作品名、商標は各権利者に帰属します。ニュースの見出しとリンクは各報道機関に帰属し、ランキングのデータにはGoogleトレンド、YouTube、ウィキペディア（ウィキメディア）、百度の公開データを利用しています。"],
        ["お守りいただくこと", "自動プログラムによる短時間の大量アクセスでサービスに負荷をかけたり、本サイトの内容を事実と異なる形に改変して広めたりしないでください。"],
        ["変更", "本規約を変更した場合は、このページに内容と日付を掲載します。"],
      ],
    },
  },
  zh: {
    privacy: {
      title: "隐私政策",
      updated: "最后更新",
      sections: [
        ["我们收集的信息", "Nowtop 没有会员注册，不收集姓名、电子邮箱等可识别个人身份的信息。不使用任何广告追踪工具。"],
        ["访问统计", "为了解访问量，我们使用 Cloudflare Web Analytics。它不使用 Cookie，也不识别你的身份，只匿名记录浏览的页面、来源网站、国家、浏览器和设备类型等汇总数据。"],
        ["保存在浏览器中的内容", "只保存你选择的语言（Cookie nowtop-locale，1年）、浅色/深色模式的选择（本地存储）和上次浏览的榜单（会话存储）。这些只用于方便使用，不用于追踪。你可以随时在浏览器设置中删除。"],
        ["服务器记录", "为保障安全和处理故障，网站的托管服务商可能会短期记录 IP 地址、浏览器类型和访问时间。"],
        ["外部链接", "点击前往新闻网站、YouTube 等其他网站的链接后，将适用该网站的隐私政策。"],
        ["变更", "本政策如有变更，我们会在本页公布变更内容和日期。如果将来加入广告，会在开始前先在本页告知。"],
        ["联系我们", "如有隐私相关问题，请通过页面底部的“联系我们”链接与我们联系。"],
      ],
    },
    terms: {
      title: "使用条款",
      updated: "最后更新",
      sections: [
        ["服务内容", "Nowtop 是一项免费服务，汇总并展示各国公开的热搜榜和热门视频榜。内容和功能可能在不另行通知的情况下变更或停止。"],
        ["AI 撰写的内容", "话题名称、说明、短语和翻译由 AI 根据公开的搜索词和新闻标题撰写，可能有误或过时，并非新闻报道。重要信息请以原始新闻为准。"],
        ["免责声明", "本服务按现状提供。对于依据本站信息作出的决定及由此造成的任何损失，我们不承担责任。"],
        ["权利归属", "搜索词中的名称、作品名和商标归各自权利人所有。新闻标题和链接归各媒体所有；排行数据来自 Google 趋势、YouTube、维基百科（维基媒体）和百度的公开数据。"],
        ["使用规范", "请勿使用自动程序在短时间内大量访问而给服务造成负担，也请勿以与事实不符的方式篡改并传播本站内容。"],
        ["变更", "本条款如有变更，我们会在本页公布变更内容和日期。"],
      ],
    },
  },
  es: {
    privacy: {
      title: "Política de privacidad",
      updated: "Última actualización",
      sections: [
        ["Qué recopilamos", "Nowtop no tiene cuentas y no pide tu nombre, correo ni ningún otro dato que te identifique. No usamos herramientas de seguimiento publicitario."],
        ["Estadísticas de visitas", "Para contar las visitas usamos Cloudflare Web Analytics. No usa cookies ni te identifica; solo guarda totales anónimos como las páginas vistas, el sitio de procedencia, el país y el tipo de navegador y dispositivo."],
        ["Qué se guarda en tu navegador", "Solo el idioma elegido (cookie nowtop-locale, 1 año), tu elección de modo claro u oscuro (almacenamiento local) y la última lista que viste (almacenamiento de sesión). Sirven para que el sitio sea más cómodo y no se usan para seguimiento. Puedes borrarlos cuando quieras desde la configuración del navegador."],
        ["Registros del servidor", "Nuestro proveedor de alojamiento puede registrar por poco tiempo la dirección IP, el tipo de navegador y la hora de acceso, por seguridad y para resolver fallos."],
        ["Enlaces a otros sitios", "Si abres un enlace a sitios de noticias, YouTube u otros sitios, se aplica la política de privacidad de cada uno."],
        ["Cambios", "Si esta política cambia, publicaremos la nueva versión y la fecha en esta página. Si añadimos publicidad, lo avisaremos aquí antes de empezar."],
        ["Contacto", "Para consultas sobre privacidad, usa el enlace de contacto al pie de la página."],
      ],
    },
    terms: {
      title: "Términos de uso",
      updated: "Última actualización",
      sections: [
        ["El servicio", "Nowtop es un servicio gratuito que reúne y muestra listas públicas de búsquedas y videos en tendencia de muchos países. El contenido y las funciones pueden cambiar o dejar de estar disponibles sin aviso."],
        ["Contenido escrito por IA", "Los nombres de los temas, los resúmenes, las frases cortas y las traducciones los escribe una IA a partir de términos de búsqueda y titulares públicos. Pueden contener errores o estar desactualizados y no son periodismo. Comprueba en la noticia original cualquier dato importante."],
        ["Sin garantía", "El servicio se ofrece tal cual. No nos hacemos responsables de las decisiones tomadas con base en la información de este sitio ni de las pérdidas que puedan derivarse."],
        ["Derechos", "Los nombres, títulos y marcas que aparecen en las búsquedas pertenecen a sus titulares. Los titulares y enlaces de noticias pertenecen a sus medios. Los datos del ranking provienen de datos públicos de Google Trends, YouTube, Wikipedia (Wikimedia) y Baidu."],
        ["Uso adecuado", "No sobrecargues el servicio con solicitudes automáticas masivas ni difundas el contenido de este sitio alterado o de forma engañosa."],
        ["Cambios", "Si estos términos cambian, publicaremos la nueva versión y la fecha en esta página."],
      ],
    },
  },
  pt: {
    privacy: {
      title: "Política de privacidade",
      updated: "Última atualização",
      sections: [
        ["O que coletamos", "O Nowtop não tem contas e não pede seu nome, e-mail ou qualquer outra informação que identifique você. Não usamos ferramentas de rastreamento de anúncios."],
        ["Estatísticas de visitas", "Para contar as visitas usamos o Cloudflare Web Analytics. Ele não usa cookies nem identifica você; guarda apenas totais anônimos, como páginas vistas, site de origem, país e tipo de navegador e dispositivo."],
        ["O que fica salvo no seu navegador", "Apenas o idioma escolhido (cookie nowtop-locale, 1 ano), sua escolha de modo claro ou escuro (armazenamento local) e a última lista que você viu (armazenamento de sessão). Eles servem para facilitar o uso do site e não são usados para rastreamento. Você pode apagá-los a qualquer momento nas configurações do navegador."],
        ["Registros do servidor", "Nosso provedor de hospedagem pode registrar por pouco tempo o endereço IP, o tipo de navegador e o horário de acesso, por segurança e para corrigir falhas."],
        ["Links para outros sites", "Ao abrir um link para sites de notícias, YouTube ou outros sites, vale a política de privacidade de cada um."],
        ["Alterações", "Se esta política mudar, publicaremos a nova versão e a data nesta página. Se adicionarmos anúncios, avisaremos aqui antes de começar."],
        ["Contato", "Para dúvidas sobre privacidade, use o link de contato no rodapé da página."],
      ],
    },
    terms: {
      title: "Termos de uso",
      updated: "Última atualização",
      sections: [
        ["O serviço", "O Nowtop é um serviço gratuito que reúne e mostra listas públicas de pesquisas e vídeos em alta de vários países. O conteúdo e os recursos podem mudar ou ser encerrados sem aviso."],
        ["Conteúdo escrito por IA", "Os nomes dos temas, os resumos, as frases curtas e as traduções são escritos por IA com base em termos de pesquisa e manchetes públicas. Eles podem conter erros ou estar desatualizados e não são jornalismo. Confira na notícia original qualquer informação importante."],
        ["Sem garantia", "O serviço é oferecido como está. Não nos responsabilizamos por decisões tomadas com base nas informações deste site nem por perdas que possam resultar delas."],
        ["Direitos", "Nomes, títulos e marcas que aparecem nas pesquisas pertencem aos seus titulares. Manchetes e links de notícias pertencem aos seus veículos. Os dados do ranking vêm de dados públicos do Google Trends, YouTube, Wikipédia (Wikimedia) e Baidu."],
        ["Uso adequado", "Não sobrecarregue o serviço com acessos automáticos em massa nem divulgue o conteúdo deste site alterado ou de forma enganosa."],
        ["Alterações", "Se estes termos mudarem, publicaremos a nova versão e a data nesta página."],
      ],
    },
  },
  id: {
    privacy: {
      title: "Kebijakan privasi",
      updated: "Terakhir diperbarui",
      sections: [
        ["Data yang kami kumpulkan", "Nowtop tidak memiliki akun dan tidak meminta nama, email, atau informasi lain yang dapat mengidentifikasi Anda. Kami tidak memakai alat pelacak iklan."],
        ["Statistik kunjungan", "Untuk menghitung kunjungan, kami memakai Cloudflare Web Analytics. Alat ini tidak memakai cookie dan tidak mengidentifikasi Anda; yang disimpan hanya total anonim seperti halaman yang dilihat, situs asal, negara, serta jenis browser dan perangkat."],
        ["Yang disimpan di browser Anda", "Hanya pilihan bahasa (cookie nowtop-locale, 1 tahun), pilihan mode terang/gelap (penyimpanan lokal), dan daftar yang terakhir Anda lihat (penyimpanan sesi). Semua itu hanya untuk kenyamanan dan tidak dipakai untuk pelacakan. Anda bisa menghapusnya kapan saja di pengaturan browser."],
        ["Catatan server", "Penyedia hosting kami dapat mencatat alamat IP, jenis browser, dan waktu akses untuk sementara demi keamanan dan penanganan gangguan."],
        ["Tautan ke situs lain", "Jika Anda membuka tautan ke situs berita, YouTube, atau situs lain, kebijakan privasi situs tersebut yang berlaku."],
        ["Perubahan", "Jika kebijakan ini berubah, kami akan memuat versi baru beserta tanggalnya di halaman ini. Jika kami menambahkan iklan, kami akan mengumumkannya di sini sebelum dimulai."],
        ["Kontak", "Untuk pertanyaan soal privasi, gunakan tautan kontak di bagian bawah halaman."],
      ],
    },
    terms: {
      title: "Ketentuan penggunaan",
      updated: "Terakhir diperbarui",
      sections: [
        ["Layanan", "Nowtop adalah layanan gratis yang mengumpulkan dan menampilkan daftar pencarian dan video yang sedang tren dari banyak negara. Isi dan fitur dapat berubah atau dihentikan tanpa pemberitahuan."],
        ["Konten tulisan AI", "Nama topik, ringkasan, frasa singkat, dan terjemahan ditulis oleh AI berdasarkan kata kunci dan judul berita publik. Isinya mungkin keliru atau sudah usang dan bukan karya jurnalistik. Periksa berita aslinya untuk hal yang penting."],
        ["Tanpa jaminan", "Layanan diberikan apa adanya. Kami tidak bertanggung jawab atas keputusan yang diambil berdasarkan informasi di situs ini atau kerugian yang timbul karenanya."],
        ["Hak", "Nama, judul, dan merek dagang dalam kata kunci adalah milik pemiliknya. Judul dan tautan berita milik masing-masing media. Data peringkat berasal dari data publik Google Trends, YouTube, Wikipedia (Wikimedia), dan Baidu."],
        ["Penggunaan yang wajar", "Jangan membebani layanan dengan akses otomatis massal, dan jangan menyebarkan isi situs ini dalam bentuk yang diubah atau menyesatkan."],
        ["Perubahan", "Jika ketentuan ini berubah, kami akan memuat versi baru beserta tanggalnya di halaman ini."],
      ],
    },
  },
  de: {
    privacy: {
      title: "Datenschutzerklärung",
      updated: "Zuletzt aktualisiert",
      sections: [
        ["Welche Daten wir erheben", "Nowtop hat keine Benutzerkonten und fragt weder nach deinem Namen noch nach deiner E-Mail-Adresse oder anderen Angaben, die dich identifizieren. Wir setzen keine Werbe-Tracking-Werkzeuge ein."],
        ["Besucherstatistik", "Um Besuche zu zählen, nutzen wir Cloudflare Web Analytics. Es setzt keine Cookies und identifiziert dich nicht; gespeichert werden nur anonyme Summen wie aufgerufene Seiten, verweisende Website, Land sowie Browser- und Gerätetyp."],
        ["Was in deinem Browser gespeichert wird", "Nur deine Sprachwahl (Cookie nowtop-locale, 1 Jahr), deine Wahl zwischen hellem und dunklem Modus (lokaler Speicher) und die zuletzt angesehene Liste (Sitzungsspeicher). Sie dienen nur der Bedienung und werden nicht zum Tracking verwendet. Du kannst sie jederzeit in den Browsereinstellungen löschen."],
        ["Server-Protokolle", "Unser Hosting-Anbieter kann zur Sicherheit und zur Behebung von Störungen IP-Adressen, Browsertyp und Zugriffszeit für kurze Zeit protokollieren."],
        ["Links zu anderen Websites", "Wenn du einem Link zu Nachrichtenseiten, YouTube oder anderen Websites folgst, gilt deren Datenschutzerklärung."],
        ["Änderungen", "Ändert sich diese Erklärung, veröffentlichen wir die neue Fassung mit Datum auf dieser Seite. Sollten wir Werbung einführen, kündigen wir das hier an, bevor es beginnt."],
        ["Kontakt", "Fragen zum Datenschutz kannst du über den Kontakt-Link unten auf der Seite stellen."],
      ],
    },
    terms: {
      title: "Nutzungsbedingungen",
      updated: "Zuletzt aktualisiert",
      sections: [
        ["Der Dienst", "Nowtop ist ein kostenloser Dienst, der öffentliche Listen mit Suchtrends und Trendvideos aus vielen Ländern sammelt und anzeigt. Inhalte und Funktionen können sich ohne Ankündigung ändern oder eingestellt werden."],
        ["Von KI verfasste Inhalte", "Themennamen, Zusammenfassungen, kurze Sätze und Übersetzungen schreibt eine KI auf Grundlage öffentlicher Suchbegriffe und Schlagzeilen. Sie können falsch oder veraltet sein und sind keine journalistische Berichterstattung. Prüfe Wichtiges in der Originalmeldung."],
        ["Keine Gewähr", "Der Dienst wird so bereitgestellt, wie er ist. Wir haften nicht für Entscheidungen, die auf Grundlage der Informationen dieser Website getroffen werden, oder für daraus entstehende Schäden."],
        ["Rechte", "Namen, Titel und Marken in Suchbegriffen gehören ihren Inhabern. Schlagzeilen und Links gehören den jeweiligen Medien. Die Ranking-Daten stammen aus öffentlichen Daten von Google Trends, YouTube, Wikipedia (Wikimedia) und Baidu."],
        ["Faire Nutzung", "Bitte überlaste den Dienst nicht mit automatisierten Massenabrufen und verbreite die Inhalte dieser Website nicht verändert oder irreführend."],
        ["Änderungen", "Ändern sich diese Bedingungen, veröffentlichen wir die neue Fassung mit Datum auf dieser Seite."],
      ],
    },
  },
  fr: {
    privacy: {
      title: "Politique de confidentialité",
      updated: "Dernière mise à jour",
      sections: [
        ["Ce que nous collectons", "Nowtop n'a pas de comptes et ne demande ni votre nom, ni votre adresse e-mail, ni aucune autre information permettant de vous identifier. Nous n'utilisons aucun outil de suivi publicitaire."],
        ["Statistiques de visite", "Pour compter les visites, nous utilisons Cloudflare Web Analytics. Il n'utilise pas de cookies et ne vous identifie pas ; il ne conserve que des totaux anonymes comme les pages vues, le site de provenance, le pays et le type de navigateur et d'appareil."],
        ["Ce qui est enregistré dans votre navigateur", "Uniquement la langue choisie (cookie nowtop-locale, 1 an), votre choix entre mode clair et sombre (stockage local) et la dernière liste consultée (stockage de session). Ils servent seulement au confort d'utilisation et ne sont pas utilisés pour le suivi. Vous pouvez les supprimer à tout moment dans les réglages de votre navigateur."],
        ["Journaux du serveur", "Notre hébergeur peut enregistrer brièvement l'adresse IP, le type de navigateur et l'heure d'accès, pour la sécurité et la résolution des pannes."],
        ["Liens vers d'autres sites", "Lorsque vous suivez un lien vers des sites d'actualité, YouTube ou d'autres sites, leur propre politique de confidentialité s'applique."],
        ["Modifications", "Si cette politique change, nous publierons la nouvelle version et sa date sur cette page. Si nous ajoutons de la publicité, nous l'annoncerons ici avant de commencer."],
        ["Contact", "Pour toute question sur la confidentialité, utilisez le lien de contact en bas de page."],
      ],
    },
    terms: {
      title: "Conditions d'utilisation",
      updated: "Dernière mise à jour",
      sections: [
        ["Le service", "Nowtop est un service gratuit qui rassemble et affiche les listes publiques de recherches et de vidéos en tendance de nombreux pays. Le contenu et les fonctionnalités peuvent changer ou s'arrêter sans préavis."],
        ["Contenu rédigé par IA", "Les noms de sujets, les résumés, les phrases courtes et les traductions sont rédigés par une IA à partir de termes de recherche et de titres d'actualité publics. Ils peuvent être erronés ou dépassés et ne constituent pas du journalisme. Vérifiez dans l'article d'origine toute information importante."],
        ["Absence de garantie", "Le service est fourni tel quel. Nous ne sommes pas responsables des décisions prises sur la base des informations de ce site ni des pertes qui pourraient en résulter."],
        ["Droits", "Les noms, titres et marques figurant dans les recherches appartiennent à leurs titulaires. Les titres et liens d'actualité appartiennent à leurs médias. Les données du classement proviennent de données publiques de Google Trends, YouTube, Wikipédia (Wikimedia) et Baidu."],
        ["Usage loyal", "Ne surchargez pas le service par des requêtes automatisées massives et ne diffusez pas le contenu de ce site sous une forme modifiée ou trompeuse."],
        ["Modifications", "Si ces conditions changent, nous publierons la nouvelle version et sa date sur cette page."],
      ],
    },
  },
};

// 유튜브 공식 API(YouTube API Services) 이용 조건에 따라 약관·방침에 넣는 문구 (마지막 항목 바로 앞에 붙는다)
const YT_TERMS = "https://www.youtube.com/t/terms";
const G_PRIVACY = "https://policies.google.com/privacy";
export const YOUTUBE: Record<Locale, { privacy: [string, string]; terms: [string, string] }> = {
  ko: {
    privacy: ["유튜브 API", `인기 영상 목록은 YouTube API 서비스로 가져옵니다. 이 과정에서 이용자의 유튜브 계정이나 개인정보에는 접근하지 않습니다. 구글의 개인정보 처리 방식은 Google 개인정보처리방침(${G_PRIVACY})을 참고해 주세요.`],
    terms: ["유튜브", `이 사이트는 YouTube API 서비스를 이용합니다. 이 사이트를 이용하면 YouTube 서비스 약관(${YT_TERMS})에도 동의하는 것으로 봅니다.`],
  },
  en: {
    privacy: ["YouTube API", `Trending video lists are fetched through YouTube API Services. This never accesses your YouTube account or personal data. For how Google handles data, see the Google Privacy Policy (${G_PRIVACY}).`],
    terms: ["YouTube", `This site uses YouTube API Services. By using this site, you also agree to be bound by the YouTube Terms of Service (${YT_TERMS}).`],
  },
  ja: {
    privacy: ["YouTube API", `急上昇動画の一覧はYouTube APIサービスを通じて取得しています。その際、利用者のYouTubeアカウントや個人情報にはアクセスしません。Googleによるデータの取り扱いについてはGoogleプライバシーポリシー（${G_PRIVACY}）をご覧ください。`],
    terms: ["YouTube", `本サイトはYouTube APIサービスを利用しています。本サイトを利用することで、YouTube利用規約（${YT_TERMS}）にも同意したものとみなされます。`],
  },
  zh: {
    privacy: ["YouTube API", `热门视频榜单通过 YouTube API 服务获取，过程中不会访问你的 YouTube 账号或个人信息。关于 Google 如何处理数据，请参阅 Google 隐私权政策（${G_PRIVACY}）。`],
    terms: ["YouTube", `本站使用 YouTube API 服务。使用本站即表示你同时同意受 YouTube 服务条款（${YT_TERMS}）的约束。`],
  },
  es: {
    privacy: ["API de YouTube", `Las listas de videos en tendencia se obtienen mediante los servicios de la API de YouTube. Esto nunca accede a tu cuenta de YouTube ni a tus datos personales. Para saber cómo trata Google los datos, consulta la Política de Privacidad de Google (${G_PRIVACY}).`],
    terms: ["YouTube", `Este sitio usa los servicios de la API de YouTube. Al usar este sitio, también aceptas quedar sujeto a las Condiciones de Servicio de YouTube (${YT_TERMS}).`],
  },
  pt: {
    privacy: ["API do YouTube", `As listas de vídeos em alta são obtidas pelos serviços da API do YouTube. Isso nunca acessa sua conta do YouTube nem seus dados pessoais. Para saber como o Google trata os dados, consulte a Política de Privacidade do Google (${G_PRIVACY}).`],
    terms: ["YouTube", `Este site usa os serviços da API do YouTube. Ao usar este site, você também concorda em cumprir os Termos de Serviço do YouTube (${YT_TERMS}).`],
  },
  id: {
    privacy: ["API YouTube", `Daftar video yang sedang tren diambil melalui Layanan API YouTube. Proses ini tidak pernah mengakses akun YouTube atau data pribadi Anda. Untuk cara Google menangani data, lihat Kebijakan Privasi Google (${G_PRIVACY}).`],
    terms: ["YouTube", `Situs ini menggunakan Layanan API YouTube. Dengan menggunakan situs ini, Anda juga setuju untuk terikat pada Persyaratan Layanan YouTube (${YT_TERMS}).`],
  },
  de: {
    privacy: ["YouTube-API", `Die Listen mit Trendvideos werden über die YouTube-API-Dienste abgerufen. Dabei wird nie auf dein YouTube-Konto oder deine persönlichen Daten zugegriffen. Wie Google mit Daten umgeht, steht in der Google-Datenschutzerklärung (${G_PRIVACY}).`],
    terms: ["YouTube", `Diese Website nutzt die YouTube-API-Dienste. Mit der Nutzung dieser Website stimmst du auch den Nutzungsbedingungen von YouTube (${YT_TERMS}) zu.`],
  },
  fr: {
    privacy: ["API YouTube", `Les listes de vidéos en tendance sont obtenues via les services d'API YouTube. Cela n'accède jamais à votre compte YouTube ni à vos données personnelles. Pour savoir comment Google traite les données, consultez les Règles de confidentialité de Google (${G_PRIVACY}).`],
    terms: ["YouTube", `Ce site utilise les services d'API YouTube. En utilisant ce site, vous acceptez également d'être lié par les Conditions d'utilisation de YouTube (${YT_TERMS}).`],
  },
};