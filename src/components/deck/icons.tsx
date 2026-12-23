import {
  Award, BarChart3, Battery, BookOpen, Brain, Briefcase, Building2, Calendar, Camera, CheckCircle2, Clock,
  Cloud, Code2, Coins, Compass, Cpu, Database, DollarSign, Flag, Flame, Gift, Globe, GraduationCap, Handshake,
  Heart, Home, Key, Layers, Leaf, Lightbulb, Link2, Lock, Mail, MapPin, Megaphone, MessageCircle, Microscope, Music,
  Palette, Phone, PieChart, Plane, Puzzle, Rocket, Scale, Search, Settings, Shield, ShoppingCart, Smartphone, Sparkles,
  Star, Stethoscope, Sun, Target, ThumbsUp, TrendingUp, Trophy, Truck, Users, Utensils, Wrench, Zap,
  type LucideIcon,
} from "lucide-react";

/** Keep in sync with ICON_NAMES in lib/deck/iconNames.ts, which the AI prompt uses. */
export const ICONS: Record<string, LucideIcon> = {
  award: Award, "bar-chart": BarChart3, battery: Battery, "book-open": BookOpen, brain: Brain, briefcase: Briefcase,
  building: Building2, calendar: Calendar, camera: Camera, check: CheckCircle2, clock: Clock, cloud: Cloud, code: Code2,
  coins: Coins, compass: Compass, cpu: Cpu, database: Database, dollar: DollarSign, flag: Flag, flame: Flame, gift: Gift,
  globe: Globe, graduation: GraduationCap, handshake: Handshake, heart: Heart, home: Home, key: Key, layers: Layers,
  leaf: Leaf, lightbulb: Lightbulb, link: Link2, lock: Lock, mail: Mail, "map-pin": MapPin, megaphone: Megaphone,
  message: MessageCircle, microscope: Microscope, music: Music, palette: Palette, phone: Phone, "pie-chart": PieChart,
  plane: Plane, puzzle: Puzzle, rocket: Rocket, scale: Scale, search: Search, settings: Settings, shield: Shield,
  cart: ShoppingCart, smartphone: Smartphone, sparkles: Sparkles, star: Star, stethoscope: Stethoscope, sun: Sun,
  target: Target, "thumbs-up": ThumbsUp, "trending-up": TrendingUp, trophy: Trophy, truck: Truck, users: Users,
  utensils: Utensils, wrench: Wrench, zap: Zap,
};
