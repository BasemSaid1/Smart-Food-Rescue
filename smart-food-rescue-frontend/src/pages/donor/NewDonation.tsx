import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { api, errorMessage } from "../../lib/api";
import { CATEGORIES } from "../../types";
import { MapPicker } from "../../components/MapPicker";
import { ErrorBox } from "../../components/Spinner";

const localInput = (date: Date): string => {
  const offset = date.getTimezoneOffset();
  return new Date(date.getTime() - offset * 60 * 1000)
    .toISOString()
    .slice(0, 16);
};

export const NewDonation = () => {
  const navigate = useNavigate();
  const [form, setForm] = useState({
    title: "",
    description: "",
    category: "Cooked",
    quantityKg: 5,
    pickupAddress: "",
    lat: 30.0444,
    lng: 31.2357,
    availableFrom: localInput(new Date()),
    expiresAt: localInput(new Date(Date.now() + 12 * 60 * 60 * 1000)),
  });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const update = (key: keyof typeof form, value: string | number) =>
    setForm((current) => ({ ...current, [key]: value }));

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError("");
    setLoading(true);
    try {
      const response = await api<{ donation: { _id: string } }>("/donations", {
        method: "POST",
        body: {
          title: form.title,
          ...(form.description && { description: form.description }),
          category: form.category,
          quantityKg: Number(form.quantityKg),
          pickupAddress: form.pickupAddress,
          lat: Number(form.lat),
          lng: Number(form.lng),
          availableFrom: new Date(form.availableFrom).toISOString(),
          expiresAt: new Date(form.expiresAt).toISOString(),
        },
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
        <h1 className="text-xl font-semibold">New donation</h1>
        <p className="text-sm text-slate-500">
          Add the food details, pickup point and expiry time.
        </p>
      </div>

      <form onSubmit={submit} className="grid gap-6 lg:grid-cols-2">
        <div className="card space-y-4">
          {error ? <ErrorBox message={error} /> : null}

          <div>
            <label className="label">Title</label>
            <input
              className="input"
              value={form.title}
              onChange={(event) => update("title", event.target.value)}
              required
              minLength={3}
            />
          </div>

          <div>
            <label className="label">Description (optional)</label>
            <textarea
              className="input"
              rows={3}
              value={form.description}
              onChange={(event) => update("description", event.target.value)}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">Category</label>
              <select
                className="input"
                value={form.category}
                onChange={(event) => update("category", event.target.value)}
              >
                {CATEGORIES.map((category) => (
                  <option key={category} value={category}>
                    {category}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">Quantity (kg)</label>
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
            <label className="label">Pickup address</label>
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
              <label className="label">Available from</label>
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
              <label className="label">Expires at</label>
              <input
                type="datetime-local"
                className="input"
                value={form.expiresAt}
                onChange={(event) => update("expiresAt", event.target.value)}
                required
              />
            </div>
          </div>

          <button className="btn-primary w-full" disabled={loading}>
            {loading ? "Publishing..." : "Publish donation"}
          </button>
        </div>

        <div className="card space-y-3">
          <p className="text-sm font-medium">Pickup location</p>
          <MapPicker
            lat={Number(form.lat)}
            lng={Number(form.lng)}
            onChange={(lat, lng, label) => {
              update("lat", lat);
              update("lng", lng);
              if (label && !form.pickupAddress) update("pickupAddress", label);
            }}
          />
        </div>
      </form>
    </div>
  );
};
