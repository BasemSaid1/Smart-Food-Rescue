import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api, errorMessage } from "../../lib/api";
import type { Donation, FoodRequest, User } from "../../types";
import {
  ErrorBox,
  PageHeader,
  SectionCard,
  Spinner,
  WarnBox,
} from "../../components/ui";
import { StatusBadge } from "../../components/StatusBadge";
import { DonationImages } from "../../components/DonationImages";
import { DonationsMap } from "../../components/DonationsMap";
import {
  distanceLabel,
  formatDateTime,
  personName,
  timeLeft,
} from "../../lib/format";
import { useAuth } from "../../lib/auth";
import { RequestChat } from "../../components/RequestChat";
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
  const [myRequest, setMyRequest] = useState<FoodRequest | null>(null);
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

  // لو الجمعية عملت طلب على التبرع ده قبل كده: بنعرض حالة الطلب
  // وزرار المحادثة مع المتبرع، من نفس قائمة الطلبات الموجودة
  useEffect(() => {
    api<{ requests: FoodRequest[] }>("/requests/my?limit=50")
      .then((response) => {
        const found = response.data.requests.find((request) => {
          const donationRef = request.donationId;
          const id =
            typeof donationRef === "string" ? donationRef : donationRef?._id;
          return id === donationId;
        });

        setMyRequest(found ?? null);
      })
      .catch(() => setMyRequest(null));
  }, [donationId]);

  const request = async () => {
    if (!donationId) return;
    setSending(true);
    setError("");
    try {
      await api("/requests", {
        method: "POST",
        body: { donationId, ...(note.trim() && { note: note.trim() }) },
      });
      navigate("/charity/requests");
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setSending(false);
    }
  };

  if (loading) return <Spinner />;
  if (!donation) return <ErrorBox message={error || t("Donation not found")} />;

  const donor =
    typeof donation.createdBy === "object" ? donation.createdBy : null;
  const away = distanceLabel(distanceKm);

  const blockedReason =
    user?.verificationStatus !== "Approved"
      ? t("Your charity account is {status}.", {
          status: t(user?.verificationStatus ?? "Pending"),
        })
      : donation.status !== "Available"
        ? t("Not available")
        : eligibility?.eligible === false
          ? t("Not eligible for your charity")
          : "";

  return (
    <div className="space-y-5">
      <Link to="/charity" className="text-sm text-brand-700 hover:underline">
        ← {t("Back to available food")}
      </Link>

      <PageHeader
        title={donation.title}
        description={`${donation.quantityKg} ${t("kg")} · ${t(
          donation.category,
        )} · ${timeLeft(donation.expiresAt)}`}
        actions={
          <>
            {away ? (
              <span className="chip">
                {away} {t("from your charity")}
              </span>
            ) : (
              <Link
                to="/profile"
                className="rounded-full bg-warn-50 px-2.5 py-1 text-xs font-medium text-warn-700"
              >
                {t("Add your location to see the distance")}
              </Link>
            )}
            <StatusBadge status={donation.status} size="md" />
          </>
        }
      />

      {error ? <ErrorBox message={error} /> : null}

      <div className="grid gap-5 lg:grid-cols-[1.35fr_1fr]">
        <div className="space-y-5">
          <SectionCard title={t("Donation details")}>
            {donation.description ? (
              <p className="text-sm leading-relaxed text-ink-600">
                {donation.description}
              </p>
            ) : null}

            <DonationImages images={donation.images} />

            <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-xs text-ink-500">{t("Pickup")}</dt>
                <dd className="mt-0.5 font-medium text-ink-800">
                  {donation.pickupAddress}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-ink-500">{t("Donor")}</dt>
                <dd className="mt-0.5 text-ink-800">
                  {personName(donor ?? undefined)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-ink-500">{t("Prepared")}</dt>
                <dd className="mt-0.5 text-ink-800">
                  {formatDateTime(donation.preparedAt)} (
                  {t(donation.storageType)})
                </dd>
              </div>
              <div>
                <dt className="text-xs text-ink-500">{t("Expires")}</dt>
                <dd className="mt-0.5 text-ink-800">
                  {formatDateTime(donation.expiresAt)}
                </dd>
              </div>
            </dl>

            {donation.tags?.length ? (
              <div className="mt-3 flex flex-wrap gap-1">
                {donation.tags.map((tag) => (
                  <span key={tag} className="chip">
                    {tag}
                  </span>
                ))}
              </div>
            ) : null}

            {eligibility ? (
              <div
                className={`mt-4 rounded-lg px-3 py-2 text-xs ${
                  eligibility.eligible
                    ? "bg-brand-50 text-brand-700"
                    : "bg-warn-50 text-warn-700"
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
                <p className="mt-1 text-ink-500">
                  {t("Educational estimate, not a food safety certificate.")}
                </p>
              </div>
            ) : null}
          </SectionCard>

          {/* موقع الاستلام: خريطة صغيرة جوه التفاصيل، مش قسم مستقل */}
          <SectionCard
            title={t("Where to collect")}
            description={t("Green pin is the pickup point.")}
            actions={
              away ? (
                <span className="text-xs text-ink-500">
                  {away} {t("from your charity")}
                </span>
              ) : null
            }
          >
            <div className="h-56 overflow-hidden rounded-lg border border-ink-200">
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
            </div>
          </SectionCard>
        </div>

        <div className="space-y-5">
          {myRequest ? (
            <SectionCard
              title={t("Your request on this donation")}
              description={t(
                "Follow it from My Requests, or talk to the donor here.",
              )}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <StatusBadge status={myRequest.status} size="md" />
                <div className="flex flex-wrap gap-2">
                  <RequestChat
                    requestId={myRequest._id}
                    otherName={personName(
                      myRequest.donorId as User | undefined,
                    )}
                    otherRole="Donor"
                    unread={myRequest.unreadMessages ?? 0}
                    canSend={
                      myRequest.status === "Pending" ||
                      myRequest.status === "Accepted" ||
                      myRequest.status === "PickedUp"
                    }
                  />
                  <Link to="/charity/requests" className="btn-ghost">
                    {t("My Requests")}
                  </Link>
                </div>
              </div>
            </SectionCard>
          ) : (
            <SectionCard
              title={t("Request this donation")}
              description={t(
                "Add a short note with your pickup plan. The donor will accept or reject it.",
              )}
            >
              {blockedReason ? <WarnBox>{blockedReason}</WarnBox> : null}

              {user && user.verificationStatus !== "Approved" ? (
                <p className="mt-2 text-xs text-ink-500">
                  {t("Requesting food unlocks after the admin approves it.")}
                </p>
              ) : null}

              <textarea
                className="input mt-3"
                rows={3}
                maxLength={300}
                placeholder={t(
                  "We can collect within 2 hours with a refrigerated van.",
                )}
                value={note}
                onChange={(event) => setNote(event.target.value)}
                aria-label={t("Note")}
              />

              <button
                className="btn-primary mt-3 w-full"
                onClick={() => void request()}
                disabled={sending || Boolean(blockedReason)}
              >
                {sending ? t("Sending...") : t("Send request")}
              </button>
            </SectionCard>
          )}
        </div>
      </div>
    </div>
  );
};
