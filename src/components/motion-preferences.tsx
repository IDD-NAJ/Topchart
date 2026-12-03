"use client";

import { MotionConfig, useReducedMotion } from "framer-motion";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

const MotionPreference = createContext(false);

export function useMotionPreference() {
  const reducedBySystem = useReducedMotion();
  const reducedByAccount = useContext(MotionPreference);
  return Boolean(reducedBySystem || reducedByAccount);
}

export function MotionPreferences({ children }: { children: ReactNode }) {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const root = document.documentElement;
    const update = () => setReduced(root.dataset.reduceMotion === "true");
    update();
    const observer = new MutationObserver(update);
    observer.observe(root, { attributes: true, attributeFilter: ["data-reduce-motion"] });
    return () => observer.disconnect();
  }, []);
  return <MotionPreference.Provider value={reduced}><MotionConfig reducedMotion={reduced ? "always" : "user"} transition={reduced ? { duration: 0 } : undefined}>{children}</MotionConfig></MotionPreference.Provider>;
}
