"use client";

import { useState, useRef, useEffect } from "react";
import { ChevronDown, Check } from "lucide-react";

interface Option {
  value: string | number;
  label: string;
}

interface CustomDropdownProps {
  options: Option[];
  value: string | number;
  onChange: (value: any) => void;
  label?: string;
  width?: string | number;
  placeholder?: string;
  variant?: "ghost" | "surface";
}

export function CustomDropdown({
  options,
  value,
  onChange,
  label,
  width = "auto",
  placeholder = "Select...",
  variant = "surface",
}: CustomDropdownProps) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const selectedOption = options.find((o) => o.value === value);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const triggerStyles: React.CSSProperties = {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    padding: variant === "ghost" ? "4px 8px" : "8px 12px",
    borderRadius: 8,
    fontSize: 13,
    fontWeight: 500,
    cursor: "pointer",
    background: variant === "surface" ? "var(--bg-2)" : "transparent",
    border: variant === "surface" ? "1px solid var(--border)" : "none",
    color: "var(--fg)",
    width: width,
    transition: "all 0.15s ease",
    userSelect: "none",
  };

  const menuStyles: React.CSSProperties = {
    position: "absolute",
    top: "calc(100% + 4px)",
    right: 0,
    zIndex: 100,
    minWidth: 160,
    background: "var(--surface)",
    border: "1px solid var(--border)",
    borderRadius: 10,
    boxShadow: "var(--shadow)",
    padding: 6,
    display: isOpen ? "flex" : "none",
    flexDirection: "column",
    gap: 2,
  };

  return (
    <div ref={containerRef} style={{ position: "relative", width: width }}>
      {label && (
        <label style={{ display: "block", fontSize: 11, fontWeight: 600, color: "var(--muted)", textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 6 }}>
          {label}
        </label>
      )}
      <div
        onClick={() => setIsOpen(!isOpen)}
        style={triggerStyles}
        onMouseEnter={(e) => {
          if (variant === "surface") e.currentTarget.style.borderColor = "var(--accent)";
          else e.currentTarget.style.background = "var(--surface-2)";
        }}
        onMouseLeave={(e) => {
          if (variant === "surface") e.currentTarget.style.borderColor = "var(--border)";
          else e.currentTarget.style.background = "transparent";
        }}
      >
        <span style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
          {selectedOption ? selectedOption.label : placeholder}
        </span>
        <ChevronDown size={14} style={{ flexShrink: 0, opacity: 0.5, transform: isOpen ? "rotate(180deg)" : "none", transition: "transform 0.2s" }} />
      </div>

      <div style={menuStyles}>
        {options.map((option) => (
          <div
            key={option.value}
            onClick={() => {
              onChange(option.value);
              setIsOpen(false);
            }}
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              padding: "8px 10px",
              borderRadius: 6,
              fontSize: 13,
              cursor: "pointer",
              background: value === option.value ? "var(--surface-2)" : "transparent",
              color: value === option.value ? "var(--accent)" : "var(--fg)",
              fontWeight: value === option.value ? 600 : 400,
              transition: "all 0.1s ease",
            }}
            onMouseEnter={(e) => {
              if (value !== option.value) e.currentTarget.style.background = "var(--bg-2)";
            }}
            onMouseLeave={(e) => {
              if (value !== option.value) e.currentTarget.style.background = "transparent";
            }}
          >
            {option.label}
            {value === option.value && <Check size={14} />}
          </div>
        ))}
      </div>
    </div>
  );
}
