import React from 'react';
import { View, StyleProp, ViewStyle } from 'react-native';
import type { LucideIcon } from 'lucide-react-native';
import {
  ArrowLeft,
  ArrowRight,
  Ban,
  BarChart3,
  Bell,
  BookOpen,
  Briefcase,
  Building2,
  Calendar,
  CalendarCheck,
  CardSim,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Contact,
  Eye,
  EyeOff,
  Handshake,
  HelpCircle,
  Home,
  LayoutGrid,
  Lock,
  LogOut,
  Mail,
  MapPin,
  MessageCircle,
  MessageSquare,
  MoreHorizontal,
  MoreVertical,
  Package,
  Pencil,
  Phone,
  PhoneCall,
  PhoneIncoming,
  PhoneLog,
  PhoneMissed,
  PhoneOff,
  PhoneOutgoing,
  Plus,
  RefreshCw,
  Search,
  Settings,
  Share2,
  Shield,
  Signal,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
  Trash2,
  User,
  UserCheck,
  UserPlus,
  Users,
  Voicemail,
  X,
} from 'lucide-react-native';

export type IconName =
  | 'home'
  | 'building'
  | 'properties'
  | 'organizations'
  | 'users'
  | 'user'
  | 'user-plus'
  | 'leads'
  | 'calendar'
  | 'visits'
  | 'clock'
  | 'follow-ups'
  | 'more'
  | 'grid'
  | 'deals'
  | 'briefcase'
  | 'contacts'
  | 'reports'
  | 'analytics'
  | 'chart'
  | 'team'
  | 'bell'
  | 'notifications'
  | 'settings'
  | 'chevron-right'
  | 'chevron-left'
  | 'arrow-left'
  | 'arrow-right'
  | 'chevron-down'
  | 'guide'
  | 'help'
  | 'how-to-use'
  | 'plus'
  | 'check'
  | 'sparkle'
  | 'pin'
  | 'location'
  | 'phone'
  | 'phone-call'
  | 'phone-incoming'
  | 'phone-outgoing'
  | 'phone-missed'
  | 'phone-off'
  | 'phone-log'
  | 'sim'
  | 'smartphone'
  | 'signal'
  | 'voicemail'
  | 'ban'
  | 'shield'
  | 'roles'
  | 'security'
  | 'box'
  | 'items'
  | 'search'
  | 'filter'
  | 'sliders'
  | 'eye'
  | 'eye-off'
  | 'edit'
  | 'pencil'
  | 'trash'
  | 'delete'
  | 'x'
  | 'close'
  | 'mail'
  | 'email'
  | 'chat'
  | 'message'
  | 'whatsapp'
  | 'share'
  | 'dots-vertical'
  | 'more-vertical'
  | 'lock'
  | 'logout'
  | 'refresh';

const ICON_MAP: Record<string, LucideIcon> = {
  home: Home,
  properties: Building2,
  building: Building2,
  organizations: Building2,
  leads: UserCheck,
  users: Users,
  team: Users,
  user: User,
  'user-plus': UserPlus,
  contacts: Contact,
  visits: CalendarCheck,
  calendar: Calendar,
  'follow-ups': Clock,
  clock: Clock,
  more: MoreHorizontal,
  grid: LayoutGrid,
  deals: Handshake,
  briefcase: Briefcase,
  reports: BarChart3,
  analytics: BarChart3,
  chart: BarChart3,
  bell: Bell,
  notifications: Bell,
  settings: Settings,
  'chevron-left': ChevronLeft,
  'arrow-left': ArrowLeft,
  'arrow-right': ArrowRight,
  'chevron-right': ChevronRight,
  'chevron-down': ChevronDown,
  guide: BookOpen,
  'how-to-use': BookOpen,
  help: HelpCircle,
  plus: Plus,
  check: Check,
  sparkle: Sparkles,
  pin: MapPin,
  location: MapPin,
  phone: Phone,
  'phone-call': PhoneCall,
  'phone-incoming': PhoneIncoming,
  'phone-outgoing': PhoneOutgoing,
  'phone-missed': PhoneMissed,
  'phone-off': PhoneOff,
  'phone-log': PhoneLog,
  sim: CardSim,
  smartphone: Smartphone,
  signal: Signal,
  voicemail: Voicemail,
  ban: Ban,
  shield: Shield,
  roles: Shield,
  security: Shield,
  box: Package,
  items: Package,
  search: Search,
  filter: SlidersHorizontal,
  sliders: SlidersHorizontal,
  eye: Eye,
  'eye-off': EyeOff,
  edit: Pencil,
  pencil: Pencil,
  trash: Trash2,
  delete: Trash2,
  x: X,
  close: X,
  lock: Lock,
  logout: LogOut,
  refresh: RefreshCw,
  mail: Mail,
  email: Mail,
  chat: MessageSquare,
  message: MessageSquare,
  whatsapp: MessageCircle,
  share: Share2,
  'dots-vertical': MoreVertical,
  'more-vertical': MoreVertical,
};

interface IconProps {
  name: IconName | string;
  size?: number;
  color?: string;
  strokeWidth?: number;
  style?: StyleProp<ViewStyle>;
}

/**
 * Renders a crisp Lucide vector icon mapped by semantic app icon name.
 */
export const Icon: React.FC<IconProps> = ({
  name,
  size = 20,
  color = '#0D9488',
  strokeWidth = 2,
  style,
}) => {
  const safeName = typeof name === 'string' && name ? name : 'grid';
  const normalizedName = safeName.toLowerCase().replace(/_/g, '-');
  const LucideComponent = ICON_MAP[normalizedName] ?? LayoutGrid;

  return (
    <View
      style={[
        {
          width: size,
          height: size,
          justifyContent: 'center',
          alignItems: 'center',
        },
        style,
      ]}
    >
      <LucideComponent size={size} color={color} strokeWidth={strokeWidth} />
    </View>
  );
};
