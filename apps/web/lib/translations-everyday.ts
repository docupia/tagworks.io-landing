import type { Translation } from "./translations";

// Subscriptions and Health Record (2027-01-01): their Labs and Everyday Apps copy
// (the apps' own screens have a copy.ts each). Order: ja, es, de, zh.
export const EVERYDAY_TRANSLATIONS: Record<string, Translation> = {
  "Take notes, track spending and subscriptions, and keep up with your routines and health records. Free to use in your browser.": [
    "メモ、支出とサブスク、毎日のルーティンと健康履歴まで。ブラウザで無料で使えます。",
    "Toma notas, controla gastos y suscripciones, y lleva al día tus rutinas e historial de salud. Gratis en tu navegador.",
    "Notizen machen, Ausgaben und Abos im Blick behalten, Routinen und Krankengeschichte pflegen. Kostenlos im Browser.",
    "记笔记、管理支出和订阅，坚持日常习惯并保存健康档案。在浏览器中免费使用。",
  ],
  "See what all your subscriptions cost, what gets charged next, and which ones are worth cancelling.": [
    "サブスク代の合計、次の決済、解約を考えたいものがひと目でわかります。",
    "Mira cuánto cuestan todas tus suscripciones, qué se cobra después y cuáles conviene cancelar.",
    "Sieh, was alle deine Abos kosten, was als Nächstes abgebucht wird und welche du kündigen könntest.",
    "一眼看清所有订阅花多少钱、接下来扣哪一笔，以及哪些值得取消。",
  ],
  "Video, music, and now a handful of AI and developer services: each one is small, so nobody adds them up. I kept paying for things I no longer used. This app puts them in one list and points at the ones to look at first.": [
    "動画、音楽、今ではAIや開発サービスまで。ひとつひとつは小さな金額なので、合計することがありません。私も使わなくなったサービスに払い続けていました。そこで、ひとつの一覧にまとめ、先に見直すべきものを示すアプリを作りました。",
    "Vídeo, música y ahora varios servicios de IA y desarrollo: cada uno cuesta poco, así que nadie los suma. Yo seguía pagando cosas que ya no usaba. Esta aplicación las reúne en una lista y señala cuáles revisar primero.",
    "Video, Musik und inzwischen einige KI- und Entwicklerdienste: Jeder kostet wenig, also rechnet sie niemand zusammen. Ich zahlte weiter für Dinge, die ich nicht mehr nutzte. Diese App sammelt sie in einer Liste und zeigt, welche du zuerst prüfen solltest.",
    "视频、音乐，如今还有好几个 AI 和开发服务：每个都不贵，所以没人去加总。我自己也一直在为不再使用的服务付费。这个应用把它们放进一张列表，并指出应该先检查哪些。",
  ],
  "One total for a month and a year, even when charges come in different currencies.": [
    "通貨が違っても、月と年の合計をまとめて確認できます。",
    "Un solo total al mes y al año, aunque los cobros sean en monedas distintas.",
    "Eine Summe pro Monat und Jahr, auch bei Abbuchungen in verschiedenen Währungen.",
    "即使扣费货币不同，也能看到每月和每年的合计。",
  ],
  "Suggests what to cancel, with the reason: unused, overlapping, or a free trial about to turn paid.": [
    "使っていない、重なっている、無料体験がもうすぐ有料になるなど、理由を添えて解約候補を示します。",
    "Sugiere qué cancelar y por qué: sin uso, solapada o una prueba gratuita a punto de ser de pago.",
    "Schlägt mit Begründung vor, was du kündigen könntest: ungenutzt, doppelt oder eine Probezeit, die bald kostenpflichtig wird.",
    "给出可取消的候选并说明理由：没在用、有重复，或免费试用即将转为付费。",
  ],
  "Paste a card statement to find subscriptions you forgot. The text is read in your browser and never saved or sent.": [
    "カード明細を貼り付けると、忘れていたサブスクを見つけます。内容はブラウザ内で読むだけで、保存も送信もしません。",
    "Pega un extracto de la tarjeta para encontrar suscripciones olvidadas. El texto se lee en tu navegador y nunca se guarda ni se envía.",
    "Füge eine Kartenabrechnung ein, um vergessene Abos zu finden. Der Text wird in deinem Browser gelesen und nie gespeichert oder gesendet.",
    "粘贴信用卡账单即可找出被遗忘的订阅。内容只在浏览器中读取，不会保存或发送。",
  ],
  "No account needed, with a backup file to export. Log in to sync your list across devices if you want.": [
    "アカウントなしで使え、バックアップを書き出せます。希望すればログインして複数の端末で一覧を同期できます。",
    "Sin cuenta y con copia de seguridad exportable. Si quieres, inicia sesión para sincronizar la lista entre dispositivos.",
    "Ohne Konto nutzbar, mit exportierbarer Sicherung. Wenn du willst, melde dich an und synchronisiere die Liste zwischen Geräten.",
    "无需账号，可导出备份文件。需要的话，登录后可在多台设备间同步列表。",
  ],
  "Open Subscriptions": ["サブスク管理を開く", "Abrir Suscripciones", "Abos öffnen", "打开订阅管理"],
  "Find subscriptions to cancel": ["解約するサブスクを見つける", "Encuentra suscripciones que cancelar", "Abos zum Kündigen finden", "找出可取消的订阅"],
  "Keep your illnesses, injuries, operations and allergies in one place, with a summary ready to show a doctor.": [
    "病気、けが、手術、アレルギーの履歴をひとつにまとめ、病院で見せる要約をすぐに取り出せます。",
    "Reúne enfermedades, lesiones, operaciones y alergias en un solo lugar, con un resumen listo para el médico.",
    "Krankheiten, Verletzungen, Operationen und Allergien an einem Ort, mit fertiger Übersicht für die Arztpraxis.",
    "把疾病、受伤、手术和过敏史集中在一处，随时拿出给医生看的摘要。",
  ],
  "At the clinic I could never say exactly when something started or what I took last time. So this app keeps each illness or injury with its own timeline, and turns it all into one page when someone asks.": [
    "病院で、いつから具合が悪いのか、前回どの薬を飲んだのかを正確に答えられませんでした。そこで、病気やけがごとに経過を記録し、聞かれたときに1枚にまとめるアプリを作りました。",
    "En la consulta nunca sabía decir con exactitud cuándo empezó algo ni qué tomé la última vez. Por eso esta aplicación guarda cada enfermedad o lesión con su evolución y lo reúne todo en una página cuando te preguntan.",
    "In der Praxis konnte ich nie genau sagen, wann etwas begonnen hatte oder was ich zuletzt genommen hatte. Deshalb führt diese App zu jeder Krankheit oder Verletzung einen Verlauf und fasst auf Nachfrage alles auf einer Seite zusammen.",
    "在诊所里，我总说不准是什么时候开始的、上次吃了什么药。所以这个应用为每次疾病或受伤保留病程，并在需要时汇总成一页。",
  ],
  "Record each illness, injury, operation or allergy. Just the year is enough for old ones.": [
    "病気、けが、手術、アレルギーをそれぞれ記録。古いものは年だけでもかまいません。",
    "Registra cada enfermedad, lesión, operación o alergia. Para las antiguas basta con el año.",
    "Halte jede Krankheit, Verletzung, Operation oder Allergie fest. Bei alten genügt das Jahr.",
    "分别记录每次疾病、受伤、手术或过敏。年代久远的只填年份即可。",
  ],
  "Add visits, symptoms, tests and medicines to its timeline, and search all of it.": [
    "受診、症状、検査、薬を経過に書き足し、すべてを検索できます。",
    "Añade visitas, síntomas, pruebas y medicamentos a su evolución y busca en todo.",
    "Ergänze Arztbesuche, Symptome, Untersuchungen und Medikamente im Verlauf und durchsuche alles.",
    "把就诊、症状、检查和用药补充到病程中，并可全部搜索。",
  ],
  "Copy a one-page summary for the doctor: allergies, current conditions, medicines and operations.": [
    "アレルギー、治療中の病気、服用中の薬、手術歴を1枚にまとめてコピーできます。",
    "Copia un resumen de una página para el médico: alergias, problemas actuales, medicamentos y operaciones.",
    "Kopiere eine einseitige Übersicht für die Praxis: Allergien, aktuelle Erkrankungen, Medikamente und Operationen.",
    "复制一页摘要给医生看：过敏、当前疾病、用药和手术史。",
  ],
  "Records stay in your browser and are never sent to a server. It records only; it doesn't diagnose.": [
    "記録はブラウザだけに保存され、サーバーには送信されません。記録するだけで、診断はしません。",
    "Los registros se quedan en tu navegador y nunca se envían a un servidor. Solo registra; no diagnostica.",
    "Die Einträge bleiben in deinem Browser und werden nie an einen Server gesendet. Die App dokumentiert nur, sie stellt keine Diagnosen.",
    "记录只保存在浏览器中，不会发送到服务器。仅用于记录，不做诊断。",
  ],
  "Open Health Record": ["健康履歴を開く", "Abrir Historial de salud", "Krankengeschichte öffnen", "打开健康档案"],
  "Keep your health history": ["病気やけがの記録を残す", "Guarda tu historial de salud", "Krankengeschichte festhalten", "保存健康档案"],
};
