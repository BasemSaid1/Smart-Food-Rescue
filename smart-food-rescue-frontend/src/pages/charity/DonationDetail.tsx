import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api, errorMessage } from "../../lib/api";
import type { Donation } from "../../types";
import { ErrorBox, Spinner } from "../../components/Spinner";
import { StatusBadge } from "../../components/StatusBadge";
import { DonationImages } from "../../components/DonationImages";
import { DonationsMap } from "../../components/DonationsMap";
import { distanceLabel, formatDateTime, personName, timeLeft } from "../../lib/format";
import { useAuth } from "../../lib/auth";
import { useI18n } from "../../lib/i18n";

export const CharityDonationDetail = () => {
  const { user } = useAuth();
  const { t } = useI18n();
  const { donationId } = useParams();
  const navigate = useNavigate();
  const [donation, setDonation] = useState<Donation | null>(null);
  const [eligibility, setEligibility] =
    useState<Donation["eligibility"]>(undefined);
  const [distanceKm, setDistanceKm] = useState<number | null>(null);
  const [note, setNote] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    if (!donationId) return;
    setLoading(true);
    try {
      const response = await api<{
        donation: Donation;
        eligibility: Donation["eligibility"];
        distanceKm?: number | null;
      }>(`/donations/${donationId}`);
      setDonation(response.data.donation);
      setEligibility(response.data.eligibility);
      setDistanceKm(response.data.distanceKm ?? null);
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setLoading(false);
    }
  }, [donationId]);

  useEffect(() => {
    void load();
  }, [load]);

  const request = async () => {
    if (!donationId) return;
    setSending(true);
    setError("");
    try {
      await api("/requests", {
        method: "POST",
        body: { donationId, ...(note && { note }) },
      });
      navigate("/charity/requests");
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setSending(false);
    }
  };

  if (loading) return <Spinner />;
  if (!donation)
    return <ErrorBox message={error || t("Donation not found")} />;

  const donor =
    typeof donation.createdBy === "object" ? donation.createdBy : null;
  const away = distanceLabel(distanceKm);

  return (
    <div className="space-y-6">
      <Link to="/charity" className="text-sm text-brand-700 hover:underline">
        {t("Back to available food")}
      </Link>

      <div className="card">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-xl font-semibold">{donation.title}</h1>
            <p className="text-sm text-slate-500">
              {donation.quantityKg} {t("kg")} - {t(donation.category)} -{" "}
              {timeLeft(donation.expiresAt)}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {away ? (
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                {away} {t("from your charity")}
              </span>
            ) : (
              <Link
                to="/profile"
                className="rounded-full bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-800"
              >
                {t("Add your location to see the distance")}
              </Link>
            )}
            <StatusBadge status={donation.status} />
          </div>
        </div>

        {donation.description ? (
          <p className="mt-3 text-sm text-slate-600">{donation.description}</p>
        ) : null}

        <DonationImages images={donation.images} />

        <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <dt className="text-slate-500">{t("Pickup")}</dt>
            <dd>{donation.pickupAddress}</dd>
          </div>
          <div>
            <dt className="text-slate-500">{t("Donor")}</dt>
            <dd>{personName(donor ?? undefined)}</dd>
          </div>
          <div>
            <dt className="text-slate-500">{t("Prepared")}</dt>
            <dd>
              {formatDateTime(donation.preparedAt)} ({t(donation.storageType)})
            </dd>
          </div>
          <div>
            <dt className="text-slate-500">{t("Expires")}</dt>
            <dd>{formatDateTime(donation.expiresAt)}</dd>
          </div>
        </dl>

        {donation.tags?.length ? (
          <div className="mt-3 flex flex-wrap gap-1">
            {donation.tags.map((tag) => (
              <span
                key={tag}
                className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600"
              >
                {tag}
              </span>
            ))}
          </div>
        ) : null}

        {eligibility ? (
          <div
            className={`mt-3 rounded-lg px-3 py-2 text-xs ${
              eligibility.eligible
                ? "bg-emerald-50 text-emerald-700"
                : "bg-amber-50 text-amber-800"
            }`}
          >
            {eligibility.eligible ? (
              <p>
                {t(
                  "Matches your profile: pickup window {window}h within the {safe}h {storage} estimate, and you accept {category}.",
                  {
                    window: eligibility.windowHours,
                    safe: eligibility.safeHours,
                    storage: t(donation.storageType),
                    category: t(donation.category),
                  },
                )}
              </p>
            ) : (
              <p>
                {t("Not matchable for your charity")}:{" "}
                {eligibility.reasons.join(", ")}.
              </p>
            )}
            <p className="mt-1 text-slate-500">
              {t("Educational estimate, not a food safety certificate.")}
            </p>
          </div>
        ) : null}
      </div>

      <div className="card space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <p className="font-medium">{t("Where to collect")}</p>
          {away ? (
            <p className="text-sm text-slate-500">
              {away} {t("from your charity")}
            </p>
          ) : null}
        </div>

        <DonationsMap
          donations={[donation]}
          center={user?.location}
          {...(user?.location && {
            self: {
              lat: user.location.lat,
              lng: user.location.lng,
              label: t("Your charity"),
            },
          })}
        />

        <p className="text-xs text-slate-500">
          {t("Green pin is the pickup point, blue pin is your charity.")}
        </p>
      </div>

      <div className="card space-y-3">
        <p className="font-medium">{t("Request this donation")}</p>
        <p className="text-sm text-slate-500">
          {t(
            "Add a short note with your pickup plan. The donor will accept or reject it.",
          )}
        </p>

        {error ? <ErrorBox message={error} /> : null}

        {user && user.verificationStatus !== "Approved" ? (
          <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">
            {t("Your charity account is {status}.", {
              status: t(user.verificationStatus ?? "Pending"),
            })}{" "}
            {t("Requesting food unlocks after the admin approves it.")}
          </p>
        ) : null}

        <textarea
          className="input"
          rows={3}
          placeholder={t(
            "We can collect within 2 hours with a refrigerated van.",
          )}
          value={note}
          onChange={(event) => setNote(event.target.value)}
        />

        <button
          className="btn-primary"
          onClick={() => void request()}
          disabled={
            sending ||
            user?.verificationStatus !== "Approved" ||
            donation.status !== "Available" ||
            eligibility?.eligible === false
          }
        >
          {sending
            ? t("Sending...")
            : eligibility?.eligible === false
              ? t("Not eligible for your charity")
              : donation.status === "Available"
                ? t("Send request")
                : t("Not available")}
        </button>
      </div>
    </div>
  );
};
