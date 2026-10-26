"use client";
import { CALM_TRANSITION } from "@/lib/motion";

import { Sun, Moon } from "@/components/icons";
import { motion } from "framer-motion";
import { useTheme } from "@/components/theme-provider";
import { Button } from "@/components/ui/button";

export function ThemeToggle({ className }: { className?: string }) {
  const { theme, toggle } = useTheme();
  const isDark = theme === "dark";

  return (
    <Button
      size="icon"
      variant="ghost"
      onClick={toggle}
      aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
      title={isDark ? "Light mode" : "Dark mode"}
      className={className}
    >
      <motion.span
        key={theme}
        initial={{ rotate: -90, opacity: 0, scale: 0.985 }}
        animate={{ rotate: 0, opacity: 1, scale: 1 }}
        transition={{ ...CALM_TRANSITION }}
        className="flex"
      >
        {isDark ? <Moon /> : <Sun />}
      </motion.span>
    </Button>
  );
}
