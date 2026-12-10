import { useState } from "react";
import { api, assetUrl, errorMessage } from "../lib/api";
import { useI18n } from "../lib/i18n";
import FileField from "./FileField";
import type { FoodRequest } from "../types";

// إثبات الاستلام: صور من مكان التسليم
export const ProofUpload = ({
  request,
  onChanged,
}: {
  request: FoodRequest;
  onChanged: () => void | Promise<void>;
}) => {
  const { t, formatDate } = useI18n();
  const [files, setFiles] = useState<FileList | null>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const proof = request.proofOfDelivery;

  const upload = async () => {
    if (!files || files.length === 0) {
      setError(t("Add at least one photo as proof of delivery"));
      return;
    }

    const form = new FormData();
    for (const file of Array.from(files)) form.append("photos", file);
    if (note.trim()) form.append("note", note.trim());

    setBusy(true);
    setError("");
    try {
      await api(`/requests/${request._id}/proof`, { method: "POST", form });
      setFiles(null);
      setNote("");
      await onChanged();
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mt-3 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-3">
      <p className="text-sm font-medium">{t("Proof of delivery")}</p>

      {proof && proof.images.length > 0 ? (
        <div className="mt-2">
          <div className="flex flex-wrap gap-2">
            {proof.images.map((image) => (
              <img
                key={image}
                src={assetUrl(image)}
                alt={t("Proof photos")}
                className="h-16 w-16 rounded-lg object-cover"
              />
            ))}
          </div>
          <p className="mt-1 text-xs text-slate-600">
            {t("Added at")}: {formatDate(proof.at)}
            {proof.note ? ` · ${proof.note}` : ""}
          </p>
        </div>
      ) : null}

      {request.status === "Accepted" || request.status === "PickedUp" ? (
        <div className="mt-2 flex flex-wrap items-end gap-2">
          <div>
            <label className="label text-xs">{t("Add photos")}</label>
            <FileField
              label={t("Choose files")}
              accept="image/png,image/jpeg,image/webp"
              multiple
              names={Array.from(files ?? []).map((file) => file.name)}
              onChange={(event) => setFiles(event.target.files)}
            />
          </div>
          <div className="min-w-[10rem] flex-1">
            <label className="label text-xs">{t("Note")}</label>
            <input
              className="input w-full"
              maxLength={300}
              value={note}
              onChange={(event) => setNote(event.target.value)}
            />
          </div>
          <button
            type="button"
            className="btn-primary"
            disabled={busy}
            onClick={() => void upload()}
          >
            {busy ? t("Saving...") : t("Save")}
          </button>
        </div>
      ) : null}

      {error ? <p className="mt-2 text-xs text-danger-600">{error}</p> : null}
    </div>
  );
};
