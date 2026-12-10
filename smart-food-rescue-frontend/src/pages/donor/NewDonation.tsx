import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";

import { api, errorMessage } from "../../lib/api";
import { CATEGORIES, SAFE_WINDOW_HOURS, STORAGE_TYPES } from "../../types";

import type { FoodCategory, StorageType } from "../../types";

import { MapPicker } from "../../components/MapPicker";
import { ErrorBox } from "../../components/Spinner";
import { useI18n } from "../../lib/i18n";

const MAX_IMAGES = 3;
const MAX_IMAGE_SIZE = 5 * 1024 * 1024;

const ALLOWED_IMAGE_TYPES = [
  "image/png",
  "image/jpg",
  "image/jpeg",
  "image/webp",
];

const localInput = (date: Date): string => {
  const offset = date.getTimezoneOffset();

  return new Date(date.getTime() - offset * 60 * 1000)
    .toISOString()
    .slice(0, 16);
};

export const NewDonation = () => {
  const { t } = useI18n();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    title: "",
    description: "",
    category: "Cooked" as FoodCategory,
    tags: "",
    quantityKg: 5,
    pickupAddress: "",
    lat: 30.0444,
    lng: 31.2357,
    preparedAt: localInput(new Date(Date.now() - 60 * 60 * 1000)),
    storageType: "Chilled" as StorageType,
    availableFrom: localInput(new Date()),
    expiresAt: localInput(new Date(Date.now() + 12 * 60 * 60 * 1000)),
  });

  const [images, setImages] = useState<File[]>([]);

  const [suggestedCategory, setSuggestedCategory] =
    useState<FoodCategory | null>(null);

  const [aiNote, setAiNote] = useState("");
  const [aiLoading, setAiLoading] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const update = (key: keyof typeof form, value: string | number) => {
    setForm((current) => ({
      ...current,
      [key]: value,
    }));
  };

  const safeHours = SAFE_WINDOW_HOURS[form.storageType];

  const windowHours = useMemo(() => {
    const prepared = new Date(form.preparedAt).getTime();
    const expires = new Date(form.expiresAt).getTime();

    if (!Number.isFinite(prepared) || !Number.isFinite(expires)) {
      return 0;
    }

    return Math.round(((expires - prepared) / 3_600_000) * 10) / 10;
  }, [form.preparedAt, form.expiresAt]);

  const withinEstimate = windowHours > 0 && windowHours <= safeHours;

  const useSafeWindow = () => {
    const prepared = new Date(form.preparedAt).getTime();

    update("expiresAt", localInput(new Date(prepared + safeHours * 3_600_000)));
  };

  // اختيار صور التبرع والتحقق منها قبل الرفع
  const handleImagesChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    setError("");

    const selected = Array.from(event.target.files ?? []);

    // إعادة ضبط input للسماح باختيار نفس الصورة مرة أخرى
    event.target.value = "";

    if (selected.length === 0) return;

    if (images.length + selected.length > MAX_IMAGES) {
      setError(`You can upload up to ${MAX_IMAGES} images.`);
      return;
    }

    for (const file of selected) {
      if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
        setError(
          `${file.name}: Only PNG, JPG, JPEG and WEBP images are allowed.`,
        );
        return;
      }

      if (file.size > MAX_IMAGE_SIZE) {
        setError(`${file.name}: Image size must not exceed 5 MB.`);
        return;
      }
    }

    setImages((current) => [...current, ...selected]);
  };

  const removeImage = (index: number) => {
    setImages((current) =>
      current.filter((_, imageIndex) => imageIndex !== index),
    );
  };

  // الذكاء الاصطناعي يقرأ الوصف ويرجع التصنيف والوسوم
  const analyse = async () => {
    setError("");
    setAiNote("");

    if (form.description.trim().length < 10) {
      setError(t("Write at least 10 characters in the description first."));
      return;
    }

    setAiLoading(true);

    try {
      const response = await api<{
        source: "gemini" | "unavailable";
        category: FoodCategory | null;
        tags: string[];
        note: string;
      }>("/ai/classify", {
        method: "POST",
        body: {
          ...(form.title && {
            title: form.title,
          }),
          description: form.description,
        },
      });

      if (response.data.source === "gemini" && response.data.category) {
        setForm((current) => ({
          ...current,
          category: response.data.category as FoodCategory,
          tags: response.data.tags.join(", "),
        }));

        setSuggestedCategory(response.data.category);

        setAiNote(
          t(
            "Gemini suggested this category and tags from your description. Change anything that looks wrong.",
          ),
        );
      } else {
        setSuggestedCategory(null);

        setAiNote(
          t(
            "Gemini is not available right now, so your own category and tags are used.",
          ),
        );
      }
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setAiLoading(false);
    }
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();

    setError("");
    setLoading(true);

    try {
      const tags = form.tags
        .split(",")
        .map((tag) => tag.trim())
        .filter((tag) => tag.length >= 2)
        .slice(0, 6);

      // FormData مطلوب لأن الطلب يحتوي على صور
      const formData = new FormData();

      formData.append("title", form.title);

      if (form.description) {
        formData.append("description", form.description);
      }

      formData.append("category", form.category);

      formData.append(
        "categorySource",
        suggestedCategory && suggestedCategory === form.category
          ? "Gemini"
          : "Donor",
      );

      if (tags.length > 0) {
        // الـ Backend سيحوّل النص إلى Array في validation
        formData.append("tags", tags.join(","));
      }

      formData.append("quantityKg", String(Number(form.quantityKg)));

      formData.append("pickupAddress", form.pickupAddress);

      formData.append("lat", String(Number(form.lat)));
      formData.append("lng", String(Number(form.lng)));

      formData.append("preparedAt", new Date(form.preparedAt).toISOString());

      formData.append("storageType", form.storageType);

      formData.append(
        "availableFrom",
        new Date(form.availableFrom).toISOString(),
      );

      formData.append("expiresAt", new Date(form.expiresAt).toISOString());

      // اسم الحقل لازم يطابق .array("images")
      images.forEach((image) => {
        formData.append("images", image);
      });

      const response = await api<{
        donation: {
          _id: string;
        };
      }>("/donations", {
        method: "POST",
        form: formData,
      });

      navigate(`/donor/donations/${response.data.donation._id}`);
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold">{t("New Donation")}</h1>

        <p className="text-sm text-slate-500">
          {t("Add the food details, pickup point and expiry time.")}
        </p>
      </div>

      <form onSubmit={submit} className="grid gap-6 lg:grid-cols-2">
        <div className="card space-y-4">
          {error ? <ErrorBox message={error} /> : null}

          <div>
            <label className="label">{t("Title")}</label>

            <input
              className="input"
              value={form.title}
              onChange={(event) => update("title", event.target.value)}
              required
              minLength={3}
            />
          </div>

          <div>
            <label className="label">{t("Description (optional)")}</label>

            <textarea
              className="input"
              rows={3}
              value={form.description}
              onChange={(event) => update("description", event.target.value)}
              placeholder={t(
                "Cooked rice and grilled chicken from tonight's buffet, kept in the fridge",
              )}
            />

            <div className="mt-2 flex flex-wrap items-center gap-2">
              <button
                type="button"
                className="btn-ghost"
                onClick={() => void analyse()}
                disabled={aiLoading}
              >
                {aiLoading
                  ? t("Reading description...")
                  : t("Read description with AI")}
              </button>

              {suggestedCategory ? (
                <span className="rounded-full bg-brand-50 px-2 py-0.5 text-xs font-medium text-brand-700">
                  Gemini: {suggestedCategory}
                </span>
              ) : null}
            </div>

            {aiNote ? (
              <p className="mt-1 text-xs text-slate-500">{aiNote}</p>
            ) : null}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">{t("Category")}</label>

              <select
                className="input"
                value={form.category}
                onChange={(event) => {
                  update("category", event.target.value);
                  setSuggestedCategory(null);
                }}
              >
                {CATEGORIES.map((category) => (
                  <option key={category} value={category}>
                    {t(category)}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="label">{t("Quantity (kg)")}</label>

              <input
                type="number"
                step="0.1"
                min="0.1"
                className="input"
                value={form.quantityKg}
                onChange={(event) =>
                  update("quantityKg", Number(event.target.value))
                }
                required
              />
            </div>
          </div>

          <div>
            <label className="label">
              {t("Tags (comma separated, optional)")}
            </label>

            <input
              className="input"
              value={form.tags}
              onChange={(event) => update("tags", event.target.value)}
              placeholder={t("rice, chicken")}
            />
          </div>

          {/* صور التبرع */}
          <div className="space-y-3">
            <div>
              <label className="label">{t("Donation images (optional)")}</label>

              <input
                type="file"
                accept="image/png,image/jpeg,image/jpg,image/webp"
                multiple
                onChange={handleImagesChange}
                disabled={images.length >= MAX_IMAGES}
                className="input"
              />

              <p className="mt-1 text-xs text-slate-500">
                {t(
                  "Up to 3 images. PNG, JPG or WEBP. Maximum 5 MB per image.",
                )}
              </p>
            </div>

            {images.length > 0 ? (
              <div className="space-y-2">
                {images.map((image, index) => (
                  <div
                    key={`${image.name}-${image.lastModified}-${index}`}
                    className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 p-3"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">
                        {image.name}
                      </p>

                      <p className="text-xs text-slate-500">
                        {(image.size / (1024 * 1024)).toFixed(2)} MB
                      </p>
                    </div>

                    <button
                      type="button"
                      className="btn-ghost shrink-0 text-red-600"
                      onClick={() => removeImage(index)}
                    >
                      {t("Remove")}
                    </button>
                  </div>
                ))}
              </div>
            ) : null}
          </div>

          <div>
            <label className="label">{t("Pickup address")}</label>

            <input
              className="input"
              value={form.pickupAddress}
              onChange={(event) => update("pickupAddress", event.target.value)}
              required
              minLength={3}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">{t("Prepared at")}</label>

              <input
                type="datetime-local"
                className="input"
                value={form.preparedAt}
                onChange={(event) => update("preparedAt", event.target.value)}
                required
              />
            </div>

            <div>
              <label className="label">{t("Storage")}</label>

              <select
                className="input"
                value={form.storageType}
                onChange={(event) => update("storageType", event.target.value)}
              >
                {STORAGE_TYPES.map((storage) => (
                  <option key={storage} value={storage}>
                    {t(storage)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">{t("Available from")}</label>

              <input
                type="datetime-local"
                className="input"
                value={form.availableFrom}
                onChange={(event) =>
                  update("availableFrom", event.target.value)
                }
                required
              />
            </div>

            <div>
              <label className="label">{t("Expires at")}</label>

              <input
                type="datetime-local"
                className="input"
                value={form.expiresAt}
                onChange={(event) => update("expiresAt", event.target.value)}
                required
              />
            </div>
          </div>

          <div
            className={`rounded-lg px-3 py-2 text-xs ${
              withinEstimate
                ? "bg-emerald-50 text-emerald-700"
                : "bg-amber-50 text-amber-800"
            }`}
          >
            <p>
              {t(
                "Pickup window {window}h, {storage} storage estimate {safe}h.",
                {
                  window: windowHours,
                  storage: t(form.storageType),
                  safe: safeHours,
                },
              )}{" "}
              {withinEstimate
                ? t("Inside the estimate, so charities can match this donation.")
                : t(
                    "Over the estimate, so charities will not match this donation.",
                  )}
            </p>

            <p className="mt-1 text-slate-500">
              {t(
                "Educational estimate, not a food safety certificate. The donor sets the expiry time.",
              )}
            </p>

            {!withinEstimate ? (
              <button
                type="button"
                className="mt-2 text-brand-700 hover:underline"
                onClick={useSafeWindow}
              >
                {t("Set expiry to the {hours}h estimate", {
                  hours: safeHours,
                })}
              </button>
            ) : null}
          </div>

          <button className="btn-primary w-full" disabled={loading}>
            {loading ? t("Publishing...") : t("Publish donation")}
          </button>
        </div>

        <div className="card space-y-3">
          <p className="text-sm font-medium">{t("Pickup location")}</p>

          <MapPicker
            lat={Number(form.lat)}
            lng={Number(form.lng)}
            onChange={(lat, lng, label) => {
              update("lat", lat);
              update("lng", lng);

              if (label && !form.pickupAddress) {
                update("pickupAddress", label);
              }
            }}
          />
        </div>
      </form>
    </div>
  );
};
