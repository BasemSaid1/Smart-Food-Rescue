import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api, errorMessage } from "../../lib/api";
import type { Donation } from "../../types";
import { ErrorBox, Spinner } from "../../components/Spinner";
import { StatusBadge } from "../../components/StatusBadge";
import { DonationImages } from "../../components/DonationImages";
import { formatDateTime, personName, timeLeft } from "../../lib/format";
import { useAuth } from "../../lib/auth";

export const CharityDonationDetail = () => {
  const { user } = useAuth();
  const { donationId } = useParams();
  const navigate = useNavigate();
  const [donation, setDonation] = useState<Donation | null>(null);
  const [eligibility, setEligibility] =
    useState<Donation["eligibility"]>(undefined);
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
      }>(`/donations/${donationId}`);
      setDonation(response.data.donation);
      setEligibility(response.data.eligibility);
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
  if (!donation) return <ErrorBox message={error || "Donation not found"} />;

  const donor =
    typeof donation.createdBy === "object" ? donation.createdBy : null;

  return (
    <div className="space-y-6">
      <Link to="/charity" className="text-sm text-brand-700 hover:underline">
        Back to available food
      </Link>

      <div className="card">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-xl font-semibold">{donation.title}</h1>
            <p className="text-sm text-slate-500">
              {donation.quantityKg} kg - {donation.category} -{" "}
              {timeLeft(donation.expiresAt)}
            </p>
          </div>
          <StatusBadge status={donation.status} />
        </div>

        {donation.description ? (
          <p className="mt-3 text-sm text-slate-600">{donation.description}</p>
        ) : null}

        <DonationImages images={donation.images} />

        <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <dt className="text-slate-500">Pickup</dt>
            <dd>{donation.pickupAddress}</dd>
          </div>
          <div>
            <dt className="text-slate-500">Donor</dt>
            <dd>{personName(donor ?? undefined)}</dd>
          </div>
          <div>
            <dt className="text-slate-500">Prepared</dt>
            <dd>
              {formatDateTime(donation.preparedAt)} ({donation.storageType})
            </dd>
          </div>
          <div>
            <dt className="text-slate-500">Expires</dt>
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
                Matches your profile: pickup window {eligibility.windowHours}h
                within the {eligibility.safeHours}h {donation.storageType}{" "}
                estimate, and you accept {donation.category}.
              </p>
            ) : (
              <p>
                Not matchable for your charity: {eligibility.reasons.join(", ")}
                .
              </p>
            )}
            <p className="mt-1 text-slate-500">
              Educational estimate, not a food safety certificate.
            </p>
          </div>
        ) : null}
      </div>

      <div className="card space-y-3">
        <p className="font-medium">Request this donation</p>
        <p className="text-sm text-slate-500">
          Add a short note with your pickup plan. The donor will accept or
          reject it.
        </p>

        {error ? <ErrorBox message={error} /> : null}

        {user && user.verificationStatus !== "Approved" ? (
          <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">
            Your charity account is {user.verificationStatus ?? "Pending"}.
            Requesting food unlocks after the admin approves it.
          </p>
        ) : null}

        <textarea
          className="input"
          rows={3}
          placeholder="We can collect within 2 hours with a refrigerated van."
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
            ? "Sending..."
            : eligibility?.eligible === false
              ? "Not eligible for your charity"
              : donation.status === "Available"
                ? "Send request"
                : "Not available"}
        </button>
      </div>
    </div>
  );
};
