import React from "react";
import { motion } from "framer-motion";

export const Card: React.FC<{ onClick?: () => void; disabled?: boolean; children: React.ReactNode }>
  = ({ children, onClick, disabled }) => (
    <motion.button
      whileHover={!disabled ? { scale: 1.02 } : undefined}
      whileTap={!disabled ? { scale: 0.98 } : undefined}
      onClick={onClick}
      disabled={disabled}
      className="w-full rounded-2xl shadow p-6 md:p-8 text-center border hover:shadow-lg transition disabled:opacity-50 disabled:cursor-not-allowed bg-white"
    >
      <div className="text-2xl md:text-3xl font-semibold select-none">{children}</div>
    </motion.button>
  );

export const Pill: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <span className="px-3 py-1 rounded-full bg-gray-100 border text-sm">{children}</span>
);

export const ProgressBar: React.FC<{ value: number }> = ({ value }) => (
  <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
    <motion.div
      className="h-full bg-gray-900"
      initial={{ width: 0 }}
      animate={{ width: `${Math.min(100, Math.max(0, value))}%` }}
      transition={{ type: "spring", stiffness: 120, damping: 20 }}
    />
  </div>
);
