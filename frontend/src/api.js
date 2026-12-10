import Keycloak from "keycloak-js";

const { gateway, issuer, clientId } = __FITNESS_CONFIG__;
export const accountEnabled = Boolean(issuer && clientId);
let adapter;
let initialization;

export function initializeAccount() {
  if (!accountEnabled) return Promise.resolve(null);
  if (!initialization) {
    const separator = issuer.lastIndexOf("/realms/");
    if (separator < 0 || !issuer.slice(separator + 8))
      throw new Error("Check the configured Keycloak realm URL.");
    adapter = new Keycloak({
      url: issuer.slice(0, separator),
      realm: decodeURIComponent(issuer.slice(separator + 8)),
      clientId,
    });
    adapter.onAuthLogout = () =>
      window.dispatchEvent(new Event("paceform-session-ended"));
    initialization = adapter
      .init({
        pkceMethod: "S256",
        checkLoginIframe: false,
        redirectUri: location.origin + "/",
        ...(sessionStorage.getItem("paceform-account")
          ? { onLoad: "check-sso" }
          : {}),
      })
      .then((signedIn) => {
        if (!signedIn) {
          sessionStorage.removeItem("paceform-account");
          return null;
        }
        sessionStorage.setItem("paceform-account", "1");
        const claims = adapter.tokenParsed;
        return {
          id: claims.sub,
          name: claims.given_name || claims.preferred_username || "Athlete",
        };
      });
  }
  return initialization;
}

export async function signIn() {
  await initializeAccount();
  return adapter.login({ redirectUri: location.origin + "/" });
}

export function signOut() {
  sessionStorage.removeItem("paceform-account");
  return adapter.logout({ redirectUri: location.origin + "/" });
}

export async function registerAccount() {
  await initializeAccount();
  return adapter.register({ redirectUri: location.origin + "/" });
}

export async function apiRequest(path, { method = "GET", body, signal } = {}) {
  try {
    await adapter.updateToken(30);
  } catch {
    adapter.clearToken();
    throw new Error("Your session ended. Sign in again to use your account.");
  }
  const headers = {
    Accept: "application/json",
    Authorization: "Bearer " + adapter.token,
  };
  if (body) headers["Content-Type"] = "application/json";
  let response;
  try {
    response = await fetch(gateway + path, {
      method,
      headers,
      signal: signal
        ? AbortSignal.any([signal, AbortSignal.timeout(20000)])
        : AbortSignal.timeout(20000),
      ...(body ? { body: JSON.stringify(body) } : {}),
      cache: "no-store",
      redirect: "error",
    });
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new Error(
      "The fitness gateway could not be reached. Check your connection and try again.",
    );
  }
  if (response.status === 401) {
    adapter.clearToken();
    throw new Error("Your session ended. Sign in again to use your account.");
  }
  if (
    !response.ok &&
    response.status === 404 &&
    path.startsWith("/api/recommendations/activity/")
  )
    return null;
  if (!response.ok)
    throw new Error(
      "The fitness service returned " + response.status + ". Please try again.",
    );
  if (!response.headers.get("content-type")?.includes("application/json")) {
    throw new Error(
      "The gateway returned an unexpected response. Check the configured gateway URL.",
    );
  }
  return response.json();
}
