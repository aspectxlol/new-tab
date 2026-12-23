export class GoogleAuthError extends Error {
  constructor(message) {
    super(message);
    this.name = "GoogleAuthError";
  }
}

export function getGoogleSetupIssue() {
  const chromeApi = globalThis.chrome;
  if (!chromeApi?.runtime?.getManifest) return "extension";
  if (!chromeApi.runtime.getManifest().oauth2?.client_id) {
    return "configuration";
  }
  if (!chromeApi.identity) return "extension";
  return null;
}

export function getGoogleAuthToken(interactive) {
  const chromeApi = globalThis.chrome;
  if (!chromeApi?.identity || !chromeApi?.runtime) {
    return Promise.reject(
      new GoogleAuthError("Google sign-in is only available in Chrome."),
    );
  }

  return new Promise((resolve, reject) => {
    chromeApi.identity.getAuthToken({ interactive }, (token) => {
      const error = chromeApi.runtime.lastError;
      if (error) {
        reject(new GoogleAuthError(error.message));
      } else if (typeof token !== "string" || !token) {
        reject(new GoogleAuthError("Google sign-in is required."));
      } else {
        resolve(token);
      }
    });
  });
}

export function removeGoogleAuthToken(token) {
  return new Promise((resolve, reject) => {
    const chromeApi = globalThis.chrome;
    if (!chromeApi?.identity || !chromeApi?.runtime) {
      reject(new GoogleAuthError("Google sign-in is only available in Chrome."));
      return;
    }

    chromeApi.identity.removeCachedAuthToken({ token }, () => {
      const error = chromeApi.runtime.lastError;
      if (error) reject(new GoogleAuthError(error.message));
      else resolve();
    });
  });
}

export function clearGoogleAuthTokens() {
  return new Promise((resolve, reject) => {
    const chromeApi = globalThis.chrome;
    if (!chromeApi?.identity || !chromeApi?.runtime) {
      reject(new GoogleAuthError("Google sign-in is only available in Chrome."));
      return;
    }

    chromeApi.identity.clearAllCachedAuthTokens(() => {
      const error = chromeApi.runtime.lastError;
      if (error) reject(new GoogleAuthError(error.message));
      else resolve();
    });
  });
}
