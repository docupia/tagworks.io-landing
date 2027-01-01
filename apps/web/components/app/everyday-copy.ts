// Text shared by the newer everyday apps (Subscriptions, Health Record), in every site language.
import type { Locale } from "@/lib/i18n";

export interface EverydayCopy {
  loading: string; settings: string; close: string; save: string; cancel: string; edit: string; remove: string; saved: string; notSaved: string;
  backup: string; exportFile: string; importFile: string; importConfirm: string; importFailed: string; imported: string; reset: string; resetConfirm: string;
}

export const EVERYDAY_COPY: Record<Locale, EverydayCopy> = {
  ko: {
    loading: "불러오는 중…", settings: "설정", close: "닫기", save: "저장", cancel: "취소", edit: "수정", remove: "삭제", saved: "저장했어요.",
    notSaved: "이 브라우저에 저장하지 못했어요. 저장 공간이나 비공개 모드를 확인해 주세요.",
    backup: "백업", exportFile: "백업 파일 내보내기", importFile: "백업 파일 가져오기", importConfirm: "지금 기록을 백업 파일 내용으로 바꿀까요?",
    importFailed: "이 앱의 백업 파일이 아니에요.", imported: "백업을 불러왔어요.", reset: "모두 지우기", resetConfirm: "이 기기의 기록을 모두 지울까요? 되돌릴 수 없어요.",
  },
  en: {
    loading: "Loading…", settings: "Settings", close: "Close", save: "Save", cancel: "Cancel", edit: "Edit", remove: "Delete", saved: "Saved.",
    notSaved: "This browser couldn't save it. Check storage space or private browsing.",
    backup: "Backup", exportFile: "Export backup file", importFile: "Import backup file", importConfirm: "Replace the current records with the backup file?",
    importFailed: "That isn't a backup file from this app.", imported: "Backup loaded.", reset: "Delete everything", resetConfirm: "Delete every record on this device? This can't be undone.",
  },
  ja: {
    loading: "読み込み中…", settings: "設定", close: "閉じる", save: "保存", cancel: "キャンセル", edit: "編集", remove: "削除", saved: "保存しました。",
    notSaved: "このブラウザに保存できませんでした。空き容量やプライベートモードを確認してください。",
    backup: "バックアップ", exportFile: "バックアップを書き出す", importFile: "バックアップを読み込む", importConfirm: "今の記録をバックアップの内容に置き換えますか？",
    importFailed: "このアプリのバックアップファイルではありません。", imported: "バックアップを読み込みました。", reset: "すべて削除", resetConfirm: "この端末の記録をすべて削除しますか？元に戻せません。",
  },
  es: {
    loading: "Cargando…", settings: "Ajustes", close: "Cerrar", save: "Guardar", cancel: "Cancelar", edit: "Editar", remove: "Eliminar", saved: "Guardado.",
    notSaved: "Este navegador no pudo guardarlo. Revisa el espacio o el modo privado.",
    backup: "Copia de seguridad", exportFile: "Exportar copia", importFile: "Importar copia", importConfirm: "¿Sustituir los registros actuales por la copia?",
    importFailed: "No es una copia de esta aplicación.", imported: "Copia cargada.", reset: "Eliminar todo", resetConfirm: "¿Eliminar todos los registros de este dispositivo? No se puede deshacer.",
  },
  de: {
    loading: "Wird geladen…", settings: "Einstellungen", close: "Schließen", save: "Speichern", cancel: "Abbrechen", edit: "Bearbeiten", remove: "Löschen", saved: "Gespeichert.",
    notSaved: "Dieser Browser konnte es nicht speichern. Prüfe Speicherplatz oder privaten Modus.",
    backup: "Sicherung", exportFile: "Sicherung exportieren", importFile: "Sicherung importieren", importConfirm: "Aktuelle Einträge durch die Sicherung ersetzen?",
    importFailed: "Das ist keine Sicherung dieser App.", imported: "Sicherung geladen.", reset: "Alles löschen", resetConfirm: "Alle Einträge auf diesem Gerät löschen? Das lässt sich nicht rückgängig machen.",
  },
  zh: {
    loading: "加载中…", settings: "设置", close: "关闭", save: "保存", cancel: "取消", edit: "编辑", remove: "删除", saved: "已保存。",
    notSaved: "此浏览器无法保存。请检查存储空间或无痕模式。",
    backup: "备份", exportFile: "导出备份文件", importFile: "导入备份文件", importConfirm: "用备份文件替换当前记录吗？",
    importFailed: "这不是本应用的备份文件。", imported: "备份已载入。", reset: "全部删除", resetConfirm: "删除此设备上的所有记录吗？无法撤销。",
  },
};
