import {
  User,
  CircleUserRound,
  Users,
  House,
  Settings,
  LayoutDashboard,
  Bell,
  Search,
  ShoppingCart,
  Mail,
  Lock,
  Eye,
  EyeOff,
  Heart,
  Star,
  Camera,
  Calendar,
  Phone,
  Cloud,
  Upload,
  Download,
  Play,
  Pause,
  Menu,
  LogIn,
  LogOut,
  Plus,
  Trash2,
  Pencil,
  Check,
  X,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ArrowDown,
  Image as ImageIcon,
  Video as VideoIcon,
  Music as MusicIcon,
  Sun,
  Moon,
  MapPin,
  Globe,
  MessageCircle,
  Send,
  CreditCard,
  Wallet,
  Shield,
  KeyRound,
  Smartphone,
  Laptop,
  Code,
  Sparkles,
  Rocket,
  Bookmark,
  Folder,
  File,
  CircleHelp,
  Info,
  TriangleAlert,
  CircleCheck
} from "lucide-react";

export const iconLibrary = {
  User,
  CircleUserRound,
  Users,
  House,
  Settings,
  LayoutDashboard,
  Bell,
  Search,
  ShoppingCart,
  Mail,
  Lock,
  Eye,
  EyeOff,
  Heart,
  Star,
  Camera,
  Calendar,
  Phone,
  Cloud,
  Upload,
  Download,
  Play,
  Pause,
  Menu,
  LogIn,
  LogOut,
  Plus,
  Trash2,
  Pencil,
  Check,
  X,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ArrowDown,
  Image: ImageIcon,
  Video: VideoIcon,
  Music: MusicIcon,
  Sun,
  Moon,
  MapPin,
  Globe,
  MessageCircle,
  Send,
  CreditCard,
  Wallet,
  Shield,
  KeyRound,
  Smartphone,
  Laptop,
  Code,
  Sparkles,
  Rocket,
  Bookmark,
  Folder,
  File,
  CircleHelp,
  Info,
  TriangleAlert,
  CircleCheck
};

export type IconName = keyof typeof iconLibrary;

export const iconNames = Object.keys(
  iconLibrary
) as [IconName, ...IconName[]];

interface Props {
  name: IconName;

  size?: number;

  color?: string;

  strokeWidth?: number;
}

export default function ZyntaxIcon({
  name,
  size = 32,
  color = "currentColor",
  strokeWidth = 2
}: Props) {
  const Icon = iconLibrary[name];

  return (
    <Icon
      size={size}
      color={color}
      strokeWidth={strokeWidth}
      aria-hidden="true"
    />
  );
}
