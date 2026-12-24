import { useCallback, useEffect, useState } from "react";
import { decideBookletRequest, loadBookletRequests } from "./bookletRequestsApi";
import "./ManageTermsList.css";

const STATUS_LABELS = {
  approved: "Approved",
  declined: "Declined",
  ended: "Access ended",
};

const formatTime = (value) =>
  new Date(value).toLocaleString("en-AU", { dateStyle: "medium", timeStyle: "short" });

const errorMessage = (error) =>
  error.status === 401 || error.status === 403
    ? "Please log out and log in again to see booklet requests."
    : "Something went wrong. Please try again.";

// Centre admins answer teachers who ask to open a booklet from another term.
export default function BookletAccessRequests({ onBack, onLoaded }) {
  const [requests, setRequests] = useState(null);
  const [error, setError] = useState("");
  const [decidingId, setDecidingId] = useState(null);

  const refresh = useCallback(
    () =>
      loadBookletRequests().then(
        (loaded) => {
          setRequests(loaded);
          onLoaded(loaded);
        },
        (err) => {
          console.error(err);
          setError(errorMessage(err));
        }
      ),
    [onLoaded]
  );

  useEffect(() => {
    refresh();
  }, [refresh]);

  const decide = async (id, approve) => {
    setDecidingId(id);
    setError("");
    try {
      await decideBookletRequest(id, approve);
    } catch (err) {
      console.error(err);
      // 409: another admin answered first, and the new list shows it
      if (err.status !== 409) setError(errorMessage(err));
    }
    await refresh();
    setDecidingId(null);
  };

  return (
    <div className="manage-terms-page">
      <button type="button" className="back-btn" onClick={onBack}>
        ← Back
      </button>
      <h2>Booklet Requests</h2>
      <p className="page-description">
        Teachers can open booklets from the current term. If you approve a
        request, the teacher can open that one booklet for 7 days.
      </p>

      {error && <p role="alert">{error}</p>}
      {!requests && !error && <p>Loading...</p>}
      {requests?.length === 0 && <p>There are no requests yet.</p>}

      {requests?.length > 0 && (
        <div className="table-container">
          <table className="terms-table">
            <thead>
              <tr>
                <th>Teacher</th>
                <th>Booklet</th>
                <th>Requested</th>
                <th>Answer</th>
              </tr>
            </thead>
            <tbody>
              {requests.map((request) => (
                <tr key={request.id}>
                  <td>{request.teacher_name}</td>
                  <td>{request.booklet_name}</td>
                  <td>{formatTime(request.requested_at)}</td>
                  <td>
                    {request.status === "pending" ? (
                      <>
                        <button
                          type="button"
                          className="action-btn current-btn"
                          disabled={decidingId !== null}
                          onClick={() => decide(request.id, true)}
                        >
                          Approve
                        </button>
                        <button
                          type="button"
                          className="action-btn delete-btn"
                          disabled={decidingId !== null}
                          onClick={() => decide(request.id, false)}
                        >
                          Decline
                        </button>
                      </>
                    ) : (
                      <>
                        <span
                          className={`status ${
                            request.status === "approved" ? "current" : "inactive"
                          }`}
                        >
                          {STATUS_LABELS[request.status]}
                        </span>{" "}
                        by {request.decided_by}
                        {request.status === "approved" &&
                          `, until ${formatTime(request.expires_at)}`}
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
