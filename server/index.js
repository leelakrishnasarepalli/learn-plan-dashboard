import dotenv from "dotenv";
import express from "express";
import { scrapeCourse } from "./services/courseScraper.js";
import { buildPlan } from "./services/planner.js";

dotenv.config();

const app = express();
const port = process.env.PORT || 4000;

app.use(express.json({ limit: "2mb" }));

app.get("/api/health", (_req, res) => {
  res.json({ ok: true });
});

app.post("/api/scrape", async (req, res) => {
  try {
    const { url } = req.body;
    if (!url || !/^https?:\/\//i.test(url)) {
      return res.status(400).json({ error: "Provide a valid learning URL." });
    }

    const course = await scrapeCourse(url);
    res.json({ course });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: error.message || "Unable to scrape course." });
  }
});

app.post("/api/plan", (req, res) => {
  try {
    const plan = buildPlan(req.body);
    res.json({ plan });
  } catch (error) {
    res.status(400).json({ error: error.message || "Unable to build plan." });
  }
});

if (process.env.VERCEL !== "1") {
  app.listen(port, () => {
    console.log(`API listening on http://localhost:${port}`);
  });
}

export default app;
