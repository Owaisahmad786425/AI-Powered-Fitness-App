import { useEffect, useState } from "react";
import { apiRequest } from "./api.js";
import { InsightBody } from "./views.jsx";

function useAccountResource(path, initial = null) {
  const [value, setValue] = useState(initial);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(Boolean(path));
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!path) return;
    const controller = new AbortController();
    setLoading(true);
    setError("");
    apiRequest(path, { signal: controller.signal })
      .then((data) => {
        if (!controller.signal.aborted) setValue(data);
      })
      .catch((err) => {
        if (!controller.signal.aborted) setError(err.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [path, attempt]);
  return { value, error, loading, retry: () => setAttempt((n) => n + 1) };
}

export function WorkoutFeedback({ id, cached }) {
  const data = useAccountResource(
    "/api/recommendations/activity/" + encodeURIComponent(id),
    cached,
  );
  return (
    <>
      {data.value && <InsightBody entry={data.value} />}
      {data.error && <p role="alert">{data.error}</p>}
      {!data.value && !data.error && (
        <p>
          {data.loading
            ? "Checking for feedback…"
            : "No recommendation yet for this workout."}
        </p>
      )}
      {!data.loading && (!data.value || data.error) && (
        <button className="text-button" onClick={data.retry}>
          Check again
        </button>
      )}
    </>
  );
}

function Profile({ account, onLogout }) {
  const result = useAccountResource(
    "/api/users/" + encodeURIComponent(account.id),
  );
  return (
    <>
      <h1>My profile</h1>
      {result.loading && <p>Loading your profile…</p>}
      {result.error && (
        <p role="alert">
          {result.error} <button onClick={result.retry}>Retry</button>
        </p>
      )}
      {result.value && (
        <dl>
          <dt>Name</dt>
          <dd>
            {[result.value.firstName, result.value.lastName]
              .filter(Boolean)
              .join(" ") || account.name}
          </dd>
          <dt>Email</dt>
          <dd>{result.value.email || "Unavailable"}</dd>
        </dl>
      )}
      <a href="#overview">Open my journal</a>{" "}
      <button className="button subtle" onClick={onLogout}>
        Sign out
      </button>
    </>
  );
}

export function AccountPage({
  page,
  account,
  ready,
  configured,
  onLogin,
  onRegister,
  onLogout,
}) {
  const registration = page === "register";
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function continueToProvider() {
    setBusy(true);
    setError("");
    try {
      await (registration ? onRegister() : onLogin());
    } catch {
      setError("Could not open the account service. Please try again.");
      setBusy(false);
    }
  }
  return (
    <section className="card account-page">
      {account ? (
        <Profile key={account.id} account={account} onLogout={onLogout} />
      ) : (
        <>
          <h1>{registration ? "Create an account" : "Log in to Paceform"}</h1>
          <p>
            {configured
              ? registration
                ? "Create your fitness account on Keycloak to sync workouts and receive personal feedback."
                : "Continue to Keycloak to log in to your fitness account."
              : "This site is waiting for a connection to the Keycloak account service. In the meantime, you can save workouts on this device."}
          </p>
          {configured && (
            <button
              className="button primary"
              disabled={!ready || busy}
              onClick={continueToProvider}
            >
              {registration ? "Register with Keycloak" : "Log in with Keycloak"}
            </button>
          )}
          {error && <p role="alert">{error}</p>}
          <a href={registration ? "#login" : "#register"}>
            {registration
              ? "Already registered? Log in"
              : "New to Paceform? Create an account"}
          </a>
          <a href="#overview">Open device journal</a>
        </>
      )}
    </section>
  );
}
