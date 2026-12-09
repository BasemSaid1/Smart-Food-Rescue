import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, errorMessage } from "../../lib/api";
import type { Donation, FoodRequest, User } from "../../types";
import { EmptyState, ErrorBox, Spinner } from "../../components/Spinner";
import { StatusBadge } from "../../components/StatusBadge";
import { distanceLabel, formatDateTime, personName } from "../../lib/format";

export const IncomingRequests = () => {
  const [requests, setRequests] = useState<FoodRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const response = await api<{ requests: FoodRequest[] }>(
        "/requests/incoming?limit=50",
      );
      setRequests(response.data.requests);
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const act = async (requestId: string, action: "accept" | "reject") => {
    setError("");
    try {
      await api(`/requests/${requestId}/${action}`, {
        method: "PATCH",
        body: {},
      });
      await load();
    } catch (caught) {
      setError(errorMessage(caught));
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold">Incoming requests</h1>
        <p className="text-sm text-slate-500">
          Accept the charity that can collect the food in time. The distance is
          measured from your pickup point to the charity address.
        </p>
      </div>

      {error ? <ErrorBox message={error} /> : null}
      {loading ? <Spinner /> : null}

      {!loading && requests.length === 0 ? (
        <EmptyState
          title="No requests yet"
          hint="When a charity requests one of your donations it will appear here."
        />
      ) : null}

      <div className="space-y-3">
        {requests.map((request) => {
          const donation = request.donationId as Donation;
          const charity = request.charityId as User;
          const away = distanceLabel(request.distanceKm);

          return (
            <div key={request._id} className="card">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-medium">{donation?.title ?? "Donation"}</p>
                  <p className="text-sm text-slate-500">
                    {personName(charity)} - {charity?.address ?? "no address"}
                  </p>

                  <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                    {away ? (
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 font-medium text-slate-700">
                        {away} from the pickup point
                      </span>
                    ) : (
                      <span className="rounded-full bg-amber-50 px-2 py-0.5 font-medium text-amber-800">
                        Distance unknown, the charity has no location saved
                      </span>
                    )}
                    {charity?.phone ? <span>Phone: {charity.phone}</span> : null}
                    {donation?.pickupAddress ? (
                      <span className="truncate">
                        Pickup: {donation.pickupAddress}
                      </span>
                    ) : null}
                  </div>

                  {request.note ? (
                    <p className="mt-2 text-sm text-slate-600">
                      "{request.note}"
                    </p>
                  ) : null}
                </div>
                <StatusBadge status={request.status} />
              </div>

              <div className="mt-2 flex flex-wrap items-center gap-3">
                <p className="text-xs text-slate-400">
                  Requested {formatDateTime(request.createdAt)}
                </p>
                {donation?._id ? (
                  <Link
                    to={`/donor/donations/${donation._id}`}
                    className="text-xs text-brand-700 hover:underline"
                  >
                    Open donation
                  </Link>
                ) : null}
              </div>

              {request.status === "Pending" ? (
                <div className="mt-3 flex gap-2">
                  <button
                    className="btn-primary"
                    onClick={() => void act(request._id, "accept")}
                  >
                    Accept
                  </button>
                  <button
                    className="btn-ghost"
                    onClick={() => void act(request._id, "reject")}
                  >
                    Reject
                  </button>
                </div>
              ) : null}
            </div>
          );
        })}
      </div>
    </div>
  );
};
