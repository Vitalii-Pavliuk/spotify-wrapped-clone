import express from "express";
import dbRouter from "./routes/db.js";
import authRouter from "./routes/auth.js";
import cookieParser from "cookie-parser";
import { startHistoryCollector } from "./jobs/historyCollector.js";

const app = express();

app.use(express.json());
app.use(cookieParser());

app.use("/api", dbRouter);

app.use("/api/auth", authRouter);

const PORT = Number(process.env.PORT) || 3000;

app.listen(PORT, "127.0.0.1", (error) => {
  if (error) {
    throw error;
  }

  console.log(`Server running on http://127.0.0.1:${PORT}`);
  startHistoryCollector();
});