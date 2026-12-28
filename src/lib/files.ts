/**
 * Attached files. In the demo they live in this browser's IndexedDB. For a signed-in company they are also sent to the
 * company's private storage, and the browser keeps a copy (see file-cloud.ts).
 */
import { safeToShow, type CloudFiles } from "./file-cloud";

const DB = "whscomply-files";
const STORE = "files";

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function run<T>(
  mode: IDBTransactionMode,
  fn: (s: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const db = await open();
  return new Promise<T>((resolve, reject) => {
    const tx = db.transaction(STORE, mode);
    const req = fn(tx.objectStore(STORE));
    tx.oncomplete = () => {
      db.close();
      resolve(req.result);
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error);
    };
  });
}

const device = {
  get: (key: string) => run<Blob | undefined>("readonly", (s) => s.get(key)),
  put: (key: string, file: Blob) => run("readwrite", (s) => s.put(file, key)),
  delete: (key: string) => run("readwrite", (s) => s.delete(key)),
};
export const deviceFiles = device;

let cloud: CloudFiles | null = null;
/** set when a company workspace is open, and cleared for the demo */
export const setFileCloud = (next: CloudFiles | null) => {
  cloud = next;
};

export const putFile = (id: string, file: Blob) => (cloud ? cloud.put(id, file) : device.put(id, file));
export const getFile = (id: string) => (cloud ? cloud.get(id) : device.get(id));
export const deleteFile = (id: string) => (cloud ? cloud.delete(id) : device.delete(id));

const keys = () => run<IDBValidKey[]>("readonly", (s) => s.getAllKeys());

/** empties the demo's files. A company's files are not touched. */
export async function clearFiles() {
  for (const k of await keys()) if (!String(k).startsWith("org:")) await device.delete(String(k));
}

const WAITING = "whscomply-uploads-";
/** the files a company has added on this device that are still to be sent */
export const waitingList = (org: string) => ({
  read: (): string[] => {
    try {
      return JSON.parse(localStorage.getItem(WAITING + org) ?? "[]");
    } catch {
      return [];
    }
  },
  write: (ids: string[]) => localStorage.setItem(WAITING + org, JSON.stringify(ids)),
});

/** on signing out, take company files off this device, keeping any that have not been sent yet */
export async function forgetCachedFiles() {
  for (const k of await keys()) {
    const [prefix, org, id] = String(k).split(":");
    if (prefix === "org" && !waitingList(org).read().includes(id)) await device.delete(String(k));
  }
}

export const MAX_FILE_BYTES = 10 * 1024 * 1024;
export const ACCEPT = ".pdf,.png,.jpg,.jpeg,.heic,.doc,.docx,.xls,.xlsx,.txt";

export function formatSize(bytes?: number) {
  if (!bytes) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

/** Open a stored file. Returns false if it cannot be found. Call it straight from a tap or click. */
export async function openFile(fileId: string, name = "file"): Promise<boolean> {
  if (!fileId) return false;
  // a company file may take a moment to arrive, so the tab is opened now, while the browser still allows it
  const tab = cloud ? window.open("", "_blank") : null;
  if (tab) tab.opener = null;
  const blob = await getFile(fileId).catch(() => undefined);
  if (!blob) {
    tab?.close();
    return false;
  }
  const url = URL.createObjectURL(blob);
  if (!safeToShow(blob.type)) {
    tab?.close();
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    a.click();
  } else if (tab) tab.location.href = url;
  else window.open(url, "_blank", "noopener");
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
  return true;
}

export type Attachment = {
  id: string;
  name: string;
  mime: string;
  size: number;
};

const uidf = () =>
  Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-3);

/** Stores a file and returns the small record kept on the item. */
export async function saveAttachment(file: File): Promise<Attachment> {
  if (file.size > MAX_FILE_BYTES)
    throw new Error(`${file.name} is over 10 MB.`);
  const id = uidf();
  await putFile(id, file);
  return { id, name: file.name, mime: file.type, size: file.size };
}

/**
 * Phone photos are 3 to 12 MB. Before one is saved it is shrunk to at most 2000 px on its longest side and re-saved as a
 * JPEG, with its rotation applied, which is plenty for a site record and about a tenth of the size. Anything that cannot
 * be read as a picture is left as it is.
 */
export async function prepareImage(file: File, maxSide = 2000, quality = 0.85): Promise<File> {
  if (!file.type.startsWith("image/") || file.type === "image/gif" || file.type === "image/svg+xml") return file;
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
    // a small picture that is already a JPEG is not worth re-encoding
    if (scale === 1 && file.type === "image/jpeg" && file.size < 1_500_000) {
      bitmap.close();
      return file;
    }
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", quality));
    if (!blob || blob.size >= file.size) return file;
    return new File([blob], file.name.replace(/\.[a-z0-9]+$/i, "") + ".jpg", { type: "image/jpeg", lastModified: file.lastModified });
  } catch {
    return file;
  }
}
