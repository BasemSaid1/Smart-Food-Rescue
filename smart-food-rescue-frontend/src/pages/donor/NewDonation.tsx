import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";

import { api, errorMessage } from "../../lib/api";
import { CATEGORIES, SAFE_WINDOW_HOURS, STORAGE_TYPES } from "../../types";

import type { FoodCategory, StorageType } from "../../types";

import { MapPicker } from "../../components/MapPicker";
import {
  ErrorBox,
  Field,
  InfoBox,
  PageHeader,
  SectionCard,
  SuccessBox,
} from "../../components/ui";
import { useI18n } from "../../lib/i18n";
import DateTimeField from "../../components/DateTimeField";
import FileField from "../../components/FileField";
import { fromLocalInput, localInputToIso, toLocalInput } from "../../lib/dates";

const MAX_IMAGES = 3;
const MAX_IMAGE_SIZE = 5 * 1024 * 1024;

const ALLOWED_IMAGE_TYPES = [
  "image/png",
  "image/jpg",
  "image/jpeg",
  "image/webp",
];

// رقم الخطوة: نفس الشكل في كل الأقسام
const Step = ({ number, title }: { number: number; title: string }) => (
  <div className="flex items-center gap-2">
    <span className="grid h-6 w-6 place-items-center rounded-full bg-brand-600 text-xs font-semibold text-white">
      {number}
    </span>
    <h2 className="text-sm font-semibold text-ink-900">{title}</h2>
  </div>
);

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
    preparedAt: toLocalInput(new Date(Date.now() - 60 * 60 * 1000)),
    storageType: "Chilled" as StorageType,
    availableFrom: toLocalInput(new Date()),
    expiresAt: toLocalInput(new Date(Date.now() + 12 * 60 * 60 * 1000)),
  });

  const [images, setImages] = useState<File[]>([]);

  const [suggestedCategory, setSuggestedCategory] =
    useState<FoodCategory | null>(null);

  const [aiNote, setAiNote] = useState("");
  const [aiLoading, setAiLoading] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);

  const update = (key: keyof typeof form, value: string | number) => {
    setForm((current) => ({
      ...current,
      [key]: value,
    }));
  };

  const safeHours = SAFE_WINDOW_HOURS[form.storageType];

  const prepared = fromLocalInput(form.preparedAt);
  const expires = fromLocalInput(form.expiresAt);
  const available = fromLocalInput(form.availableFrom);

  const windowHours = useMemo(() => {
    if (!prepared || !expires) return 0;

    return (
      Math.round(((expires.getTime() - prepared.getTime()) / 3_600_000) * 10) /
      10
    );
  }, [prepared, expires]);

  const withinEstimate = windowHours > 0 && windowHours <= safeHours;
  const expiresInPast = Boolean(expires && expires.getTime() <= Date.now());

  const useSafeWindow = () => {
    if (!prepared) return;

    update(
      "expiresAt",
      toLocalInput(new Date(prepared.getTime() + safeHours * 3_600_000)),
    );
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

  // التحقق قبل الإرسال: رسايل واضحة لكل حقل ناقص
  const validate = (): string[] => {
    const problems: string[] = [];

    if (form.title.trim().length < 3) problems.push(t("Add a title"));
    if (!Number.isFinite(form.quantityKg) || form.quantityKg <= 0)
      problems.push(t("Add the quantity in kg"));
    if (form.pickupAddress.trim().length < 3)
      problems.push(t("Add the pickup address"));
    if (!prepared) problems.push(t("Pick when the food was prepared"));
    if (!available) problems.push(t("Pick when the food becomes available"));
    if (!expires) problems.push(t("Pick when the food expires"));

    if (prepared && expires && expires.getTime() <= prepared.getTime())
      problems.push(t("The expiry time must be after the preparation time"));

    if (expires && expires.getTime() <= Date.now())
      problems.push(t("The expiry time is in the past"));

    return problems;
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();

    const problems = validate();
    setFieldErrors(problems);

    if (problems.length > 0) {
      setError("");
      return;
    }

    setError("");
    setLoading(true);

    try {
      const tags = form.tags
        .split(",")
        .map((tag) => tag.trim())
        .filter((tag) => tag.length >= 2)
        .slice(0, 6);

      const preparedAtIso = localInputToIso(form.preparedAt);
      const availableFromIso = localInputToIso(form.availableFrom);
      const expiresAtIso = localInputToIso(form.expiresAt);

      if (!preparedAtIso || !availableFromIso || !expiresAtIso) {
        setFieldErrors([t("Pick the dates again")]);
        return;
      }

      // FormData مطلوب لأن الطلب يحتوي على صور
      const formData = new FormData();

      formData.append("title", form.title.trim());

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

      formData.append("pickupAddress", form.pickupAddress.trim());

      formData.append("lat", String(Number(form.lat)));
      formData.append("lng", String(Number(form.lng)));

      formData.append("preparedAt", preparedAtIso);
      formData.append("storageType", form.storageType);
      formData.append("availableFrom", availableFromIso);
      formData.append("expiresAt", expiresAtIso);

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
    <div className="space-y-5">
      <PageHeader
        title={t("New Donation")}
        description={t("Add the food details, pickup point and expiry time.")}
      />

      {error ? <ErrorBox message={error} /> : null}

      {fieldErrors.length > 0 ? (
        <div
          role="alert"
          className="rounded-lg border border-danger-100 bg-danger-50 px-4 py-3 text-sm text-danger-700"
        >
          <p className="font-medium">{t("Fix these before publishing")}</p>
          <ul className="mt-1 list-inside list-disc text-xs">
            {fieldErrors.map((problem) => (
              <li key={problem}>{problem}</li>
            ))}
          </ul>
        </div>
      ) : null}

      <form onSubmit={submit} className="grid gap-5 lg:grid-cols-[1.4fr_1fr]">
        <div className="space-y-5">
          {/* 1) تفاصيل الأكل */}
          <SectionCard>
            <Step number={1} title={t("The food")} />

            <div className="mt-4 space-y-4">
              <Field label={t("Title")} required htmlFor="donation-title">
                <input
                  id="donation-title"
                  className="input"
                  value={form.title}
                  onChange={(event) => update("title", event.target.value)}
                  required
                  minLength={3}
                  placeholder={t("Cooked rice and grilled chicken")}
                />
              </Field>

              <Field
                label={t("Description (optional)")}
                htmlFor="donation-description"
                hint={t(
                  "A clear description helps the AI pick the right category.",
                )}
              >
                <textarea
                  id="donation-description"
                  className="input"
                  rows={3}
                  value={form.description}
                  onChange={(event) =>
                    update("description", event.target.value)
                  }
                  placeholder={t(
                    "Cooked rice and grilled chicken from tonight's buffet, kept in the fridge",
                  )}
                />
              </Field>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  className="btn-ghost btn-sm"
                  onClick={() => void analyse()}
                  disabled={aiLoading}
                >
                  {aiLoading
                    ? t("Reading description...")
                    : t("Read description with AI")}
                </button>

                {suggestedCategory ? (
                  <span className="rounded-full bg-brand-50 px-2 py-0.5 text-xs font-medium text-brand-700">
                    Gemini: {t(suggestedCategory)}
                  </span>
                ) : null}
              </div>

              {aiNote ? (
                <p className="text-xs text-ink-500">{aiNote}</p>
              ) : null}

              <div className="grid gap-3 sm:grid-cols-2">
                <Field label={t("Category")} required htmlFor="donation-cat">
                  <select
                    id="donation-cat"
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
                </Field>

                <Field
                  label={t("Quantity (kg)")}
                  required
                  htmlFor="donation-qty"
                >
                  <input
                    id="donation-qty"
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
                </Field>
              </div>

              <Field
                label={t("Tags (comma separated, optional)")}
                htmlFor="donation-tags"
              >
                <input
                  id="donation-tags"
                  className="input"
                  value={form.tags}
                  onChange={(event) => update("tags", event.target.value)}
                  placeholder={t("rice, chicken")}
                />
              </Field>
            </div>
          </SectionCard>

          {/* 2) المواعيد */}
          <SectionCard>
            <Step number={2} title={t("Timing")} />

            <div className="mt-4 space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label={t("Prepared at")} required>
                  <DateTimeField
                    value={form.preparedAt}
                    onChange={(event) =>
                      update("preparedAt", event.target.value)
                    }
                    required
                  />
                </Field>

                <Field label={t("Storage")} required htmlFor="donation-storage">
                  <select
                    id="donation-storage"
                    className="input"
                    value={form.storageType}
                    onChange={(event) =>
                      update("storageType", event.target.value)
                    }
                  >
                    {STORAGE_TYPES.map((storage) => (
                      <option key={storage} value={storage}>
                        {t(storage)}
                      </option>
                    ))}
                  </select>
                </Field>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <Field label={t("Available from")} required>
                  <DateTimeField
                    value={form.availableFrom}
                    onChange={(event) =>
                      update("availableFrom", event.target.value)
                    }
                    required
                  />
                </Field>

                <Field label={t("Expires at")} required>
                  <DateTimeField
                    value={form.expiresAt}
                    onChange={(event) =>
                      update("expiresAt", event.target.value)
                    }
                    required
                  />
                </Field>
              </div>

              <div
                className={`rounded-lg px-3 py-2 text-xs ${
                  withinEstimate
                    ? "bg-brand-50 text-brand-700"
                    : "bg-warn-50 text-warn-700"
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
                    ? t(
                        "Inside the estimate, so charities can match this donation.",
                      )
                    : t(
                        "Over the estimate, so charities will not match this donation.",
                      )}
                </p>

                <p className="mt-1 text-ink-500">
                  {t(
                    "Educational estimate, not a food safety certificate. The donor sets the expiry time.",
                  )}
                </p>

                {!withinEstimate ? (
                  <button
                    type="button"
                    className="mt-2 font-medium text-brand-700 hover:underline"
                    onClick={useSafeWindow}
                  >
                    {t("Set expiry to the {hours}h estimate", {
                      hours: safeHours,
                    })}
                  </button>
                ) : null}
              </div>

              {expiresInPast ? (
                <ErrorBox message={t("The expiry time is in the past")} />
              ) : null}
            </div>
          </SectionCard>

          {/* 3) الصور ومكان الاستلام */}
          <SectionCard>
            <Step number={3} title={t("Photos and pickup point")} />

            <div className="mt-4 space-y-4">
              <div>
                <FileField
                  label={t("Choose files")}
                  accept="image/png,image/jpeg,image/jpg,image/webp"
                  multiple
                  onChange={handleImagesChange}
                  disabled={images.length >= MAX_IMAGES}
                />

                <p className="mt-1 text-xs text-ink-500">
                  {t(
                    "Up to 3 images. PNG, JPG or WEBP. Maximum 5 MB per image.",
                  )}
                </p>

                {images.length > 0 ? (
                  <div className="mt-2 space-y-2">
                    {images.map((image, index) => (
                      <div
                        key={`${image.name}-${image.lastModified}-${index}`}
                        className="flex items-center justify-between gap-3 rounded-lg border border-ink-200 p-2.5"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium">
                            {image.name}
                          </p>
                          <p className="text-xs text-ink-500">
                            {(image.size / (1024 * 1024)).toFixed(2)} MB
                          </p>
                        </div>

                        <button
                          type="button"
                          className="btn-ghost btn-sm shrink-0 text-danger-700"
                          onClick={() => removeImage(index)}
                        >
                          {t("Remove")}
                        </button>
                      </div>
                    ))}
                  </div>
                ) : null}
              </div>

              <Field label={t("Pickup address")} required htmlFor="donation-addr">
                <input
                  id="donation-addr"
                  className="input"
                  value={form.pickupAddress}
                  onChange={(event) =>
                    update("pickupAddress", event.target.value)
                  }
                  required
                  minLength={3}
                />
              </Field>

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
          </SectionCard>
        </div>

        {/* ملخص جانبي + الإجراء الأساسي */}
        <div className="space-y-5 lg:sticky lg:top-20 lg:self-start">
          <SectionCard title={t("Summary")}>
            <dl className="space-y-2 text-sm">
              <div className="flex justify-between gap-3">
                <dt className="text-ink-500">{t("Quantity (kg)")}</dt>
                <dd className="font-medium">
                  {Number.isFinite(form.quantityKg) ? form.quantityKg : 0}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-ink-500">{t("Category")}</dt>
                <dd className="font-medium">{t(form.category)}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-ink-500">{t("Storage")}</dt>
                <dd className="font-medium">{t(form.storageType)}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-ink-500">{t("Pickup window")}</dt>
                <dd className="font-medium">
                  {windowHours > 0
                    ? `${windowHours} ${t("hours")}`
                    : t("Not set")}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-ink-500">{t("Images")}</dt>
                <dd className="font-medium">
                  {images.length} / {MAX_IMAGES}
                </dd>
              </div>
            </dl>

            {withinEstimate ? (
              <div className="mt-3">
                <SuccessBox
                  message={t("Inside the storage estimate, charities can match it.")}
                />
              </div>
            ) : null}

            <button
              className="btn-primary mt-4 w-full"
              disabled={loading}
              type="submit"
            >
              {loading ? t("Publishing...") : t("Publish donation")}
            </button>

            <p className="mt-2 text-center text-[11px] text-ink-400">
              {t("Required fields are marked with *")}
            </p>
          </SectionCard>

          <InfoBox title={t("What happens next")}>
            {t(
              "Charities nearby see the donation, request it, and you accept the one that fits.",
            )}
          </InfoBox>
        </div>
      </form>
    </div>
  );
};
