/** Règles des pièces jointes de la messagerie (identiques à celles du serveur). */

/** Types acceptés (mêmes règles que le serveur : 10 Mo maximum). */
export const ATTACH_MAX_BYTES = 10 * 1024 * 1024;
export const ACCEPT_IMAGES = "image/jpeg,image/png,image/webp,image/gif";
export const ACCEPT_DOCUMENTS =
  ".pdf,.doc,.docx,.xls,.xlsx,.txt,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/plain";

const ALLOWED_EXT = ["jpg", "jpeg", "png", "webp", "gif", "pdf", "doc", "docx", "xls", "xlsx", "txt"];

/** Contrôle avant envoi : message d'erreur, ou null si le fichier est accepté. */
export function checkAttachment(file: { name: string; size: number }): string | null {
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  if (!ALLOWED_EXT.includes(ext)) return "Ce type de fichier n’est pas accepté (photos, PDF, Word, Excel ou texte).";
  if (file.size > ATTACH_MAX_BYTES) return "Le fichier dépasse 10 Mo.";
  return null;
}

export function fileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} o`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} Ko`;
  return `${(bytes / 1024 / 1024).toFixed(1).replace(".", ",")} Mo`;
}
