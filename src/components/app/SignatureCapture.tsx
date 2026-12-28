"use client";

import { useState } from "react";
import { useStore } from "./DemoStore";
import { SignaturePad, SignatureView } from "./SignaturePad";
import { btnDark, btnLight } from "./ui";

/** The saved signature for a person, and ways to keep or remove it. The key is a worker id, or "user" for the account owner. */
export function useSavedSignature(signer: string) {
  const s = useStore();
  // in a company "user" is whoever is signed in, so each person needs their own place
  const key = signer === "user" && s.cloud ? `user:${s.settings.user?.email}` : signer;
  return {
    saved: s.settings.signatures?.[key],
    keep: (path: string) => s.saveSignature(key, path),
    remove: () => s.saveSignature(key, null),
  };
}

/**
 * Signing, the way e-signature tools do it. If the person has signed before, their saved signature is shown
 * and they adopt it with one press. They can draw a new one instead, and choose whether to keep it for next time.
 */
export function SignatureCapture({
  name,
  signerKey,
  saveLabel = "Sign",
  onSign,
  onCancel,
}: {
  name: string;
  signerKey: string;
  saveLabel?: string;
  onSign: (path: string) => void;
  onCancel?: () => void;
}) {
  const { saved, keep } = useSavedSignature(signerKey);
  const [drawing, setDrawing] = useState(false);
  const [remember, setRemember] = useState(true);
  // a signed-in subcontractor's account has nowhere to keep one, so it is not offered
  const { cloud, settings } = useStore();
  const canKeep = !(cloud && settings.account === "subcontractor");

  if (saved && !drawing)
    return (
      <div>
        <p className="mb-2 text-sm font-medium">{name}, your saved signature</p>
        <div className="flex h-32 items-center justify-center rounded-xl border border-line bg-bg text-ink">
          <SignatureView path={saved} className="h-24 w-auto" />
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-end gap-2">
          <button type="button" onClick={() => setDrawing(true)} className={btnLight}>
            Draw a new one
          </button>
          {onCancel && (
            <button type="button" onClick={onCancel} className={btnLight}>
              Cancel
            </button>
          )}
          <button type="button" onClick={() => onSign(saved)} className={btnDark}>
            Adopt and {saveLabel.toLowerCase()}
          </button>
        </div>
      </div>
    );

  return (
    <div>
      {canKeep && (
        <label className="mb-3 flex items-center gap-2 text-sm">
          <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} className="h-4 w-4" />
          Save this signature to use next time
        </label>
      )}
      <SignaturePad
        name={name}
        saveLabel={saveLabel}
        onCancel={saved ? () => setDrawing(false) : onCancel}
        onSave={(path) => {
          if (canKeep && remember) keep(path);
          onSign(path);
        }}
      />
    </div>
  );
}

/** Where a person keeps their signature: see it, draw it again, or remove it. */
export function SignatureEditor({ signerKey, name }: { signerKey: string; name: string }) {
  const { saved, keep, remove } = useSavedSignature(signerKey);
  const [drawing, setDrawing] = useState(false);
  return (
    <div className="p-5">
      {drawing ? (
        <SignaturePad
          name={name}
          saveLabel="Save signature"
          onCancel={() => setDrawing(false)}
          onSave={(path) => {
            keep(path);
            setDrawing(false);
          }}
        />
      ) : saved ? (
        <div>
          <div className="flex h-28 items-center justify-center rounded-xl border border-line bg-bg text-ink">
            <SignatureView path={saved} className="h-20 w-auto" />
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" onClick={() => setDrawing(true)} className={btnLight}>
              Draw it again
            </button>
            <button type="button" onClick={remove} className={btnLight}>
              Remove
            </button>
          </div>
        </div>
      ) : (
        <div>
          <p className="text-sm text-ink-soft">No signature saved yet. It is saved the first time you sign and choose to keep it, or you can draw it here. After that you adopt it with one press wherever you sign.</p>
          <button type="button" onClick={() => setDrawing(true)} className={`${btnDark} mt-3`}>
            Draw your signature
          </button>
        </div>
      )}
    </div>
  );
}
