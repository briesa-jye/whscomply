"use client";

import { Shell } from "./forms";
import { SignatureCapture } from "./SignatureCapture";
import type { Swms, Worker } from "@/lib/data";

/**
 * A worker signs one version of a SWMS: they confirm they have read it, then sign with a finger, pen or mouse.
 * The signature, the time and the version are kept, so it can be shown later.
 */
export function SwmsSign({
  swms,
  worker,
  onSign,
  onClose,
}: {
  swms: Pick<Swms, "title" | "version" | "steps">;
  worker: Pick<Worker, "id" | "name" | "role">;
  onSign: (path: string) => void;
  onClose: () => void;
}) {
  return (
    <Shell title={`Sign for ${worker.name}`} sub={`${swms.title}, version ${swms.version}`} onClose={onClose}>
      <p className="mb-4 text-sm">
        By signing, {worker.name} confirms they have read this method statement ({swms.steps.length} step{swms.steps.length === 1 ? "" : "s"}), understand the hazards and controls, and will follow it. If the work or the conditions change, stop and speak to the supervisor.
      </p>
      <SignatureCapture
        name={worker.name}
        signerKey={worker.id}
        saveLabel="Sign"
        onCancel={onClose}
        onSign={(path) => {
          onSign(path);
          onClose();
        }}
      />
    </Shell>
  );
}
