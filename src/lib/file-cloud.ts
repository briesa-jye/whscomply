/**
 * A signed-in company's files. Each one is kept on the device first, then sent to the company's folder, so adding a photo
 * on a site with no signal still works. A file that has not been sent stays in a waiting list until it has.
 */

export type FileRemote = {
  upload(id: string, file: Blob): Promise<void>;
  download(id: string): Promise<Blob | undefined>;
  /** ids of every file the company already has */
  list(): Promise<string[]>;
};

/** the device's own store */
export type LocalFiles = {
  get(key: string): Promise<Blob | undefined>;
  put(key: string, file: Blob): Promise<unknown>;
  delete(key: string): Promise<unknown>;
};

export type Waiting = { read(): string[]; write(ids: string[]): void };

export type UploadState = { waiting: number; failed: boolean };

/** cached company files are kept apart from the demo's, one folder per company */
export const cacheKey = (org: string, id: string) => `org:${org}:${id}`;

export function cloudFiles({ org, remote, local, waiting }: { org: string; remote: FileRemote; local: LocalFiles; waiting: Waiting }) {
  let running: Promise<void> | null = null;
  let again = false;
  let failed = false;
  const listeners = new Set<(s: UploadState) => void>();
  const state = (): UploadState => ({ waiting: waiting.read().length, failed });
  const tell = () => listeners.forEach((l) => l(state()));
  const drop = (id: string) => waiting.write(waiting.read().filter((x) => x !== id));
  const queue = (id: string) => {
    if (!waiting.read().includes(id)) waiting.write([...waiting.read(), id]);
  };
  // a file added before this company started saving files is still under its plain id
  const onDevice = async (id: string) => (await local.get(cacheKey(org, id))) ?? (await local.get(id));

  async function sendAll() {
    do {
      again = false;
      let bad = false;
      for (const id of waiting.read()) {
        try {
          const file = await onDevice(id);
          if (file) await remote.upload(id, file);
          drop(id);
        } catch (e) {
          console.error("Upload failed", e);
          bad = true;
        }
        tell();
      }
      failed = bad;
    } while (again);
  }

  const flush = () => {
    if (running) {
      again = true;
      return running;
    }
    running = sendAll().finally(() => {
      running = null;
      tell();
    });
    return running;
  };

  return {
    state,
    flush,
    watch(cb: (s: UploadState) => void) {
      listeners.add(cb);
      cb(state());
      return () => {
        listeners.delete(cb);
      };
    },
    async put(id: string, file: Blob) {
      await local.put(cacheKey(org, id), file);
      queue(id);
      tell();
      void flush();
    },
    async get(id: string) {
      const here = await onDevice(id);
      if (here) return here;
      const file = await remote.download(id);
      if (file) await local.put(cacheKey(org, id), file).catch(() => {});
      return file;
    },
    /** takes it off this device. The company's copy is kept, like a removed record. */
    async delete(id: string) {
      drop(id);
      tell();
      await local.delete(cacheKey(org, id));
      await local.delete(id);
    },
    /** send files the records point to that are on this device but not yet in the company's folder */
    async backfill(ids: string[]) {
      if (!ids.length) return;
      const have = new Set(await remote.list());
      for (const id of ids) if (!have.has(id) && (await onDevice(id))) queue(id);
      await flush();
    },
  };
}

export type CloudFiles = ReturnType<typeof cloudFiles>;

/** every attached file mentioned anywhere in a workspace */
export function attachmentIds(value: unknown, found = new Set<string>()): string[] {
  if (Array.isArray(value)) value.forEach((v) => attachmentIds(v, found));
  else if (value && typeof value === "object") {
    const o = value as Record<string, unknown>;
    if (typeof o.id === "string" && typeof o.name === "string" && typeof o.mime === "string" && typeof o.size === "number") found.add(o.id);
    Object.values(o).forEach((v) => attachmentIds(v, found));
  }
  return [...found];
}

/** only these are safe to show in a tab of our own site; anything else, such as a web page or SVG, is downloaded */
export const safeToShow = (mime: string) => mime === "application/pdf" || mime === "text/plain" || (mime.startsWith("image/") && mime !== "image/svg+xml");
