"use client"

import { useMotionPreference } from "./motion-preferences"
import { cn } from "@/lib/utils"
import { motion,useInView,useMotionValue,useSpring } from "framer-motion"
import { ReactNode, useEffect, useRef } from "react"

const EXPO = [0.16, 1, 0.3, 1] as const

interface AnimatedSectionProps {
  children: ReactNode
  className?: string
  delay?: number
}

// ─── Page-level entrance wrapper ─────────────────────────────────────────────
export function PageTransition({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <motion.div
      data-motion="off"
      initial={{ opacity: 1, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0.65, y: -8 }}
      transition={{ duration: 0.45, ease: EXPO }}
      className={className}
    >
      {children}
    </motion.div>
  )
}

// ─── Scroll-triggered reveal ──────────────────────────────────────────────────
export function ScrollReveal({
  children,
  className = "",
  delay = 0,
  direction = "up",
  amount = 0.15,
  once = true,
}: AnimatedSectionProps & {
  direction?: "up" | "down" | "left" | "right"
  amount?: number
  once?: boolean
}) {
  const ref = useRef<HTMLDivElement>(null)
  const reduced = useMotionPreference()
  const inView = useInView(ref, { once, amount })
  const dirMap = {
    up: { y: 36, x: 0 },
    down: { y: -36, x: 0 },
    left: { x: 44, y: 0 },
    right: { x: -44, y: 0 },
  }
  const hidden = { opacity: 0.65, ...dirMap[direction] }
  return (
    <motion.div
      data-motion="off"
      ref={ref}
      initial={false}
      animate={inView && !reduced ? { opacity: [hidden.opacity, 1], x: [hidden.x, 0], y: [hidden.y, 0] } : { opacity: 1, x: 0, y: 0 }}
      transition={{ duration: 0.58, delay, ease: EXPO }}
      className={className}
    >
      {children}
    </motion.div>
  )
}

// ─── Staggered children container (scroll-triggered) ─────────────────────────
export function StaggerReveal({
  children,
  className = "",
  stagger = 0.1,
  delay = 0,
  amount = 0.1,
  once = true,
  stack = false,
}: {
  children: ReactNode
  className?: string
  stagger?: number
  delay?: number
  amount?: number
  once?: boolean
  stack?: boolean
}) {
  const ref = useRef<HTMLDivElement>(null)
  const reduced = useMotionPreference()
  const inView = useInView(ref, { once, amount })
  return (
    <motion.div
      data-motion="off"
      ref={ref}
      initial={false}
      animate={inView || reduced ? "visible" : undefined}
      variants={{
        hidden: { opacity: 0 },
        visible: { opacity: 1, transition: { staggerChildren: stagger, delayChildren: delay } },
      }}
      className={cn(stack && "perspective-[1000px] [transform-style:preserve-3d]", className)}
    >
      {children}
    </motion.div>
  )
}

export function StaggerRevealItem({
  children,
  className = "",
  index = 0,
  stack = false,
}: {
  children: ReactNode
  className?: string
  index?: number
  stack?: boolean
}) {
  if (stack) {
    return (
      <motion.div
      data-motion="off"
        variants={{
          hidden: {
            opacity: 0.65,
            y: 32 + index * 12,
            scale: 0.94,
            rotateX: 12,
          },
          visible: {
            opacity: 1,
            y: 0,
            scale: 1,
            rotateX: 0,
            transition: { duration: 0.58, ease: EXPO },
          },
        }}
        style={{ transformStyle: "preserve-3d", backfaceVisibility: "hidden" }}
        className={className}
      >
        {children}
      </motion.div>
    )
  }
  return (
    <motion.div
      data-motion="off"
      variants={{
        hidden: { opacity: 0.65, y: 28 },
        visible: { opacity: 1, y: 0, transition: { duration: 0.55, ease: EXPO } },
      }}
      className={className}
    >
      {children}
    </motion.div>
  )
}

// ─── Hover card (lift + sea-blue glow) ───────────────────────────────────────
export function HoverCard({ children, className = "", wineGlow = false }: { children: ReactNode; className?: string; wineGlow?: boolean }) {
  const shadow = wineGlow
    ? "0 20px 40px -12px rgba(114,47,55,0.25)"
    : "0 20px 40px -12px rgba(0,105,148,0.22)"
  return (
    <motion.div
      data-motion="off"
      whileHover={{ y: -6, boxShadow: shadow }}
      whileTap={{ scale: 0.98 }}
      transition={{ duration: 0.22, ease: EXPO }}
      className={className}
    >
      {children}
    </motion.div>
  )
}

// ─── Hover button (scale + glow) ─────────────────────────────────────────────
export function HoverButton({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <motion.div
      data-motion="off"
      whileHover={{ scale: 1.04 }}
      whileTap={{ scale: 0.96 }}
      transition={{ duration: 0.18, ease: EXPO }}
      className={className}
    >
      {children}
    </motion.div>
  )
}

// ─── Animated number count-up ─────────────────────────────────────────────────
export function CountUp({ value, suffix = "", className = "" }: { value: number; suffix?: string; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null)
  const reduced = useMotionPreference()
  const inView = useInView(ref, { once: true, amount: 0.5 })
  const motionVal = useMotionValue(0)
  const smoothVal = useSpring(motionVal, { stiffness: 80, damping: 20 })

  useEffect(() => {
    if (reduced) smoothVal.jump(value)
    else if (inView) motionVal.set(value)
  }, [inView, value, motionVal, reduced, smoothVal])

  useEffect(() => {
    return smoothVal.on("change", (v) => {
      if (ref.current) ref.current.textContent = Math.round(v).toLocaleString() + suffix
    })
  }, [smoothVal, suffix])

  return <span ref={ref} className={className}>{value.toLocaleString()}{suffix}</span>
}

// ─── Floating decorative orb ──────────────────────────────────────────────────
export function FloatingOrb({
  color = "sea",
  size = 400,
  top,
  left,
  right,
  bottom,
  opacity = 0.12,
}: {
  color?: "sea" | "wine" | "grey"
  size?: number
  top?: string | number
  left?: string | number
  right?: string | number
  bottom?: string | number
  opacity?: number
}) {
  const reduced = useMotionPreference()
  const colorMap = {
    sea: "rgba(0,105,148,1)",
    wine: "rgba(114,47,55,1)",
    grey: "rgba(107,114,128,1)",
  }
  return (
    <motion.div
      data-motion="off"
      animate={reduced ? undefined : { y: [0, -18, 0], scale: [1, 1.04, 1] }}
      transition={{ duration: 7, repeat: Infinity, ease: "easeInOut" }}
      style={{
        position: "absolute",
        width: size,
        height: size,
        borderRadius: "50%",
        background: colorMap[color],
        filter: `blur(${size * 0.35}px)`,
        opacity,
        top,
        left,
        right,
        bottom,
        pointerEvents: "none",
        zIndex: 0,
      }}
    />
  )
}

// ─── Legacy helpers (kept for backwards compat) ───────────────────────────────
export function AnimatedSection({ children, className = "", delay = 0 }: AnimatedSectionProps) {
  return (
    <motion.div
      data-motion="off"
      initial={{ opacity: 1, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay, ease: EXPO }}
      className={className}
    >
      {children}
    </motion.div>
  )
}

export function AnimatedCard({ children, className = "", delay = 0 }: AnimatedSectionProps) {
  return (
    <motion.div
      data-motion="off"
      initial={{ opacity: 1, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.5, delay, ease: EXPO }}
      whileHover={{ y: -4, transition: { duration: 0.2 } }}
      className={className}
    >
      {children}
    </motion.div>
  )
}

export function AnimatedText({ children, className = "", delay = 0 }: AnimatedSectionProps) {
  return (
    <motion.span
      initial={{ opacity: 1, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay, ease: EXPO }}
      className={className}
    >
      {children}
    </motion.span>
  )
}

export function StaggerContainer({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <motion.div
      data-motion="off"
      initial={false}
      animate="visible"
      variants={{
        hidden: { opacity: 0 },
        visible: { opacity: 1, transition: { staggerChildren: 0.1 } },
      }}
      className={className}
    >
      {children}
    </motion.div>
  )
}

export function StaggerItem({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <motion.div
      data-motion="off"
      variants={{
        hidden: { opacity: 0.65, y: 20 },
        visible: { opacity: 1, y: 0, transition: { duration: 0.5, ease: EXPO } },
      }}
      className={className}
    >
      {children}
    </motion.div>
  )
}

export function FadeIn({ children, className = "", delay = 0, direction = "up" }: AnimatedSectionProps & { direction?: "up" | "down" | "left" | "right" }) {
  const directionMap = { up: { y: 20, x: 0 }, down: { y: -20, x: 0 }, left: { x: 20, y: 0 }, right: { x: -20, y: 0 } }
  return (
    <motion.div
      data-motion="off"
      initial={{ opacity: 1, ...directionMap[direction] }}
      animate={{ opacity: 1, x: 0, y: 0 }}
      transition={{ duration: 0.5, delay, ease: EXPO }}
      className={className}
    >
      {children}
    </motion.div>
  )
}

export function ScaleIn({ children, className = "", delay = 0 }: AnimatedSectionProps) {
  return (
    <motion.div
      data-motion="off"
      initial={{ opacity: 1, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.5, delay, ease: EXPO }}
      className={className}
    >
      {children}
    </motion.div>
  )
}

export function HoverScale({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <motion.div
      data-motion="off"
      whileHover={{ scale: 1.02 }}
      whileTap={{ scale: 0.98 }}
      transition={{ duration: 0.2 }}
      className={className}
    >
      {children}
    </motion.div>
  )
}
