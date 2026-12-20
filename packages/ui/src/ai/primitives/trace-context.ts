"use client";

import { createContext } from "react";

// Inside a trace the parent owns disclosure, motion and live announcements.
export const TraceDetail = createContext(false);
// Retained details can keep local fields, never a detached interactive surface.
export const TraceVisible = createContext(true);
