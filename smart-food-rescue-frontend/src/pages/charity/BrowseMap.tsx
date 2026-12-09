import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api, errorMessage } from "../../lib/api";
import { useAuth } from "../../lib/auth";
import type { Donation } from "../../types";
import { DonationsMap } from "../../components/DonationsMap";
import { ErrorBox, Spinner } from "../../components/Spinner";

export const CharityMap = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [donations, setDonations] = useState<Donation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const params = new URLSearchParams({ limit: "50" });

    if (user?.location) {
      params.set("lat", String(user.location.lat));
      params.set("lng", String(user.location.lng));
    }

    api<{ donations: Donation[] }>(`/donations?${params.toString()}`)
      .then((response) => setDonations(response.data.donations))
      .catch((caught) => setError(errorMessage(caught)))
      .finally(() => setLoading(false));
  }, [user?.location]);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-semibold">Food near you</h1>
        <p className="text-sm text-slate-500">
          Tap a pin to open the donation.
        </p>
      </div>

      {error ? <ErrorBox message={error} /> : null}
      {loading ? <Spinner /> : null}

      {!loading && donations.length > 0 ? (
        <DonationsMap
          donations={donations}
          center={user?.location}
          {...(user?.location && {
            self: {
              lat: user.location.lat,
              lng: user.location.lng,
              label: "Your charity",
            },
          })}
          onSelect={(donation) => navigate(`/charity/donations/${donation._id}`)}
        />
      ) : null}
    </div>
  );
};
