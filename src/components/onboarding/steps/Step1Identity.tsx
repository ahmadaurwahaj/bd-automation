"use client";

import { useEffect, useRef, useState } from "react";
import { Eye, EyeOff, MapPin } from "lucide-react";
import { StepProps } from "../types";

const CITIES = [
  "New York, NY, USA", "Los Angeles, CA, USA", "San Francisco, CA, USA", "Seattle, WA, USA",
  "Chicago, IL, USA", "Austin, TX, USA", "Boston, MA, USA", "Denver, CO, USA",
  "Atlanta, GA, USA", "Miami, FL, USA", "Dallas, TX, USA", "Portland, OR, USA",
  "London, UK", "Manchester, UK", "Edinburgh, UK", "Dublin, Ireland",
  "Berlin, Germany", "Munich, Germany", "Hamburg, Germany", "Frankfurt, Germany",
  "Paris, France", "Lyon, France", "Marseille, France",
  "Amsterdam, Netherlands", "Rotterdam, Netherlands",
  "Zurich, Switzerland", "Geneva, Switzerland", "Basel, Switzerland",
  "Madrid, Spain", "Barcelona, Spain",
  "Stockholm, Sweden", "Gothenburg, Sweden",
  "Copenhagen, Denmark", "Oslo, Norway", "Helsinki, Finland",
  "Toronto, Canada", "Vancouver, Canada", "Montreal, Canada", "Calgary, Canada",
  "Sydney, Australia", "Melbourne, Australia", "Brisbane, Australia",
  "Tokyo, Japan", "Osaka, Japan", "Singapore", "Seoul, South Korea",
  "Bangalore, India", "Mumbai, India", "Delhi, India", "Hyderabad, India",
  "São Paulo, Brazil", "Buenos Aires, Argentina", "Mexico City, Mexico",
  "Dubai, UAE", "Tel Aviv, Israel", "Cape Town, South Africa",
  "Remote", "Fully Remote",
];

export function Step1Identity({ data, update, onNext, onBack }: StepProps) {
  const nameRef = useRef<HTMLInputElement>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [locationQuery, setLocationQuery] = useState(data.location);
  const [showDropdown, setShowDropdown] = useState(false);

  useEffect(() => { nameRef.current?.focus(); }, []);

  const filtered = locationQuery.length >= 1
    ? CITIES.filter(c => c.toLowerCase().includes(locationQuery.toLowerCase())).slice(0, 6)
    : [];

  function selectCity(city: string) {
    setLocationQuery(city);
    update({ location: city });
    setShowDropdown(false);
  }

  function handleLocationChange(val: string) {
    setLocationQuery(val);
    update({ location: val });
    setShowDropdown(true);
  }

  function validate() {
    if (!data.fullName.trim()) return "Name is required";
    if (!data.email.trim()) return "Email is required";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)) return "Enter a valid email address";
    if (data.password.length < 8) return "Password must be at least 8 characters";
    return "";
  }

  function handleNext() {
    const err = validate();
    if (err) { setError(err); return; }
    setError("");
    onNext();
  }

  const inputClass = "w-full border-2 px-3 py-2.5 text-sm outline-none font-mono transition-colors";
  const inputStyle = { background: "var(--surface)", borderColor: "var(--border)", color: "var(--fg)" };
  const focusIn = (e: React.FocusEvent<HTMLInputElement>) => (e.target.style.borderColor = "var(--accent)");
  const focusOut = (e: React.FocusEvent<HTMLInputElement>) => (e.target.style.borderColor = "var(--border)");

  return (
    <div className="max-w-md w-full mx-auto">
      <div className="mb-8 pb-6 border-b-2" style={{ borderColor: "var(--border)" }}>
        <p className="text-xs font-mono uppercase tracking-widest mb-1" style={{ color: "var(--muted)" }}>
          Step 1 of 8
        </p>
        <h2 className="text-3xl font-semibold tracking-tight">Tell us about yourself</h2>
      </div>

      <div className="space-y-5">
        <div>
          <label className="block text-xs font-mono uppercase tracking-wider mb-2" style={{ color: "var(--muted)" }}>
            Full name
          </label>
          <input
            ref={nameRef}
            className={inputClass}
            style={inputStyle}
            value={data.fullName}
            onChange={(e) => update({ fullName: e.target.value })}
            onFocus={focusIn}
            onBlur={focusOut}
            onKeyDown={(e) => e.key === "Enter" && handleNext()}
            placeholder="Jane Smith"
          />
        </div>

        <div>
          <label className="block text-xs font-mono uppercase tracking-wider mb-2" style={{ color: "var(--muted)" }}>
            Email
          </label>
          <input
            type="email"
            className={inputClass}
            style={inputStyle}
            value={data.email}
            onChange={(e) => update({ email: e.target.value })}
            onFocus={focusIn}
            onBlur={focusOut}
            onKeyDown={(e) => e.key === "Enter" && handleNext()}
            placeholder="jane@example.com"
          />
        </div>

        {/* Location combobox */}
        <div className="relative">
          <label className="block text-xs font-mono uppercase tracking-wider mb-2" style={{ color: "var(--muted)" }}>
            Location <span className="normal-case tracking-normal font-sans" style={{ color: "var(--muted)" }}>(optional)</span>
          </label>
          <div className="relative">
            <MapPin size={14} className="absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" style={{ color: "var(--muted)" }} />
            <input
              className={inputClass + " pl-8"}
              style={inputStyle}
              value={locationQuery}
              onChange={(e) => handleLocationChange(e.target.value)}
              onFocus={(e) => { focusIn(e); setShowDropdown(true); }}
              onBlur={(e) => { focusOut(e); setTimeout(() => setShowDropdown(false), 150); }}
              placeholder="City, Country or Remote"
            />
          </div>
          {showDropdown && filtered.length > 0 && (
            <div
              className="absolute z-10 w-full border-2 border-t-0 overflow-hidden"
              style={{ background: "var(--surface)", borderColor: "var(--accent)" }}
            >
              {filtered.map((city) => (
                <button
                  key={city}
                  type="button"
                  className="w-full text-left px-3 py-2 text-sm font-mono transition-colors"
                  style={{ color: "var(--fg)" }}
                  onMouseDown={() => selectCity(city)}
                  onMouseEnter={(e) => (e.currentTarget.style.background = "var(--surface-2)")}
                  onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
                >
                  {city}
                </button>
              ))}
            </div>
          )}
        </div>

        <div>
          <label className="block text-xs font-mono uppercase tracking-wider mb-2" style={{ color: "var(--muted)" }}>
            Password
          </label>
          <div className="relative">
            <input
              type={showPassword ? "text" : "password"}
              className={inputClass + " pr-10"}
              style={inputStyle}
              value={data.password}
              onChange={(e) => update({ password: e.target.value })}
              onFocus={focusIn}
              onBlur={focusOut}
              onKeyDown={(e) => e.key === "Enter" && handleNext()}
              placeholder="Min. 8 characters"
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              className="absolute right-3 top-1/2 -translate-y-1/2"
              style={{ color: "var(--muted)" }}
            >
              {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
        </div>

        {error && (
          <p className="text-xs font-mono border-l-2 pl-3 py-1" style={{ color: "var(--negative)", borderColor: "var(--negative)", background: "var(--negative-bg)" }}>
            {error}
          </p>
        )}
      </div>

      <div className="flex gap-3 mt-8">
        <button
          onClick={onBack}
          className="px-5 py-2.5 text-sm font-mono border-2 transition-colors"
          style={{ borderColor: "var(--border)", color: "var(--fg)", background: "transparent" }}
          onMouseEnter={(e) => (e.currentTarget.style.background = "var(--surface-2)")}
          onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
        >
          ← Back
        </button>
        <button
          onClick={handleNext}
          className="flex-1 py-2.5 text-sm font-semibold tracking-wide transition-colors"
          style={{ background: "var(--accent)", color: "var(--accent-fg)" }}
          onMouseEnter={(e) => (e.currentTarget.style.background = "var(--accent-hover)")}
          onMouseLeave={(e) => (e.currentTarget.style.background = "var(--accent)")}
        >
          Continue →
        </button>
      </div>
    </div>
  );
}
