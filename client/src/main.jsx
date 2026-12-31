import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Analytics } from "@vercel/analytics/react";
import { App } from "./App.jsx";
import { LanguageProvider } from "./i18n/LanguageProvider.jsx";
import { onSignedOut } from "./lib/api.js";
import { hidePrivate } from "./lib/analytics.js";
import { askUserEarly, setUser } from "./lib/user.js";
import "./index.css";

const queryClient = new QueryClient({
    defaultOptions: {
        queries: {
            staleTime: 30 * 1000,
            networkMode: "always", // without internet show a message instead of waiting forever
            retry: (count, { status }) => count < 2 && (status === 0 || status >= 500)
        },
        mutations: { networkMode: "always" }
    }
});

onSignedOut(() => setUser(queryClient, null));
askUserEarly(queryClient);

createRoot(document.getElementById("root")).render(
    <StrictMode>
        <QueryClientProvider client={queryClient}>
            <LanguageProvider>
                <App />
            </LanguageProvider>
            {import.meta.env.PROD && <Analytics beforeSend={hidePrivate} />}
        </QueryClientProvider>
    </StrictMode>
);
