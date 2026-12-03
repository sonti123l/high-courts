import { Hono } from "hono";
import { getCauseListPdfHandler } from "../controllers/cause-list.controller.js";

export const causeListRoutes = new Hono().get("/pdf", getCauseListPdfHandler);
