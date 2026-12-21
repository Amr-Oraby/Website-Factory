"use client";

import { useRef } from "react";
import { Input } from "@/components/ui/input";

interface OtpInputProps {
  value: string;
  onChange: (value: string) => void;
  length?: number;
  disabled?: boolean;
  label?: string;
  digitAriaLabel?: (index: number) => string;
}

export function OtpInput({
  value,
  onChange,
  length = 4,
  disabled,
  label = "Verification code",
  digitAriaLabel = (index) => `Digit ${index}`,
}: OtpInputProps) {
  const inputsRef = useRef<Array<HTMLInputElement | null>>([]);

  const digits = Array.from({ length }, (_, i) => value[i] ?? "");

  const focusInput = (index: number) => {
    const clamped = Math.max(0, Math.min(length - 1, index));
    inputsRef.current[clamped]?.focus();
  };

  const setDigit = (index: number, digit: string) => {
    const next = [...digits];
    next[index] = digit;
    onChange(next.join(""));
  };

  const handleChange = (index: number, raw: string) => {
    const cleaned = raw.replace(/\D/g, "");
    if (!cleaned) {
      setDigit(index, "");
      return;
    }
    if (cleaned.length > 1) {
      const next = [...digits];
      cleaned
        .slice(0, length - index)
        .split("")
        .forEach((digit, offset) => {
          next[index + offset] = digit;
        });
      onChange(next.join(""));
      focusInput(index + cleaned.length);
      return;
    }
    setDigit(index, cleaned);
    focusInput(index + 1);
  };

  const handlePaste = (index: number, event: React.ClipboardEvent) => {
    event.preventDefault();
    const cleaned = event.clipboardData.getData("text").replace(/\D/g, "");
    if (!cleaned) return;
    const next = [...digits];
    cleaned
      .slice(0, length - index)
      .split("")
      .forEach((digit, offset) => {
        next[index + offset] = digit;
      });
    onChange(next.join(""));
    focusInput(index + cleaned.length);
  };

  const handleKeyDown = (index: number, event: React.KeyboardEvent) => {
    if (event.key === "Backspace" && !digits[index]) {
      focusInput(index - 1);
    } else if (event.key === "ArrowLeft") {
      focusInput(index - 1);
    } else if (event.key === "ArrowRight") {
      focusInput(index + 1);
    }
  };

  return (
    <div
      dir="ltr"
      className="flex items-center justify-center gap-2"
      role="group"
      aria-label={label}
    >
      {digits.map((digit, index) => (
        <Input
          key={index}
          ref={(el) => {
            inputsRef.current[index] = el;
          }}
          type="text"
          inputMode="numeric"
          autoComplete={index === 0 ? "one-time-code" : "off"}
          aria-label={digitAriaLabel(index + 1)}
          className="w-12 shrink-0 px-0 text-center text-base tabular-nums sm:w-14"
          value={digit}
          disabled={disabled}
          onChange={(event) => handleChange(index, event.target.value)}
          onPaste={(event) => handlePaste(index, event)}
          onKeyDown={(event) => handleKeyDown(index, event)}
          onFocus={(event) => event.target.select()}
        />
      ))}
    </div>
  );
}
