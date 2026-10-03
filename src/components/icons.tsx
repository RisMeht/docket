/*
 * The app's icon set: Phosphor (regular weight), exported under the names
 * the code already uses. Lucide is the stock icon set of nearly every
 * generated app, so it made Docket look templated; Phosphor's softer,
 * slightly thinner shapes sit closer to Apple's SF Symbols.
 *
 * Lucide-style props still work: `fill="currentColor"` (a filled star)
 * becomes Phosphor's "fill" weight, and a heavy `strokeWidth` becomes
 * "bold". Uses the SSR build so server components can render icons too.
 */
import * as P from "@phosphor-icons/react/dist/ssr";
import type { Icon as PhosphorIcon, IconWeight } from "@phosphor-icons/react";
import { forwardRef, type SVGProps } from "react";

export type LucideProps = Omit<SVGProps<SVGSVGElement>, "ref"> & {
  size?: number | string;
  strokeWidth?: number | string;
  absoluteStrokeWidth?: boolean;
  weight?: IconWeight;
};

function icon(Base: PhosphorIcon, name: string) {
  const Wrapped = forwardRef<SVGSVGElement, LucideProps>(function Icon(
    { strokeWidth, fill, weight, size = 24, ...props },
    ref
  ) {
    // Lucide-only prop with no Phosphor equivalent.
    const { absoluteStrokeWidth, ...rest } = props;
    void absoluteStrokeWidth;
    const w: IconWeight =
      weight ?? (fill && fill !== "none" ? "fill" : Number(strokeWidth) >= 2.5 ? "bold" : "regular");
    return <Base ref={ref} size={size} weight={w} aria-hidden={rest["aria-label"] ? undefined : true} {...rest} />;
  });
  Wrapped.displayName = name;
  return Wrapped;
}

export type LucideIcon = ReturnType<typeof icon>;

export const AlertCircle = icon(P.WarningCircleIcon, "AlertCircle");
export const AlertTriangle = icon(P.WarningIcon, "AlertTriangle");
export const AlignLeft = icon(P.TextAlignLeftIcon, "AlignLeft");
export const Apple = icon(P.AppleLogoIcon, "Apple");
export const ArrowLeft = icon(P.ArrowLeftIcon, "ArrowLeft");
export const ArrowRight = icon(P.ArrowRightIcon, "ArrowRight");
export const ArrowUp = icon(P.ArrowUpIcon, "ArrowUp");
export const ArrowUpRight = icon(P.ArrowUpRightIcon, "ArrowUpRight");
export const Ban = icon(P.ProhibitIcon, "Ban");
export const BarChart3 = icon(P.ChartBarIcon, "BarChart3");
export const Bell = icon(P.BellIcon, "Bell");
export const BellRing = icon(P.BellRingingIcon, "BellRing");
export const BookOpen = icon(P.BookOpenIcon, "BookOpen");
export const Bug = icon(P.BugIcon, "Bug");
export const CalendarClock = icon(P.CalendarDotIcon, "CalendarClock");
export const CalendarDays = icon(P.CalendarDotsIcon, "CalendarDays");
export const CalendarPlus = icon(P.CalendarPlusIcon, "CalendarPlus");
export const CalendarRange = icon(P.CalendarBlankIcon, "CalendarRange");
export const Camera = icon(P.CameraIcon, "Camera");
export const Check = icon(P.CheckIcon, "Check");
export const CheckCheck = icon(P.ChecksIcon, "CheckCheck");
export const CheckCircle2 = icon(P.CheckCircleIcon, "CheckCircle2");
export const ChevronDown = icon(P.CaretDownIcon, "ChevronDown");
export const ChevronLeft = icon(P.CaretLeftIcon, "ChevronLeft");
export const ChevronRight = icon(P.CaretRightIcon, "ChevronRight");
export const ChevronsUpDown = icon(P.CaretUpDownIcon, "ChevronsUpDown");
export const Circle = icon(P.CircleIcon, "Circle");
export const CircleCheckBig = icon(P.CheckCircleIcon, "CircleCheckBig");
export const ClipboardCheck = icon(P.ClipboardTextIcon, "ClipboardCheck");
export const ClipboardList = icon(P.ClipboardTextIcon, "ClipboardList");
export const ClipboardPaste = icon(P.ClipboardIcon, "ClipboardPaste");
export const Clock = icon(P.ClockIcon, "Clock");
export const CloudCheck = icon(P.CloudCheckIcon, "CloudCheck");
export const CloudOff = icon(P.CloudSlashIcon, "CloudOff");
export const CornerDownLeft = icon(P.ArrowElbowDownLeftIcon, "CornerDownLeft");
export const Download = icon(P.DownloadSimpleIcon, "Download");
export const ExternalLink = icon(P.ArrowSquareOutIcon, "ExternalLink");
export const Eye = icon(P.EyeIcon, "Eye");
export const EyeOff = icon(P.EyeSlashIcon, "EyeOff");
export const FileSignature = icon(P.SignatureIcon, "FileSignature");
export const FileText = icon(P.FileTextIcon, "FileText");
export const Flag = icon(P.FlagIcon, "Flag");
export const Flame = icon(P.FlameIcon, "Flame");
export const FlaskConical = icon(P.FlaskIcon, "FlaskConical");
export const Flower2 = icon(P.FlowerIcon, "Flower2");
export const Footprints = icon(P.FootprintsIcon, "Footprints");
export const GraduationCap = icon(P.GraduationCapIcon, "GraduationCap");
export const HelpCircle = icon(P.QuestionIcon, "HelpCircle");
export const ImagePlus = icon(P.ImageSquareIcon, "ImagePlus");
export const Inbox = icon(P.TrayIcon, "Inbox");
export const Info = icon(P.InfoIcon, "Info");
export const KeyRound = icon(P.KeyIcon, "KeyRound");
export const Layers = icon(P.StackIcon, "Layers");
export const LayoutDashboard = icon(P.SquaresFourIcon, "LayoutDashboard");
export const LayoutGrid = icon(P.GridFourIcon, "LayoutGrid");
export const LifeBuoy = icon(P.LifebuoyIcon, "LifeBuoy");
export const Lightbulb = icon(P.LightbulbIcon, "Lightbulb");
export const Link2 = icon(P.LinkSimpleIcon, "Link2");
export const ListChecks = icon(P.ListChecksIcon, "ListChecks");
export const ListPlus = icon(P.ListPlusIcon, "ListPlus");
export const Loader2 = icon(P.CircleNotchIcon, "Loader2");
export const Lock = icon(P.LockIcon, "Lock");
export const LogOut = icon(P.SignOutIcon, "LogOut");
export const MapPin = icon(P.MapPinIcon, "MapPin");
export const Mail = icon(P.EnvelopeSimpleIcon, "Mail");
export const MailWarning = icon(P.EnvelopeIcon, "MailWarning");
export const Megaphone = icon(P.MegaphoneIcon, "Megaphone");
export const MessageSquare = icon(P.ChatTextIcon, "MessageSquare");
export const MessagesSquare = icon(P.ChatsIcon, "MessagesSquare");
export const Mic = icon(P.MicrophoneIcon, "Mic");
export const Moon = icon(P.MoonIcon, "Moon");
export const MousePointerClick = icon(P.CursorClickIcon, "MousePointerClick");
export const NotebookPen = icon(P.NotebookIcon, "NotebookPen");
export const Orbit = icon(P.PlanetIcon, "Orbit");
export const Palette = icon(P.PaletteIcon, "Palette");
export const Palmtree = icon(P.TreePalmIcon, "Palmtree");
export const Paperclip = icon(P.PaperclipIcon, "Paperclip");
export const PartyPopper = icon(P.ConfettiIcon, "PartyPopper");
export const Pause = icon(P.PauseIcon, "Pause");
export const PenLine = icon(P.PencilLineIcon, "PenLine");
export const Pencil = icon(P.PencilSimpleIcon, "Pencil");
export const Pin = icon(P.PushPinIcon, "Pin");
export const Play = icon(P.PlayIcon, "Play");
export const PlayCircle = icon(P.PlayCircleIcon, "PlayCircle");
export const Plug = icon(P.PlugIcon, "Plug");
export const Plus = icon(P.PlusIcon, "Plus");
export const Power = icon(P.PowerIcon, "Power");
export const RefreshCw = icon(P.ArrowsClockwiseIcon, "RefreshCw");
export const Repeat = icon(P.RepeatIcon, "Repeat");
export const RotateCcw = icon(P.ArrowCounterClockwiseIcon, "RotateCcw");
export const ScrollText = icon(P.ScrollIcon, "ScrollText");
export const Search = icon(P.MagnifyingGlassIcon, "Search");
export const Send = icon(P.PaperPlaneTiltIcon, "Send");
export const Settings = icon(P.GearSixIcon, "Settings");
export const Share = icon(P.ExportIcon, "Share");
export const ShieldCheck = icon(P.ShieldCheckIcon, "ShieldCheck");
export const SlidersHorizontal = icon(P.SlidersHorizontalIcon, "SlidersHorizontal");
export const Smartphone = icon(P.DeviceMobileIcon, "Smartphone");
export const Sparkle = icon(P.SparkleIcon, "Sparkle");
// "Sparkles" marks the assistant; a chat glyph, not the generic AI sparkle.
export const Sparkles = icon(P.ChatTextIcon, "Sparkles");
export const SquarePen = icon(P.NotePencilIcon, "SquarePen");
export const SquarePlus = icon(P.PlusSquareIcon, "SquarePlus");
export const Star = icon(P.StarIcon, "Star");
export const StickyNote = icon(P.NoteIcon, "StickyNote");
export const Sun = icon(P.SunIcon, "Sun");
export const Sunrise = icon(P.SunHorizonIcon, "Sunrise");
export const Sunset = icon(P.SunHorizonIcon, "Sunset");
export const Target = icon(P.TargetIcon, "Target");
export const Trash2 = icon(P.TrashIcon, "Trash2");
export const Trees = icon(P.TreeIcon, "Trees");
export const TrendingUp = icon(P.TrendUpIcon, "TrendingUp");
export const Unplug = icon(P.PlugsIcon, "Unplug");
export const Upload = icon(P.UploadSimpleIcon, "Upload");
export const UserPlus = icon(P.UserPlusIcon, "UserPlus");
export const UserRound = icon(P.UserIcon, "UserRound");
export const Users = icon(P.UsersIcon, "Users");
export const Waves = icon(P.WavesIcon, "Waves");
export const Wrench = icon(P.WrenchIcon, "Wrench");
export const X = icon(P.XIcon, "X");
export const Zap = icon(P.LightningIcon, "Zap");
