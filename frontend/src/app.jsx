import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  accountEnabled,
  apiRequest,
  initializeAccount,
  signIn,
  registerAccount,
  signOut,
} from "./api.js";
import { Brand, Icon } from "./icons.jsx";
import {
  readDevice,
  accountPrefix,
  sampleJournal,
  sorted,
  storagePrefix,
  storeWorkout,
} from "./journal.js";
import {
  Detail,
  Dialog,
  Insights,
  Journal,
  LogForm,
  Overview,
} from "./views.jsx";
import "./style.css";
import { AccountPage, WorkoutFeedback } from "./account.jsx";

const pages = {
  overview: ["Overview", "grid"],
  journal: ["Activity log", "book"],
  insights: ["Insights", "spark"],
};
const currentPage = () =>
  Object.hasOwn(pages, location.hash.slice(1)) ||
  ["login", "register", "profile"].includes(location.hash.slice(1))
    ? location.hash.slice(1)
    : "overview";
function getDeviceRows() {
  try {
    return { rows: readDevice(localStorage), error: "" };
  } catch {
    return {
      rows: [],
      error:
        "Browser storage is unavailable. Enable storage to save a device workout.",
    };
  }
}
function newestInsights(entries) {
  return [...entries].sort(
    (a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0),
  );
}

function App() {
  const [page, setPage] = useState(currentPage);
  const [device, setDevice] = useState(getDeviceRows);
  const [account, setAccount] = useState(null);
  const [authReady, setAuthReady] = useState(!accountEnabled);
  const [sample, setSample] = useState(false);
  const [workspace, setWorkspace] = useState(false);
  const [logging, setLogging] = useState(false);
  const [detail, setDetail] = useState(null);
  const [rows, setRows] = useState([]);
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(false);
  const [checking, setChecking] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [insightError, setInsightError] = useState("");
  const [notice, setNotice] = useState("");
  const [accountError, setAccountError] = useState("");
  const [refresh, setRefresh] = useState(0);
  const [newest, setNewest] = useState(null);
  const model = useMemo(() => sampleJournal(), []);
  const mode = sample ? "sample" : account ? "account" : "device";
  const workouts = sample ? model.workouts : account ? rows : device.rows;
  const insights = sample ? model.insights : account ? entries : [];
  const generation = useRef(0);
  const readInsights = useCallback(async (subject, signal) => {
    const result = await apiRequest(
      "/api/recommendations/user/" + encodeURIComponent(subject),
      { signal },
    );
    if (!Array.isArray(result))
      throw new Error("The AI service returned an unexpected response.");
    return newestInsights(result);
  }, []);

  useEffect(() => {
    let active = true;
    function ended() {
      sessionStorage.removeItem("paceform-account");
      setAccount(null);
      setRows([]);
      setEntries([]);
      setNewest(null);
      setDetail(null);
      setLogging(false);
      setAccountError(
        "Your session ended. Sign in again to open your account journal.",
      );
    }
    function navigate() {
      setPage(currentPage());
      setDetail(null);
      window.scrollTo(0, 0);
    }
    function synchronize(event) {
      if (event.key === null || event.key.startsWith(storagePrefix))
        setDevice(getDeviceRows());
    }
    initializeAccount()
      .then((identity) => {
        if (active) setAccount(identity);
      })
      .catch(() => {
        if (active)
          setAccountError(
            "Sign-in could not be completed. Check the Keycloak connection and reload.",
          );
      })
      .finally(() => {
        if (active) setAuthReady(true);
      });
    window.addEventListener("hashchange", navigate);
    window.addEventListener("storage", synchronize);
    window.addEventListener("paceform-session-ended", ended);
    return () => {
      active = false;
      window.removeEventListener("hashchange", navigate);
      window.removeEventListener("storage", synchronize);
      window.removeEventListener("paceform-session-ended", ended);
    };
  }, []);

  useEffect(() => {
    if (!account) return;
    const abort = new AbortController();
    setLoading(true);
    setLoadError("");
    setInsightError("");
    async function load() {
      try {
        const activities = readDevice(localStorage, accountPrefix(account.id));
        if (!abort.signal.aborted) setRows(sorted(activities));
      } catch (err) {
        if (!abort.signal.aborted) setLoadError("The workout history in this browser could not be read.");
      } finally {
        if (!abort.signal.aborted) setLoading(false);
      }
      if (abort.signal.aborted) return;
      setChecking(true);
      try {
        const result = await readInsights(account.id, abort.signal);
        if (!abort.signal.aborted) setEntries(result);
      } catch (err) {
        if (!abort.signal.aborted) setInsightError(err.message);
      } finally {
        if (!abort.signal.aborted) setChecking(false);
      }
    }
    load();
    return () => abort.abort();
  }, [account, refresh, readInsights]);

  useEffect(() => {
    if (
      !account ||
      !newest ||
      entries.some((item) => item.activityId === newest)
    )
      return;
    const abort = new AbortController();
    let timer;
    let attempts = 0;
    async function poll() {
      try {
        const result = await readInsights(account.id, abort.signal);
        if (abort.signal.aborted) return;
        setEntries(result);
        setInsightError("");
        if (result.some((item) => item.activityId === newest)) {
          setNewest(null);
          return;
        }
      } catch (err) {
        if (abort.signal.aborted) return;
        setInsightError(err.message);
        return;
      }
      if (++attempts < 8) timer = setTimeout(poll, 8000);
    }
    timer = setTimeout(poll, 3500);
    return () => {
      clearTimeout(timer);
      abort.abort();
    };
  }, [
    account,
    newest,
    readInsights,
    entries.some((item) => item.activityId === newest),
  ]);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(""), 4500);
    return () => clearTimeout(timer);
  }, [notice]);
  useEffect(() => {
    document.title =
      (pages[page]?.[0] ||
        { login: "Log in", register: "Create account", profile: "My profile" }[
          page
        ]) + " · Paceform";
  }, [page]);
  useEffect(() => {
    generation.current++;
  }, [account]);

  function go(view) {
    location.hash = view;
  }
  function exitSample(openForm = false) {
    setSample(false);
    setWorkspace(false);
    setDetail(null);
    if (openForm) setLogging(true);
  }
  function showSample() {
    setSample(true);
    setWorkspace(false);
    setDetail(null);
    setNotice("");
  }
  async function login() {
    setWorkspace(false);
    try {
      await signIn();
    } catch {
      setAccountError(
        "Sign-in could not start. Check the Keycloak connection and reload.",
      );
    }
  }
  async function logout() {
    try {
      await signOut();
    } catch {
      setAccountError("Sign-out could not finish. Please try again.");
    }
  }
  async function save(fields) {
    if (account) {
      const version = generation.current;
      const saved = await apiRequest("/api/activities", {
        method: "POST",
        body: { ...fields, userId: account.id },
      });
      if (!saved?.id)
        throw new Error(
          "The service did not confirm the save. Check your log before retrying.",
        );
      if (version !== generation.current) return;
      const workout = { ...saved, startTime: saved.startTime || fields.startTime };
      let message = "Workout saved to your account.";
      try {
        localStorage.setItem(accountPrefix(account.id) + saved.id, JSON.stringify(workout));
      } catch {
        message = "Workout saved to your account. Browser history is unavailable.";
      }
      setRows((old) => sorted([workout, ...old.filter((r) => r.id !== saved.id)]));
      setNewest(saved.id);
      setNotice(message);
    } else {
      try {
        storeWorkout(localStorage, fields);
        setDevice(getDeviceRows());
      } catch {
        throw new Error(
          "Could not save this workout. Check available browser storage and try again.",
        );
      }
      setNotice("Workout saved on this device.");
    }
    setLogging(false);
  }
  const errorText =
    mode === "account" ? loadError : mode === "device" ? device.error : "";
  const bodyBusy = !authReady || (mode === "account" && loading);
  const label = sample
    ? "Sample journal"
    : account
      ? account.name
      : "Device journal";

  return (
    <>
      <a
        className="skip"
        href="#main"
        onClick={(event) => {
          event.preventDefault();
          document.getElementById("main").focus();
        }}
      >
        Skip to content
      </a>
      <header className="site-header">
        <div className="header-inner">
          <a
            href="#overview"
            className="brand-link"
            aria-label="Paceform overview"
          >
            <Brand />
          </a>
          <nav aria-label="Main navigation">
            {Object.entries(pages).map(([key, [name, icon]]) => (
              <a
                key={key}
                href={"#" + key}
                className={page === key ? "active" : ""}
                aria-current={page === key ? "page" : undefined}
              >
                <Icon name={icon} size={16} />
                {name}
              </a>
            ))}
          </nav>
          <div className="account-links">
            {accountEnabled && <a href={account ? "#profile" : "#login"}>
              {account ? "My profile" : "Log in"}
            </a>}
            {accountEnabled && !account && <a href="#register">Create account</a>}
            <button
              className="workspace-button"
              onClick={() => setWorkspace(true)}
              aria-label={"Choose journal. Current journal: " + label}
            >
              <span className="workspace-symbol">
                <Icon
                  name={
                    mode === "account"
                      ? "user"
                      : mode === "sample"
                        ? "book"
                        : "device"
                  }
                  size={16}
                />
              </span>
              <span>{label}</span>
              <Icon name="down" size={13} />
            </button>
          </div>
        </div>
      </header>
      <main id="main" tabIndex="-1" className="container">
        {sample && (
          <div className="mode-banner">
            <span>
              <strong>Sample journal</strong>{" "}
              <span>· Example workouts and feedback</span>
            </span>
            <button onClick={() => exitSample()}>
              Back to my journal
            </button>
          </div>
        )}
        {accountError && (
          <p className="error" role="alert">
            {accountError}
          </p>
        )}
        {errorText && (
          <div className="error" role="alert">
            {errorText}{" "}
            {mode === "account" && (
              <button onClick={() => setRefresh((r) => r + 1)}>Retry</button>
            )}
          </div>
        )}
        {["login", "register", "profile"].includes(page) && (
          <AccountPage
            key={page}
            page={page}
            account={account}
            ready={authReady}
            configured={accountEnabled}
            onLogin={signIn}
            onRegister={registerAccount}
            onLogout={logout}
          />
        )}
        {page === "overview" && (
          <Overview
            rows={workouts}
            mode={mode}
            busy={bodyBusy}
            unavailable={Boolean(errorText)}
            onLog={() => setLogging(true)}
            onSample={showSample}
            onPersonal={() => exitSample(true)}
            onOpen={setDetail}
            onJournal={() => go("journal")}
          />
        )}
        {page === "journal" && (
          <Journal
            rows={workouts}
            onLog={() => setLogging(true)}
            onOpen={setDetail}
            busy={bodyBusy}
            unavailable={Boolean(errorText)}
            sample={sample}
          />
        )}
        {page === "insights" && (
          <Insights
            rows={workouts}
            entries={insights}
            mode={mode}
            configured={accountEnabled}
            loading={checking}
            error={mode === "account" ? insightError : ""}
            onRetry={() => setRefresh((r) => r + 1)}
            onSample={showSample}
            onSignIn={login}
          />
        )}
      </main>
      <footer className="footer">
        <span>
          Paceform <i>/</i> Training journal
        </span>
        <span className="footer-mode">
          <span />
          {mode === "sample"
            ? "Viewing sample data"
            : mode === "account"
              ? "Connected to your fitness account"
              : "Saved on this device"}
        </span>
      </footer>
      {logging && authReady && (
        <LogForm
          account={account}
          onClose={() => setLogging(false)}
          onSave={save}
        />
      )}
      {detail && (
        <Detail
          row={detail}
          feedback={
            mode === "account" ? (
              <WorkoutFeedback
                key={detail.id}
                id={detail.id}
                cached={insights.find((item) => item.activityId === detail.id)}
              />
            ) : null
          }
          insight={insights.find((item) => item.activityId === detail.id)}
          mode={mode}
          onClose={() => setDetail(null)}
        />
      )}
      {workspace && (
        <Dialog title="Choose a journal" onClose={() => setWorkspace(false)}>
          <div className="workspace-list">
            <button onClick={() => exitSample()}>
              <Icon name={account ? "user" : "device"} />
              <span>
                <strong>
                  {account ? "My account journal" : "My device journal"}
                </strong>
                <small>
                  {account
                    ? "Workouts saved to your fitness account."
                    : "Workouts saved in this browser."}
                </small>
              </span>
              <Icon name={sample ? "chev" : "check"} size={17} />
            </button>
            <button onClick={showSample}>
              <Icon name="book" />
              <span>
                <strong>Sample journal</strong>
                <small>Explore a week of example workouts and feedback.</small>
              </span>
              <Icon name={sample ? "check" : "chev"} size={17} />
            </button>
            {accountEnabled && (
              <button onClick={account ? logout : login}>
                <Icon name="user" />
                <span>
                  <strong>
                    {account ? "Sign out" : "Sign in to my account"}
                  </strong>
                  <small>
                    {account
                      ? "Return to the journal on this device."
                      : "Use your Keycloak account for synced workouts and AI feedback."}
                  </small>
                </span>
                <Icon name="chev" size={17} />
              </button>
            )}
          </div>
        </Dialog>
      )}
      <div className="toast-area" role="status">
        {notice && (
          <span className="toast">
            <Icon name="check" size={16} />
            {notice}
          </span>
        )}
      </div>
    </>
  );
}
createRoot(document.getElementById("root")).render(<App />);
