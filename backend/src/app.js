import express from "express";
import bodyParser from "body-parser";
import { applySecurity } from "./middlewares/security.js";
import nameRoutes from "./routes/nameRoutes.js";

const app = express();

// Core middleware
app.use(bodyParser.json());
applySecurity(app);

// Health
app.get("/", (_req, res) => {
  res.send("✅ Backend is running!");
});

// API
app.use("/api", nameRoutes);

// Generic JSON error guard (won't interfere with your controllers)
app.use((err, _req, res, _next) => {
  console.error("Unhandled error:", err);
  res.status(500).json({ success: false, error: "Internal server error." });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`✅ Backend running at: http://localhost:${PORT}`);
});
