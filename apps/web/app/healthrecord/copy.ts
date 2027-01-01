// Health Record screen text in every site language, kept inside this folder like the other apps.
// {n} is a number.
import type { Locale } from "@/lib/i18n";
import type { ConditionKind, EventKind, Filter, State } from "./history";

export interface HealthRecordCopy {
  title: string; add: string; heroLabel: string; heroCount: string; nextVisit: string; noVisit: string;
  emptyTitle: string; emptyBody: string; storageNote: string; disclaimer: string;
  summaryTitle: string; summaryBody: string; summaryOpen: string; summaryCopy: string; summaryCopied: string; summaryNote: string;
  summary: { title: string; allergies: string; current: string; medicines: string; surgeries: string; past: string; none: string };
  blood: string; unknown: string;
  listTitle: string; search: string; noMatch: string; filters: Record<Filter["state"], string>;
  kinds: Record<ConditionKind, string>; states: Record<State, string>; eventKinds: Record<EventKind, string>;
  name: string; namePlaceholder: string; kind: string; state: string; start: string; startHint: string; end: string; year: string; month: string; day: string;
  part: string; partPlaceholder: string; place: string; medicines: string; medicinesPlaceholder: string; memo: string;
  timeline: string; addEvent: string; date: string; eventKind: string; eventPlaceholder: string;
  invalidName: string; invalidStart: string; invalidEnd: string; invalidEvent: string; removeConfirm: string; removeEventConfirm: string;
  metaTitle: string; metaDescription: string;
}

export const HEALTH_RECORD_COPY: Record<Locale, HealthRecordCopy> = {
  ko: {
    title: "건강 이력", add: "이력 추가", heroLabel: "지금 치료·관리 중", heroCount: "{n}건", nextVisit: "다음 진료", noVisit: "잡아 둔 다음 진료가 없어요.",
    emptyTitle: "아팠던 기록을 한곳에", emptyBody: "질병, 부상, 수술, 알레르기를 적어 두고 진료와 증상을 이어서 기록하세요. \"언제부터 아팠어요?\", \"먹는 약 있어요?\"라는 질문에 바로 답할 수 있어요.",
    storageNote: "기록은 이 기기(브라우저)에만 저장되고 서버로 보내지 않아요. 브라우저 데이터를 지우면 사라지니 백업 파일을 내보내 두세요. 백업 파일에는 건강 기록이 그대로 들어 있어요.",
    disclaimer: "기록을 돕는 앱이에요. 진단이나 치료 조언은 하지 않아요.",
    summaryTitle: "병원에서 보여 줄 요약", summaryBody: "알레르기, 치료 중인 병, 먹는 약, 수술 이력을 한 장으로 모아요.", summaryOpen: "요약 보기", summaryCopy: "복사하기", summaryCopied: "요약을 복사했어요.",
    summaryNote: "직접 적은 내용만 모은 것이에요. 보여 주기 전에 빠진 것이 없는지 확인하세요.",
    summary: { title: "건강 이력 요약", allergies: "알레르기", current: "치료·관리 중", medicines: "먹는 약", surgeries: "수술", past: "지난 병·부상", none: "적어 둔 내용 없음" },
    blood: "혈액형", unknown: "모름",
    listTitle: "전체 이력", search: "이름, 부위, 병원, 기록 내용 검색", noMatch: "조건에 맞는 이력이 없어요.", filters: { all: "전체", current: "진행 중", resolved: "끝남" },
    kinds: { illness: "질병", injury: "부상", surgery: "수술", allergy: "알레르기", vaccine: "예방접종", checkup: "건강검진", other: "기타" },
    states: { active: "치료 중", managing: "꾸준히 관리", resolved: "끝남" },
    eventKinds: { visit: "진료", symptom: "증상", medicine: "약", test: "검사", treatment: "치료", note: "메모" },
    name: "이름", namePlaceholder: "예: 발목 염좌, 비염", kind: "종류", state: "상태", start: "시작한 때", startHint: "연도만 적어도 돼요. 기억나는 만큼 고르세요.", end: "끝난 때", year: "연도", month: "월", day: "일",
    part: "부위", partPlaceholder: "예: 왼쪽 발목", place: "병원·의사", medicines: "지금 먹는 약", medicinesPlaceholder: "약 이름과 용량", memo: "메모",
    timeline: "경과 기록", addEvent: "기록 추가", date: "날짜", eventKind: "기록 종류", eventPlaceholder: "진료 내용, 증상 변화, 검사 결과 등을 적으세요",
    invalidName: "이름을 적어 주세요.", invalidStart: "시작한 때를 확인해 주세요. 오늘까지의 날짜여야 해요.", invalidEnd: "끝난 때를 확인해 주세요. 시작한 뒤부터 오늘까지여야 해요.", invalidEvent: "오늘까지의 날짜와 내용을 적어 주세요.",
    removeConfirm: "이 이력과 경과 기록을 모두 삭제할까요? 되돌릴 수 없어요.", removeEventConfirm: "이 기록을 삭제할까요?",
    metaTitle: "건강 이력 — 질병·부상 기록장 | TagWorks", metaDescription: "질병, 부상, 수술, 알레르기와 진료 경과를 내 기기에만 기록하고, 병원에서 보여 줄 요약을 바로 만들어요.",
  },
  en: {
    title: "Health Record", add: "Add record", heroLabel: "Being treated or managed now", heroCount: "{n}", nextVisit: "Next visit", noVisit: "No next visit noted.",
    emptyTitle: "Your health history in one place", emptyBody: "Write down illnesses, injuries, operations and allergies, then add visits and symptoms as they happen. When someone asks \"When did it start?\" or \"Are you taking anything?\", you have the answer.",
    storageNote: "Records stay on this device, in this browser, and are never sent to a server. Clearing browser data erases them, so export a backup file. The file contains your health records as they are.",
    disclaimer: "This app helps you keep records. It doesn't diagnose or give treatment advice.",
    summaryTitle: "Summary for the doctor", summaryBody: "Allergies, current conditions, medicines and operations on one page.", summaryOpen: "View summary", summaryCopy: "Copy", summaryCopied: "Summary copied.",
    summaryNote: "It holds only what you wrote. Check that nothing is missing before you show it.",
    summary: { title: "Health summary", allergies: "Allergies", current: "Current conditions", medicines: "Medicines", surgeries: "Operations", past: "Past illnesses and injuries", none: "Nothing recorded" },
    blood: "Blood type", unknown: "Unknown",
    listTitle: "All records", search: "Search names, body parts, hospitals, notes", noMatch: "No matching records.", filters: { all: "All", current: "Ongoing", resolved: "Over" },
    kinds: { illness: "Illness", injury: "Injury", surgery: "Operation", allergy: "Allergy", vaccine: "Vaccination", checkup: "Check-up", other: "Other" },
    states: { active: "In treatment", managing: "Long-term", resolved: "Over" },
    eventKinds: { visit: "Visit", symptom: "Symptom", medicine: "Medicine", test: "Test", treatment: "Treatment", note: "Note" },
    name: "Name", namePlaceholder: "e.g. ankle sprain, hay fever", kind: "Kind", state: "State", start: "Started", startHint: "Just the year is fine. Pick as much as you remember.", end: "Ended", year: "Year", month: "Month", day: "Day",
    part: "Body part", partPlaceholder: "e.g. left ankle", place: "Hospital or doctor", medicines: "Medicines now", medicinesPlaceholder: "Name and dose", memo: "Note",
    timeline: "Timeline", addEvent: "Add entry", date: "Date", eventKind: "Entry kind", eventPlaceholder: "What was said, how it feels, test results…",
    invalidName: "Enter a name.", invalidStart: "Check when it started. It can't be after today.", invalidEnd: "Check when it ended. It must be between the start and today.", invalidEvent: "Enter some text and a date up to today.",
    removeConfirm: "Delete this record and its whole timeline? This can't be undone.", removeEventConfirm: "Delete this entry?",
    metaTitle: "Health Record — illnesses and injuries in one place | TagWorks", metaDescription: "Keep illnesses, injuries, operations, allergies and visits on your own device, with a summary ready for the doctor.",
  },
  ja: {
    title: "健康履歴", add: "履歴を追加", heroLabel: "治療・管理中", heroCount: "{n}件", nextVisit: "次の受診", noVisit: "次の受診予定はありません。",
    emptyTitle: "病気やけがの記録をひとつに", emptyBody: "病気、けが、手術、アレルギーを書き留め、受診や症状を続けて記録できます。「いつからですか？」「飲んでいる薬は？」にすぐ答えられます。",
    storageNote: "記録はこの端末のブラウザだけに保存され、サーバーには送信されません。ブラウザのデータを消すと失われるため、バックアップを書き出してください。ファイルには健康記録がそのまま入っています。",
    disclaimer: "記録を助けるアプリです。診断や治療の助言は行いません。",
    summaryTitle: "病院で見せる要約", summaryBody: "アレルギー、治療中の病気、服用中の薬、手術歴を1枚にまとめます。", summaryOpen: "要約を見る", summaryCopy: "コピー", summaryCopied: "要約をコピーしました。",
    summaryNote: "自分で書いた内容だけをまとめたものです。見せる前に抜けがないか確認してください。",
    summary: { title: "健康履歴の要約", allergies: "アレルギー", current: "治療・管理中", medicines: "服用中の薬", surgeries: "手術", past: "過去の病気・けが", none: "記録なし" },
    blood: "血液型", unknown: "不明",
    listTitle: "すべての履歴", search: "名前・部位・病院・記録を検索", noMatch: "条件に合う履歴がありません。", filters: { all: "すべて", current: "継続中", resolved: "終了" },
    kinds: { illness: "病気", injury: "けが", surgery: "手術", allergy: "アレルギー", vaccine: "予防接種", checkup: "健康診断", other: "その他" },
    states: { active: "治療中", managing: "長期管理", resolved: "終了" },
    eventKinds: { visit: "受診", symptom: "症状", medicine: "薬", test: "検査", treatment: "治療", note: "メモ" },
    name: "名前", namePlaceholder: "例: 足首の捻挫、花粉症", kind: "種類", state: "状態", start: "始まった時期", startHint: "年だけでもかまいません。覚えている範囲で選んでください。", end: "終わった時期", year: "年", month: "月", day: "日",
    part: "部位", partPlaceholder: "例: 左足首", place: "病院・医師", medicines: "服用中の薬", medicinesPlaceholder: "薬の名前と用量", memo: "メモ",
    timeline: "経過の記録", addEvent: "記録を追加", date: "日付", eventKind: "記録の種類", eventPlaceholder: "診察の内容、症状の変化、検査結果など",
    invalidName: "名前を入力してください。", invalidStart: "始まった時期を確認してください。今日までの日付にしてください。", invalidEnd: "終わった時期を確認してください。開始から今日までの間にしてください。", invalidEvent: "今日までの日付と内容を入力してください。",
    removeConfirm: "この履歴と経過の記録をすべて削除しますか？元に戻せません。", removeEventConfirm: "この記録を削除しますか？",
    metaTitle: "健康履歴 — 病気とけがの記録帳 | TagWorks", metaDescription: "病気、けが、手術、アレルギー、受診の経過を自分の端末だけに記録し、病院で見せる要約をすぐに作れます。",
  },
  es: {
    title: "Historial de salud", add: "Añadir registro", heroLabel: "En tratamiento o control", heroCount: "{n}", nextVisit: "Próxima visita", noVisit: "Sin próxima visita anotada.",
    emptyTitle: "Tu historial de salud en un solo lugar", emptyBody: "Anota enfermedades, lesiones, operaciones y alergias, y añade visitas y síntomas según ocurran. Cuando te pregunten «¿Desde cuándo?» o «¿Toma algo?», tendrás la respuesta.",
    storageNote: "Los registros se quedan en este dispositivo, en este navegador, y nunca se envían a un servidor. Si borras los datos del navegador se pierden, así que exporta una copia. El archivo contiene tus registros de salud tal cual.",
    disclaimer: "Esta aplicación ayuda a llevar registros. No diagnostica ni da consejos de tratamiento.",
    summaryTitle: "Resumen para el médico", summaryBody: "Alergias, problemas actuales, medicamentos y operaciones en una página.", summaryOpen: "Ver resumen", summaryCopy: "Copiar", summaryCopied: "Resumen copiado.",
    summaryNote: "Solo contiene lo que tú escribiste. Comprueba que no falte nada antes de enseñarlo.",
    summary: { title: "Resumen de salud", allergies: "Alergias", current: "Problemas actuales", medicines: "Medicamentos", surgeries: "Operaciones", past: "Enfermedades y lesiones pasadas", none: "Nada anotado" },
    blood: "Grupo sanguíneo", unknown: "No lo sé",
    listTitle: "Todos los registros", search: "Buscar nombre, zona, hospital o notas", noMatch: "Ningún registro coincide.", filters: { all: "Todos", current: "En curso", resolved: "Terminados" },
    kinds: { illness: "Enfermedad", injury: "Lesión", surgery: "Operación", allergy: "Alergia", vaccine: "Vacuna", checkup: "Revisión", other: "Otro" },
    states: { active: "En tratamiento", managing: "A largo plazo", resolved: "Terminado" },
    eventKinds: { visit: "Visita", symptom: "Síntoma", medicine: "Medicamento", test: "Prueba", treatment: "Tratamiento", note: "Nota" },
    name: "Nombre", namePlaceholder: "p. ej. esguince de tobillo, rinitis", kind: "Tipo", state: "Estado", start: "Empezó", startHint: "Basta con el año. Elige lo que recuerdes.", end: "Terminó", year: "Año", month: "Mes", day: "Día",
    part: "Parte del cuerpo", partPlaceholder: "p. ej. tobillo izquierdo", place: "Hospital o médico", medicines: "Medicamentos actuales", medicinesPlaceholder: "Nombre y dosis", memo: "Nota",
    timeline: "Evolución", addEvent: "Añadir entrada", date: "Fecha", eventKind: "Tipo de entrada", eventPlaceholder: "Qué te dijeron, cómo te sientes, resultados…",
    invalidName: "Escribe un nombre.", invalidStart: "Revisa cuándo empezó. No puede ser posterior a hoy.", invalidEnd: "Revisa cuándo terminó. Debe estar entre el inicio y hoy.", invalidEvent: "Escribe un texto y una fecha hasta hoy.",
    removeConfirm: "¿Eliminar este registro y toda su evolución? No se puede deshacer.", removeEventConfirm: "¿Eliminar esta entrada?",
    metaTitle: "Historial de salud: enfermedades y lesiones en un lugar | TagWorks", metaDescription: "Guarda enfermedades, lesiones, operaciones, alergias y visitas en tu propio dispositivo, con un resumen listo para el médico.",
  },
  de: {
    title: "Krankengeschichte", add: "Eintrag hinzufügen", heroLabel: "Derzeit in Behandlung", heroCount: "{n}", nextVisit: "Nächster Termin", noVisit: "Kein nächster Termin notiert.",
    emptyTitle: "Deine Krankengeschichte an einem Ort", emptyBody: "Notiere Krankheiten, Verletzungen, Operationen und Allergien und ergänze Arztbesuche und Symptome. Auf „Seit wann?“ oder „Nehmen Sie Medikamente?“ hast du dann sofort die Antwort.",
    storageNote: "Die Einträge bleiben auf diesem Gerät in diesem Browser und werden nie an einen Server gesendet. Wer Browserdaten löscht, löscht sie mit. Exportiere deshalb eine Sicherung. Die Datei enthält deine Gesundheitsdaten im Klartext.",
    disclaimer: "Diese App hilft beim Dokumentieren. Sie stellt keine Diagnosen und gibt keine Behandlungsempfehlungen.",
    summaryTitle: "Übersicht für die Arztpraxis", summaryBody: "Allergien, aktuelle Erkrankungen, Medikamente und Operationen auf einer Seite.", summaryOpen: "Übersicht ansehen", summaryCopy: "Kopieren", summaryCopied: "Übersicht kopiert.",
    summaryNote: "Sie enthält nur, was du eingetragen hast. Prüfe vor dem Zeigen, ob etwas fehlt.",
    summary: { title: "Gesundheitsübersicht", allergies: "Allergien", current: "Aktuelle Erkrankungen", medicines: "Medikamente", surgeries: "Operationen", past: "Frühere Krankheiten und Verletzungen", none: "Nichts eingetragen" },
    blood: "Blutgruppe", unknown: "Unbekannt",
    listTitle: "Alle Einträge", search: "Name, Körperteil, Klinik oder Notiz suchen", noMatch: "Keine passenden Einträge.", filters: { all: "Alle", current: "Laufend", resolved: "Beendet" },
    kinds: { illness: "Krankheit", injury: "Verletzung", surgery: "Operation", allergy: "Allergie", vaccine: "Impfung", checkup: "Vorsorge", other: "Sonstiges" },
    states: { active: "In Behandlung", managing: "Langfristig", resolved: "Beendet" },
    eventKinds: { visit: "Arztbesuch", symptom: "Symptom", medicine: "Medikament", test: "Untersuchung", treatment: "Behandlung", note: "Notiz" },
    name: "Name", namePlaceholder: "z. B. Knöchelverstauchung, Heuschnupfen", kind: "Art", state: "Status", start: "Beginn", startHint: "Das Jahr genügt. Wähle so viel, wie du noch weißt.", end: "Ende", year: "Jahr", month: "Monat", day: "Tag",
    part: "Körperteil", partPlaceholder: "z. B. linker Knöchel", place: "Klinik oder Arzt", medicines: "Aktuelle Medikamente", medicinesPlaceholder: "Name und Dosis", memo: "Notiz",
    timeline: "Verlauf", addEvent: "Eintrag ergänzen", date: "Datum", eventKind: "Art des Eintrags", eventPlaceholder: "Was besprochen wurde, wie es dir geht, Befunde…",
    invalidName: "Gib einen Namen ein.", invalidStart: "Prüfe den Beginn. Er darf nicht nach heute liegen.", invalidEnd: "Prüfe das Ende. Es muss zwischen Beginn und heute liegen.", invalidEvent: "Gib einen Text und ein Datum bis heute ein.",
    removeConfirm: "Diesen Eintrag samt Verlauf löschen? Das lässt sich nicht rückgängig machen.", removeEventConfirm: "Diesen Eintrag löschen?",
    metaTitle: "Krankengeschichte — Krankheiten und Verletzungen an einem Ort | TagWorks", metaDescription: "Halte Krankheiten, Verletzungen, Operationen, Allergien und Arztbesuche nur auf deinem Gerät fest, mit fertiger Übersicht für die Praxis.",
  },
  zh: {
    title: "健康档案", add: "添加记录", heroLabel: "正在治疗或管理", heroCount: "{n} 项", nextVisit: "下次就诊", noVisit: "没有记录下次就诊。",
    emptyTitle: "把病史集中在一处", emptyBody: "记录疾病、受伤、手术和过敏，并持续补充就诊和症状。当被问到“什么时候开始的？”“在吃什么药？”时，可以马上回答。",
    storageNote: "记录只保存在此设备的浏览器中，不会发送到服务器。清除浏览器数据会丢失记录，请导出备份文件。备份文件中包含原样的健康记录。",
    disclaimer: "本应用只帮助记录，不提供诊断或治疗建议。",
    summaryTitle: "给医生看的摘要", summaryBody: "把过敏、正在治疗的疾病、用药和手术史汇总成一页。", summaryOpen: "查看摘要", summaryCopy: "复制", summaryCopied: "摘要已复制。",
    summaryNote: "只汇总了你自己填写的内容。出示前请确认没有遗漏。",
    summary: { title: "健康摘要", allergies: "过敏", current: "正在治疗或管理", medicines: "正在服用的药", surgeries: "手术", past: "过去的疾病和受伤", none: "没有记录" },
    blood: "血型", unknown: "不清楚",
    listTitle: "全部记录", search: "搜索名称、部位、医院或内容", noMatch: "没有符合条件的记录。", filters: { all: "全部", current: "进行中", resolved: "已结束" },
    kinds: { illness: "疾病", injury: "受伤", surgery: "手术", allergy: "过敏", vaccine: "疫苗接种", checkup: "体检", other: "其他" },
    states: { active: "治疗中", managing: "长期管理", resolved: "已结束" },
    eventKinds: { visit: "就诊", symptom: "症状", medicine: "用药", test: "检查", treatment: "治疗", note: "备注" },
    name: "名称", namePlaceholder: "例如：脚踝扭伤、鼻炎", kind: "类型", state: "状态", start: "开始时间", startHint: "只填年份也可以，按记得的程度选择。", end: "结束时间", year: "年", month: "月", day: "日",
    part: "部位", partPlaceholder: "例如：左脚踝", place: "医院或医生", medicines: "目前用药", medicinesPlaceholder: "药名和剂量", memo: "备注",
    timeline: "病程记录", addEvent: "添加病程", date: "日期", eventKind: "记录类型", eventPlaceholder: "就诊内容、症状变化、检查结果等",
    invalidName: "请填写名称。", invalidStart: "请检查开始时间，不能晚于今天。", invalidEnd: "请检查结束时间，须在开始时间与今天之间。", invalidEvent: "请填写内容和不晚于今天的日期。",
    removeConfirm: "删除这条记录及其全部病程吗？无法撤销。", removeEventConfirm: "删除这条病程吗？",
    metaTitle: "健康档案 — 疾病与受伤记录 | TagWorks", metaDescription: "把疾病、受伤、手术、过敏和就诊经过只记录在自己的设备上，并随时生成给医生看的摘要。",
  },
};
