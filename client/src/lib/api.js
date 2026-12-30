const BASE = import.meta.env?.VITE_API_URL ?? "/api/v1";

export class RequestError extends Error {
    constructor(status, message) {
        super(message);
        this.status = status; // 0 means the server could not be reached
    }
}

const send = async (path, { method = "GET", body, headers, signal } = {}) => {
    const isForm = body instanceof FormData;
    let response;

    try {
        response = await fetch(BASE + path, {
            method,
            credentials: "include",
            signal,
            headers: { ...(body && !isForm && { "Content-Type": "application/json" }), ...headers },
            body: isForm ? body : body && JSON.stringify(body)
        });
    } catch (error) {
        if (signal?.aborted) throw error;
        throw new RequestError(0, "No connection");
    }

    // A proxy in front of the server can answer with a web page
    const answer = await response.json().catch(() => ({}));

    if (!response.ok) throw new RequestError(response.status, answer.message);

    return answer.data;
};

let signedOut = () => {};
export const onSignedOut = (callback) => { signedOut = callback; };

// Requests that expire together share one renewal, because a refresh token works only once
let renewal;
const renewSignIn = () => renewal ??= send("/auth/refresh-token", { method: "POST" })
    .catch(() => {})
    .finally(() => { renewal = undefined; });

export const request = async (path, options) => {
    try {
        return await send(path, options);
    } catch (error) {
        if (error.status !== 401 || path === "/auth/login") throw error;
    }

    await renewSignIn();

    // Repeated even if the renewal failed, because another tab may have renewed it
    try {
        return await send(path, options);
    } catch (error) {
        if (error.status === 401) signedOut();
        throw error;
    }
};
