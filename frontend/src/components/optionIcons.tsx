import {
  Activity, ArrowDown, BatteryFull, BatteryLow, BatteryMedium, Ban, Bandage, Brain, Calendar, CalendarDays, CalendarRange, Check, Circle, CircleDot, Cloud, Droplet,
  Droplets, Ellipsis, Flame, Footprints, Frown, Gauge, Hand, Heart, HeartPulse, MessageCircleWarning, Minus, Rotate3d,
  ScanLine, Snowflake, Sun, Thermometer, TrendingUp, User, UserRound, Users, Waves, Wind, X, Zap, Mic, HelpCircle,
  type LucideIcon,
} from "lucide-react";

const MAP: Record<string, LucideIcon> = {
  "battery-full": BatteryFull, "battery-low": BatteryLow, "battery-medium": BatteryMedium, activity: Activity, "arrow-down": ArrowDown, ban: Ban, bandage: Bandage, brain: Brain, calendar: Calendar,
  "calendar-days": CalendarDays, "calendar-range": CalendarRange, check: Check, circle: Circle, "circle-dot": CircleDot,
  cloud: Cloud, droplet: Droplet, droplets: Droplets, ellipsis: Ellipsis, flame: Flame, footprints: Footprints, frown: Frown,
  gauge: Gauge, hand: Hand, heart: Heart, "heart-pulse": HeartPulse, "message-circle-warning": MessageCircleWarning,
  minus: Minus, "rotate-3d": Rotate3d, "scan-line": ScanLine, snowflake: Snowflake, sun: Sun, thermometer: Thermometer,
  "trending-up": TrendingUp, user: User, "user-round": UserRound, users: Users, waves: Waves, wind: Wind, x: X, zap: Zap, mic: Mic,
};

/** Resolve a lucide icon by the kebab-case name the API sends; unknown names get a neutral icon. */
export function OptionIcon({ name, size = 40, strokeWidth = 1.5 }: { name?: string | null; size?: number; strokeWidth?: number }) {
  const Icon = (name && MAP[name]) || HelpCircle;
  return <Icon size={size} strokeWidth={strokeWidth} aria-hidden />;
}
