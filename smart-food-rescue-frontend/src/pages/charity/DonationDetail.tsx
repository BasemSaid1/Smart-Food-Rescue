import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api, errorMessage } from "../../lib/api";
import type { Donation } from "../../types";
import { ErrorBox, Spinner } from "../../components/Spinner";
import { StatusBadge } from "../../components/StatusBadge";
import { formatDateTime, personName, timeLeft } from "../../lib/format";

export const CharityDonationDetail = () => {
  const { donationId } = useParams();
  const navigate = useNavigate();
  const [donation, setDonation] = useState<Donation | null>(null);
  const [note, setNote] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    if (!donationId) return;
    setLoading(true);
    try {
      const response = await api<{ donation: Donation }>(
        `/donations/${donationId}`,
      );
      setDonation(response.data.donation);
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

  const donor = typeof donation.createdBy === "object" ? donation.createdBy : null;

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

        <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-3">
          <div>
            <dt className="text-slate-500">Pickup</dt>
            <dd>{donation.pickupAddress}</dd>
          </div>
          <div>
            <dt className="text-slate-500">Donor</dt>
            <dd>{personName(donor ?? undefined)}</dd>
          </div>
          <div>
            <dt className="text-slate-500">Expires</dt>
            <dd>{formatDateTime(donation.expiresAt)}</dd>
          </div>
        </dl>
      </div>

      <div className="card space-y-3">
        <p className="font-medium">Request this donation</p>
        <p className="text-sm text-slate-500">
          Add a short note with your pickup plan. The donor will accept or reject
          it.
        </p>

        {error ? <ErrorBox message={error} /> : null}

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
          disabled={sending || donation.status !== "Available"}
        >
          {sending
            ? "Sending..."
            : donation.status === "Available"
              ? "Send request"
              : "Not available"}
        </button>
      </div>
    </div>
  );
};
