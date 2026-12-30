import { useEffect, useState } from "react";
import {
  CalendarDays,
  CircleHelp,
  Fingerprint,
  LoaderCircle,
  Search,
  Trash2,
  UsersRound,
} from "lucide-react";
import { api } from "../services/api";
import type { User } from "../types/api";

export function Users() {
  const [users, setUsers] = useState<User[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function load(query = search) {
    setLoading(true);
    setError("");
    try {
      setUsers(await api.users(query));
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "Could not load enrolled people.",
      );
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => {
    void load("");
  }, []);

  async function remove(user: User) {
    if (
      !window.confirm(
        `Delete ${user.name}'s enrollment and biometric data? This cannot be undone.`,
      )
    )
      return;
    setBusyId(user.user_id);
    setError("");
    setNotice("");
    try {
      await api.deleteUser(user.user_id);
      setNotice(`${user.name} and their biometric templates were deleted.`);
      await load();
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "Could not delete the enrollment.",
      );
    } finally {
      setBusyId("");
    }
  }

  return (
    <section className="panel users-panel">
      <div className="panel-heading users-heading">
        <div>
          <div className="section-kicker">ENROLLED DIRECTORY</div>
          <h2>
            Consenting people{" "}
            <span className="count-badge">{users.length}</span>
          </h2>
          <p>
            Public profile fields only. Raw images and face embeddings are never
            returned.
          </p>
        </div>
        <div className="search-field">
          <Search size={16} />
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") void load(search);
            }}
            placeholder="Search name or ID…"
            aria-label="Search users"
          />
          <button onClick={() => void load(search)}>Search</button>
        </div>
      </div>
      {error && (
        <div className="inline-error form-feedback">
          <CircleHelp size={15} />
          {error}
        </div>
      )}
      {notice && (
        <div className="inline-success form-feedback">
          <Fingerprint size={15} />
          {notice}
        </div>
      )}
      {loading ? (
        <div className="state-panel">
          <LoaderCircle size={21} className="spin" />
          Loading enrollments…
        </div>
      ) : users.length ? (
        <div className="table-scroll">
          <table className="users-table">
            <thead>
              <tr>
                <th>PERSON</th>
                <th>USER ID</th>
                <th>REGISTERED</th>
                <th>SAMPLES</th>
                <th>STATUS</th>
                <th aria-label="Actions" />
              </tr>
            </thead>
            <tbody>
              {users.map((user) => (
                <tr key={user.user_id}>
                  <td>
                    <div className="person-cell">
                      <div className="person-avatar">
                        {user.name
                          .split(/\s+/)
                          .map((part) => part[0])
                          .join("")
                          .slice(0, 2)
                          .toUpperCase()}
                      </div>
                      <div>
                        <strong>{user.name}</strong>
                        <span>Consented enrollment</span>
                      </div>
                    </div>
                  </td>
                  <td className="id-cell">{user.user_id}</td>
                  <td>
                    <span className="date-cell">
                      <CalendarDays size={14} />
                      {new Date(user.registered_at).toLocaleDateString()}
                    </span>
                  </td>
                  <td>
                    <span className="sample-badge">
                      <Fingerprint size={13} />
                      {user.sample_count} samples
                    </span>
                  </td>
                  <td>
                    <span className="status-pill status-known">Active</span>
                  </td>
                  <td>
                    <button
                      className="delete-user"
                      aria-label={`Delete ${user.name}`}
                      title="Delete enrollment and biometric data"
                      onClick={() => void remove(user)}
                      disabled={busyId === user.user_id}
                    >
                      {busyId === user.user_id ? (
                        <LoaderCircle size={15} className="spin" />
                      ) : (
                        <Trash2 size={15} />
                      )}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="empty-directory">
          <div className="empty-ring">
            <UsersRound size={21} />
          </div>
          <strong>
            {search ? "No matching people" : "No enrollments yet"}
          </strong>
          <span>
            {search
              ? "Try another name or ID."
              : "Only consenting people enrolled by your workspace appear here."}
          </span>
        </div>
      )}
      <div className="users-footnote">
        <Fingerprint size={14} />
        <span>
          Biometric embeddings are encrypted at rest. This list contains profile
          metadata only.
        </span>
      </div>
    </section>
  );
}
