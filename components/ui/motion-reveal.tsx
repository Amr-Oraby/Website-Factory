"use client";

import type { ReactNode } from "react";
import { m } from "framer-motion";
import {
  SCROLL_REVEAL_VIEWPORT,
  scrollRevealContainer,
  scrollRevealItem,
} from "@/lib/motion";

interface MotionRevealProps {
  children: ReactNode;
  className?: string;
}

export function MotionRevealContainer({
  children,
  className,
}: MotionRevealProps) {
  return (
    <m.div
      initial="hidden"
      whileInView="visible"
      viewport={SCROLL_REVEAL_VIEWPORT}
      variants={scrollRevealContainer}
      className={className}
    >
      {children}
    </m.div>
  );
}

export function MotionRevealItem({ children, className }: MotionRevealProps) {
  return (
    <m.div variants={scrollRevealItem} className={className}>
      {children}
    </m.div>
  );
}
