import process from "node:process";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// The browser sees one address, so the sign-in cookies work without extra setup
const api = { "/api": process.env.API_URL || "http://localhost:8000" };

export default defineConfig({
    plugins: [react(), tailwindcss()],
    server: { proxy: api },
    preview: { proxy: api }
});
