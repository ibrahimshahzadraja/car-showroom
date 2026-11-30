require("dotenv").config();
const express = require("express");
const cors = require("cors");
const path = require("path");
const app = express();
app.use(cors());
app.use(express.json({ limit: "2mb" }));
app.use(express.static(path.join(__dirname, "..", "frontend", "dist")));

// Feature route modules: each file owns a related group of endpoints.
const routeModules = [
    "auth",
    "dashboard",
    "metadata",
    "vehicles",
    "customers",
    "sales",
    "inventory",
    "workshop",
    "finance",
    "admin",
    "database",
    "reports",
    "transactions",
];
for (const name of routeModules) {
    const router = require(`./src/routes/${name}`);
    app.use(router);
}

// Frontend SPA fallback (kept as in the original project).
app.get("*", (req, res) => res.sendFile(path.join(__dirname, "..", "frontend", "dist", "index.html")));
const port = Number(process.env.PORT || 3000);
app.listen(port, () => console.log(`Smart Showroom API listening at http://localhost:${port}`));
