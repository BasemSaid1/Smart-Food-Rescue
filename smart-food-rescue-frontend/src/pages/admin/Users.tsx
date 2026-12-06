import { useCallback, useEffect, useState } from "react";
import { api, errorMessage } from "../../lib/api";
import type { User } from "../../types";
import { ErrorBox, Spinner } from "../../components/Spinner";
import { formatDate, personName } from "../../lib/format";

export const AdminUsers = () => {
  const [users, setUsers] = useState<User[]>([]);
  const [role, setRole] = useState("");
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({ limit: "50" });
      if (role) params.set("role", role);
      if (query) params.set("q", query);
      const response = await api<{ users: User[] }>(
        `/admin/users?${params.toString()}`,
      );
      setUsers(response.data.users);
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setLoading(false);
    }
  }, [role, query]);

  useEffect(() => {
    void load();
  }, [load]);

  const toggle = async (user: User) => {
    setError("");
    try {
      await api(`/admin/users/${user._id}/${user.blockedAt ? "unblock" : "block"}`, {
        method: "PATCH",
      });
      await load();
    } catch (caught) {
      setError(errorMessage(caught));
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold">Users</h1>
        <p className="text-sm text-slate-500">
          Donors, charities and admins on the platform.
        </p>
      </div>

      <div className="card grid gap-3 sm:grid-cols-3">
        <div>
          <label className="label">Search</label>
          <input
            className="input"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="name or email"
          />
        </div>
        <div>
          <label className="label">Role</label>
          <select
            className="input"
            value={role}
            onChange={(event) => setRole(event.target.value)}
          >
            <option value="">All</option>
            <option value="Donor">Donor</option>
            <option value="Charity">Charity</option>
            <option value="Admin">Admin</option>
          </select>
        </div>
      </div>

      {error ? <ErrorBox message={error} /> : null}
      {loading ? <Spinner /> : null}

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-xs uppercase text-slate-500">
            <tr>
              <th className="px-4 py-3">Name</th>
              <th className="px-4 py-3">Role</th>
              <th className="px-4 py-3">Joined</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {users.map((user) => (
              <tr key={user._id}>
                <td className="px-4 py-3">
                  <p className="font-medium">{personName(user)}</p>
                  <p className="text-xs text-slate-500">{user.email}</p>
                </td>
                <td className="px-4 py-3">{user.role}</td>
                <td className="px-4 py-3">{formatDate(user.createdAt)}</td>
                <td className="px-4 py-3">
                  {user.blockedAt ? (
                    <span className="rounded-full bg-red-100 px-2 py-0.5 text-xs text-red-700">
                      Blocked
                    </span>
                  ) : (
                    <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs text-emerald-700">
                      Active
                    </span>
                  )}
                </td>
                <td className="px-4 py-3 text-right">
                  {user.role === "Admin" ? null : (
                    <button
                      className="text-xs text-brand-700 hover:underline"
                      onClick={() => void toggle(user)}
                    >
                      {user.blockedAt ? "Unblock" : "Block"}
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
