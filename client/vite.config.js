import process from "node:process";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// The browser sees one address, so the sign-in cookies work without extra setup
const api = { "/api": process.env.API_URL || "http://localhost:8000" };

export default defineConfig({
    plugins: [react(), tailwindcss()],
    // The libraries change rarely, so after an update of the app the browser still has them
    build: { rolldownOptions: { output: { codeSplitting: { groups: [{ name: "libraries", test: /node_modules[\\/](react|react-dom|react-router|scheduler|@tanstack)[\\/]/ }] } } } },
    server: { proxy: api },
    preview: { proxy: api }
});
