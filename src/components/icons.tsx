/*
 * The app's icon set: Solar (linear by default, with bold and two-tone
 * "duotone" variants), exported under the names the code already uses so
 * every import stays `from "@/components/icons"`. Add new icons here.
 *
 * Props: `weight="bold"` for a selected state; line icons everywhere else,
 * `weight="bold"` for solid. Lucide-style props still work: a filled
 * `fill` becomes bold, and `strokeWidth` is scaled to Solar's thinner
 * default line. No size is set unless passed, so `size-4` classes win.
 */
import { forwardRef, Suspense, use, type ComponentType, type SVGProps } from "react";
import {
  KeyboardLinearIcon,
  MenuDotsLinearIcon,
  MenuDotsBoldIcon,
  KeyboardBoldIcon,
  Bag2LinearIcon,
  Bag2BoldIcon,
  AddLinearIcon,
  AddBoldIcon,
  MinusLinearIcon,
  MinusBoldIcon,
  AddSquareLinearIcon,
  AddSquareBoldIcon,
  AltArrowDownLinearIcon,
  AltArrowDownBoldIcon,
  AltArrowLeftLinearIcon,
  SidebarMinimalisticLinearIcon,
  SidebarMinimalisticBoldIcon,
  AltArrowLeftBoldIcon,
  AltArrowRightLinearIcon,
  AltArrowRightBoldIcon,
  ArrowLeftLinearIcon,
  ArrowLeftBoldIcon,
  ArrowRightLinearIcon,
  ArrowRightBoldIcon,
  ArrowRightUpLinearIcon,
  ArrowRightUpBoldIcon,
  ArrowUpLinearIcon,
  ArrowUpBoldIcon,
  BellLinearIcon,
  BellBoldIcon,
  BoltLinearIcon,
  BoltBoldIcon,
  Book2LinearIcon,
  Book2BoldIcon,
  BugLinearIcon,
  BugBoldIcon,
  CalendarLinearIcon,
  CalendarBoldIcon,
  CalendarAddLinearIcon,
  CalendarAddBoldIcon,
  CalendarDateLinearIcon,
  CalendarDateBoldIcon,
  CalendarMarkLinearIcon,
  CalendarMarkBoldIcon,
  CameraLinearIcon,
  CameraBoldIcon,
  Chart2LinearIcon,
  Chart2BoldIcon,
  ChatRoundDotsLinearIcon,
  ChatRoundDotsBoldIcon,
  ChatRoundLineLinearIcon,
  ChatRoundLineBoldIcon,
  CheckLinearIcon,
  CheckBoldIcon,
  CheckCircleLinearIcon,
  CheckCircleBoldIcon,
  CheckReadLinearIcon,
  CheckReadBoldIcon,
  ChecklistLinearIcon,
  ChecklistBoldIcon,
  ClipboardLinearIcon,
  ClipboardBoldIcon,
  ClipboardCheckLinearIcon,
  ClipboardCheckBoldIcon,
  ClipboardListLinearIcon,
  ClipboardListBoldIcon,
  ClockCircleLinearIcon,
  ClockCircleBoldIcon,
  CloseLinearIcon,
  CloseBoldIcon,
  CloudCheckLinearIcon,
  CloudCheckBoldIcon,
  CloudCrossLinearIcon,
  CloudCrossBoldIcon,
  ConfettiLinearIcon,
  ConfettiBoldIcon,
  CursorSquareLinearIcon,
  CursorSquareBoldIcon,
  DangerCircleLinearIcon,
  DangerCircleBoldIcon,
  DangerTriangleLinearIcon,
  DangerTriangleBoldIcon,
  DocumentLinearIcon,
  DocumentBoldIcon,
  DocumentTextLinearIcon,
  DocumentTextBoldIcon,
  DownloadLinearIcon,
  DownloadBoldIcon,
  EyeLinearIcon,
  EyeBoldIcon,
  EyeClosedLinearIcon,
  EyeClosedBoldIcon,
  FireLinearIcon,
  FireBoldIcon,
  FlagLinearIcon,
  FlagBoldIcon,
  ForbiddenLinearIcon,
  ForbiddenBoldIcon,
  GalleryAddLinearIcon,
  GalleryAddBoldIcon,
  GraphUpLinearIcon,
  GraphUpBoldIcon,
  HelpLinearIcon,
  HelpBoldIcon,
  InboxLinearIcon,
  InboxBoldIcon,
  InfoCircleLinearIcon,
  InfoCircleBoldIcon,
  KeyLinearIcon,
  KeyBoldIcon,
  LayersLinearIcon,
  LayersBoldIcon,
  LeafLinearIcon,
  LeafBoldIcon,
  LetterLinearIcon,
  LetterBoldIcon,
  LetterUnreadLinearIcon,
  LetterUnreadBoldIcon,
  LightbulbLinearIcon,
  LightbulbBoldIcon,
  LinkLinearIcon,
  LinkBoldIcon,
  LockLinearIcon,
  LockBoldIcon,
  Logout2LinearIcon,
  Logout2BoldIcon,
  MagnifierLinearIcon,
  MagnifierBoldIcon,
  MapPointLinearIcon,
  MapPointBoldIcon,
  MicrophoneLinearIcon,
  MicrophoneBoldIcon,
  MoonLinearIcon,
  MoonBoldIcon,
  NotebookLinearIcon,
  NotebookBoldIcon,
  PaletteLinearIcon,
  PaletteBoldIcon,
  PaperclipLinearIcon,
  PaperclipBoldIcon,
  PauseLinearIcon,
  PauseBoldIcon,
  PenLinearIcon,
  PenBoldIcon,
  Pen2LinearIcon,
  Pen2BoldIcon,
  PenNewSquareLinearIcon,
  PenNewSquareBoldIcon,
  PinLinearIcon,
  PinBoldIcon,
  PlaneLinearIcon,
  PlaneBoldIcon,
  PlanetLinearIcon,
  PlanetBoldIcon,
  PlayLinearIcon,
  PlayBoldIcon,
  PlayCircleLinearIcon,
  PlayCircleBoldIcon,
  PlugCircleLinearIcon,
  PlugCircleBoldIcon,
  PowerLinearIcon,
  PowerBoldIcon,
  QuestionCircleLinearIcon,
  QuestionCircleBoldIcon,
  RefreshLinearIcon,
  RefreshBoldIcon,
  RepeatLinearIcon,
  RepeatBoldIcon,
  RestartLinearIcon,
  RestartBoldIcon,
  SettingsLinearIcon,
  SettingsBoldIcon,
  SettingsMinimalisticLinearIcon,
  SettingsMinimalisticBoldIcon,
  ShareLinearIcon,
  ShareBoldIcon,
  ShieldCheckLinearIcon,
  ShieldCheckBoldIcon,
  SmartphoneLinearIcon,
  SmartphoneBoldIcon,
  SortVerticalLinearIcon,
  SortVerticalBoldIcon,
  SpeakerLinearIcon,
  SpeakerBoldIcon,
  SquareAcademicCapLinearIcon,
  SquareAcademicCapBoldIcon,
  SquareTopUpLinearIcon,
  SquareTopUpBoldIcon,
  StarLinearIcon,
  StarBoldIcon,
  StarShineLinearIcon,
  StarShineBoldIcon,
  StarsLinearIcon,
  StarsBoldIcon,
  SunLinearIcon,
  SunBoldIcon,
  SunriseLinearIcon,
  SunriseBoldIcon,
  SunsetLinearIcon,
  SunsetBoldIcon,
  TargetLinearIcon,
  TargetBoldIcon,
  TestTubeLinearIcon,
  TestTubeBoldIcon,
  TextFieldLinearIcon,
  TextFieldBoldIcon,
  TrashBinTrashLinearIcon,
  TrashBinTrashBoldIcon,
  Tuning2LinearIcon,
  Tuning2BoldIcon,
  UndoLeftRoundLinearIcon,
  UndoLeftRoundBoldIcon,
  UploadLinearIcon,
  UploadBoldIcon,
  UserLinearIcon,
  UserBoldIcon,
  UserPlusLinearIcon,
  UserPlusBoldIcon,
  UsersGroupRoundedLinearIcon,
  UsersGroupRoundedBoldIcon,
  WalkingLinearIcon,
  WalkingBoldIcon,
  WaterdropsLinearIcon,
  WaterdropsBoldIcon,
  Widget2LinearIcon,
  Widget2BoldIcon,
  Widget4LinearIcon,
  Widget4BoldIcon,
  CopyLinearIcon,
  CopyBoldIcon,
  MenuDotsVerticalLinearIcon,
  MenuDotsVerticalBoldIcon,
  Folder2LinearIcon,
  Folder2BoldIcon,
  FolderOpenLinearIcon,
  FolderOpenBoldIcon,
  VideocameraLinearIcon,
  VideocameraBoldIcon,
  HeartLinearIcon,
  HeartBoldIcon,
  InboxArchiveLinearIcon,
  InboxArchiveBoldIcon,
  ReplyLinearIcon,
  ReplyBoldIcon,
  HistoryLinearIcon,
  HistoryBoldIcon,
  SuitcaseLinearIcon,
  SuitcaseBoldIcon,
  GiftLinearIcon,
  GiftBoldIcon,
  NotebookMinimalisticLinearIcon,
  NotebookMinimalisticBoldIcon,
  ArrowDownLinearIcon,
  ArrowDownBoldIcon,
  BookmarkLinearIcon,
  BookmarkBoldIcon,
  CrownLinearIcon,
  CrownBoldIcon,
  GlassesLinearIcon,
  GlassesBoldIcon,
  SmileCircleLinearIcon,
  SmileCircleBoldIcon,
} from "@solar-icons/react";

export type IconWeight = "linear" | "bold" | "duotone";

export type LucideProps = Omit<SVGProps<SVGSVGElement>, "ref"> & {
  size?: number | string;
  strokeWidth?: number | string;
  absoluteStrokeWidth?: boolean;
  weight?: IconWeight;
};

type SolarIcon = ComponentType<Omit<SVGProps<SVGSVGElement>, "ref" | "color"> & { size?: number | string; strokeWidth?: number | string; ref?: React.Ref<SVGSVGElement> }>;

/* The two-tone ("duotone") variants are used in a handful of places (More,
   grades, onboarding, landing), so they live in their own chunk instead of
   the bundle every page loads. It's fetched when the browser is idle; a
   duotone icon rendered before then waits for it (on the server, and during
   hydration React keeps the server HTML, so nothing blinks). */
type DuotoneMap = Record<string, SolarIcon>;
let duotone: DuotoneMap | null = null;
let duotoneLoad: Promise<DuotoneMap> | null = null;
function loadDuotone() {
  return (duotoneLoad ??= import("./icons-duotone").then((m) => (duotone = m.DUOTONE as DuotoneMap)));
}
if (typeof window === "undefined") {
  // Server: ready before any render (some renders, like static markup, can't wait).
  void loadDuotone();
} else {
  const idle = window.requestIdleCallback ?? ((cb: () => void) => window.setTimeout(cb, 2000));
  idle(() => void loadDuotone(), { timeout: 5000 });
}

function DuotoneInner({ name, ...props }: { name: string } & React.ComponentProps<SolarIcon>) {
  const map = duotone ?? use(loadDuotone());
  const C = map[name];
  return <C {...props} />;
}

/** Its own boundary, so the rare wait (a menu opened in the first second)
 * holds only this icon's box, never the screen around it. */
function Duotone(props: { name: string } & React.ComponentProps<SolarIcon>) {
  // Always the boundary (server and browser alike), so hydration matches.
  const px = typeof props.size === "number" ? `${props.size}px` : props.size;
  return (
    <Suspense fallback={<span aria-hidden className={props.className} style={{ display: "inline-block", width: px ?? "1em", height: px ?? "1em", ...props.style }} />}>
      <DuotoneInner {...props} />
    </Suspense>
  );
}

function icon(linear: SolarIcon, bold: SolarIcon, name: string) {
  const Wrapped = forwardRef<SVGSVGElement, LucideProps>(function Icon({ strokeWidth, fill, weight, size, ...props }, ref) {
    const { absoluteStrokeWidth, ...rest } = props;
    void absoluteStrokeWidth;
    const w: IconWeight = weight ?? (fill && fill !== "none" ? "bold" : "linear");
    if (w === "duotone") return <Duotone name={name} ref={ref} size={size} {...rest} />;
    const Base = w === "bold" ? bold : linear;
    // Lucide's default line is 2; Solar's is 1.5. Keep the same ratio.
    const sw = w === "linear" && strokeWidth != null ? Math.min(2.4, Number(strokeWidth) * 0.8) : undefined;
    return <Base ref={ref} size={size} strokeWidth={sw} {...rest} />;
  });
  Wrapped.displayName = name;
  return Wrapped;
}

export type LucideIcon = ReturnType<typeof icon>;

/** A plain empty circle (the unchecked state); Solar has no bare circle. */
export const Circle = forwardRef<SVGSVGElement, LucideProps>(function Circle({ strokeWidth, size, weight, fill, absoluteStrokeWidth, ...rest }, ref) {
  void weight;
  void fill;
  void absoluteStrokeWidth;
  const px = typeof size === "number" ? `${size}px` : size;
  return (
    <svg ref={ref} xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" width={px ?? 24} height={px ?? 24} aria-hidden="true" {...rest}>
      <circle cx="12" cy="12" r="9.25" stroke="currentColor" strokeWidth={strokeWidth != null ? Number(strokeWidth) * 0.8 : 1.5} />
    </svg>
  );
});

export const AlertCircle = /* @__PURE__ */ icon(DangerCircleLinearIcon, DangerCircleBoldIcon, "AlertCircle");
export const AlertTriangle = /* @__PURE__ */ icon(DangerTriangleLinearIcon, DangerTriangleBoldIcon, "AlertTriangle");
export const AlignLeft = /* @__PURE__ */ icon(TextFieldLinearIcon, TextFieldBoldIcon, "AlignLeft");
export const Apple = /* @__PURE__ */ icon(SmartphoneLinearIcon, SmartphoneBoldIcon, "Apple");
export const ArrowLeft = /* @__PURE__ */ icon(ArrowLeftLinearIcon, ArrowLeftBoldIcon, "ArrowLeft");
export const ArrowRight = /* @__PURE__ */ icon(ArrowRightLinearIcon, ArrowRightBoldIcon, "ArrowRight");
export const ArrowUp = /* @__PURE__ */ icon(ArrowUpLinearIcon, ArrowUpBoldIcon, "ArrowUp");
export const ArrowDown = /* @__PURE__ */ icon(ArrowDownLinearIcon, ArrowDownBoldIcon, "ArrowDown");
export const ArrowUpRight = /* @__PURE__ */ icon(ArrowRightUpLinearIcon, ArrowRightUpBoldIcon, "ArrowUpRight");
export const Ban = /* @__PURE__ */ icon(ForbiddenLinearIcon, ForbiddenBoldIcon, "Ban");
export const BarChart3 = /* @__PURE__ */ icon(Chart2LinearIcon, Chart2BoldIcon, "BarChart3");
export const Bell = /* @__PURE__ */ icon(BellLinearIcon, BellBoldIcon, "Bell");
export const BellRing = /* @__PURE__ */ icon(BellLinearIcon, BellBoldIcon, "BellRing");
export const BookOpen = /* @__PURE__ */ icon(Book2LinearIcon, Book2BoldIcon, "BookOpen");
export const Bug = /* @__PURE__ */ icon(BugLinearIcon, BugBoldIcon, "Bug");
export const CalendarClock = /* @__PURE__ */ icon(CalendarMarkLinearIcon, CalendarMarkBoldIcon, "CalendarClock");
export const CalendarDays = /* @__PURE__ */ icon(CalendarLinearIcon, CalendarBoldIcon, "CalendarDays");
export const CalendarPlus = /* @__PURE__ */ icon(CalendarAddLinearIcon, CalendarAddBoldIcon, "CalendarPlus");
export const CalendarRange = /* @__PURE__ */ icon(CalendarDateLinearIcon, CalendarDateBoldIcon, "CalendarRange");
export const Camera = /* @__PURE__ */ icon(CameraLinearIcon, CameraBoldIcon, "Camera");
export const Check = /* @__PURE__ */ icon(CheckLinearIcon, CheckBoldIcon, "Check");
export const CheckCheck = /* @__PURE__ */ icon(CheckReadLinearIcon, CheckReadBoldIcon, "CheckCheck");
export const CheckCircle2 = /* @__PURE__ */ icon(CheckCircleLinearIcon, CheckCircleBoldIcon, "CheckCircle2");
export const ChevronDown = /* @__PURE__ */ icon(AltArrowDownLinearIcon, AltArrowDownBoldIcon, "ChevronDown");
export const ChevronLeft = /* @__PURE__ */ icon(AltArrowLeftLinearIcon, AltArrowLeftBoldIcon, "ChevronLeft");
export const SidebarIcon = /* @__PURE__ */ icon(SidebarMinimalisticLinearIcon, SidebarMinimalisticBoldIcon, "SidebarIcon");
export const ChevronRight = /* @__PURE__ */ icon(AltArrowRightLinearIcon, AltArrowRightBoldIcon, "ChevronRight");
export const ChevronsUpDown = /* @__PURE__ */ icon(SortVerticalLinearIcon, SortVerticalBoldIcon, "ChevronsUpDown");
export const CircleCheckBig = /* @__PURE__ */ icon(CheckCircleLinearIcon, CheckCircleBoldIcon, "CircleCheckBig");
export const ClipboardCheck = /* @__PURE__ */ icon(ClipboardCheckLinearIcon, ClipboardCheckBoldIcon, "ClipboardCheck");
export const ClipboardList = /* @__PURE__ */ icon(ClipboardListLinearIcon, ClipboardListBoldIcon, "ClipboardList");
export const ClipboardPaste = /* @__PURE__ */ icon(ClipboardLinearIcon, ClipboardBoldIcon, "ClipboardPaste");
export const Clock = /* @__PURE__ */ icon(ClockCircleLinearIcon, ClockCircleBoldIcon, "Clock");
export const CloudCheck = /* @__PURE__ */ icon(CloudCheckLinearIcon, CloudCheckBoldIcon, "CloudCheck");
export const CloudOff = /* @__PURE__ */ icon(CloudCrossLinearIcon, CloudCrossBoldIcon, "CloudOff");
export const CornerDownLeft = /* @__PURE__ */ icon(UndoLeftRoundLinearIcon, UndoLeftRoundBoldIcon, "CornerDownLeft");
export const Download = /* @__PURE__ */ icon(DownloadLinearIcon, DownloadBoldIcon, "Download");
export const ExternalLink = /* @__PURE__ */ icon(SquareTopUpLinearIcon, SquareTopUpBoldIcon, "ExternalLink");
export const Eye = /* @__PURE__ */ icon(EyeLinearIcon, EyeBoldIcon, "Eye");
export const EyeOff = /* @__PURE__ */ icon(EyeClosedLinearIcon, EyeClosedBoldIcon, "EyeOff");
export const FileSignature = /* @__PURE__ */ icon(Pen2LinearIcon, Pen2BoldIcon, "FileSignature");
export const FileText = /* @__PURE__ */ icon(DocumentTextLinearIcon, DocumentTextBoldIcon, "FileText");
export const Flag = /* @__PURE__ */ icon(FlagLinearIcon, FlagBoldIcon, "Flag");
export const Flame = /* @__PURE__ */ icon(FireLinearIcon, FireBoldIcon, "Flame");
export const FlaskConical = /* @__PURE__ */ icon(TestTubeLinearIcon, TestTubeBoldIcon, "FlaskConical");
export const Flower2 = /* @__PURE__ */ icon(LeafLinearIcon, LeafBoldIcon, "Flower2");
export const Footprints = /* @__PURE__ */ icon(WalkingLinearIcon, WalkingBoldIcon, "Footprints");
export const GraduationCap = /* @__PURE__ */ icon(SquareAcademicCapLinearIcon, SquareAcademicCapBoldIcon, "GraduationCap");
export const HelpCircle = /* @__PURE__ */ icon(QuestionCircleLinearIcon, QuestionCircleBoldIcon, "HelpCircle");
export const ImagePlus = /* @__PURE__ */ icon(GalleryAddLinearIcon, GalleryAddBoldIcon, "ImagePlus");
export const Inbox = /* @__PURE__ */ icon(InboxLinearIcon, InboxBoldIcon, "Inbox");
export const Info = /* @__PURE__ */ icon(InfoCircleLinearIcon, InfoCircleBoldIcon, "Info");
export const KeyRound = /* @__PURE__ */ icon(KeyLinearIcon, KeyBoldIcon, "KeyRound");
export const Layers = /* @__PURE__ */ icon(LayersLinearIcon, LayersBoldIcon, "Layers");
export const LayoutDashboard = /* @__PURE__ */ icon(Widget2LinearIcon, Widget2BoldIcon, "LayoutDashboard");
export const LayoutGrid = /* @__PURE__ */ icon(Widget4LinearIcon, Widget4BoldIcon, "LayoutGrid");
export const LifeBuoy = /* @__PURE__ */ icon(HelpLinearIcon, HelpBoldIcon, "LifeBuoy");
export const Lightbulb = /* @__PURE__ */ icon(LightbulbLinearIcon, LightbulbBoldIcon, "Lightbulb");
export const Link2 = /* @__PURE__ */ icon(LinkLinearIcon, LinkBoldIcon, "Link2");
export const ListChecks = /* @__PURE__ */ icon(ChecklistLinearIcon, ChecklistBoldIcon, "ListChecks");
export const ListPlus = /* @__PURE__ */ icon(AddSquareLinearIcon, AddSquareBoldIcon, "ListPlus");
export const Loader2 = /* @__PURE__ */ icon(RestartLinearIcon, RestartBoldIcon, "Loader2");
export const Lock = /* @__PURE__ */ icon(LockLinearIcon, LockBoldIcon, "Lock");
export const LogOut = /* @__PURE__ */ icon(Logout2LinearIcon, Logout2BoldIcon, "LogOut");
export const Mail = /* @__PURE__ */ icon(LetterLinearIcon, LetterBoldIcon, "Mail");
export const MailWarning = /* @__PURE__ */ icon(LetterUnreadLinearIcon, LetterUnreadBoldIcon, "MailWarning");
export const MapPin = /* @__PURE__ */ icon(MapPointLinearIcon, MapPointBoldIcon, "MapPin");
export const Megaphone = /* @__PURE__ */ icon(SpeakerLinearIcon, SpeakerBoldIcon, "Megaphone");
export const MessageSquare = /* @__PURE__ */ icon(ChatRoundLineLinearIcon, ChatRoundLineBoldIcon, "MessageSquare");
export const MessagesSquare = /* @__PURE__ */ icon(ChatRoundDotsLinearIcon, ChatRoundDotsBoldIcon, "MessagesSquare");
export const Mic = /* @__PURE__ */ icon(MicrophoneLinearIcon, MicrophoneBoldIcon, "Mic");
export const Moon = /* @__PURE__ */ icon(MoonLinearIcon, MoonBoldIcon, "Moon");
export const MousePointerClick = /* @__PURE__ */ icon(CursorSquareLinearIcon, CursorSquareBoldIcon, "MousePointerClick");
export const NotebookPen = /* @__PURE__ */ icon(NotebookLinearIcon, NotebookBoldIcon, "NotebookPen");
export const Orbit = /* @__PURE__ */ icon(PlanetLinearIcon, PlanetBoldIcon, "Orbit");
export const Palette = /* @__PURE__ */ icon(PaletteLinearIcon, PaletteBoldIcon, "Palette");
export const Palmtree = /* @__PURE__ */ icon(LeafLinearIcon, LeafBoldIcon, "Palmtree");
export const Paperclip = /* @__PURE__ */ icon(PaperclipLinearIcon, PaperclipBoldIcon, "Paperclip");
export const PartyPopper = /* @__PURE__ */ icon(ConfettiLinearIcon, ConfettiBoldIcon, "PartyPopper");
export const Pause = /* @__PURE__ */ icon(PauseLinearIcon, PauseBoldIcon, "Pause");
export const PenLine = /* @__PURE__ */ icon(PenLinearIcon, PenBoldIcon, "PenLine");
export const Pencil = /* @__PURE__ */ icon(Pen2LinearIcon, Pen2BoldIcon, "Pencil");
export const Pin = /* @__PURE__ */ icon(PinLinearIcon, PinBoldIcon, "Pin");
export const Play = /* @__PURE__ */ icon(PlayLinearIcon, PlayBoldIcon, "Play");
export const PlayCircle = /* @__PURE__ */ icon(PlayCircleLinearIcon, PlayCircleBoldIcon, "PlayCircle");
export const Plug = /* @__PURE__ */ icon(PlugCircleLinearIcon, PlugCircleBoldIcon, "Plug");
export const Plus = /* @__PURE__ */ icon(AddLinearIcon, AddBoldIcon, "Plus");
export const Minus = /* @__PURE__ */ icon(MinusLinearIcon, MinusBoldIcon, "Minus");
export const Power = /* @__PURE__ */ icon(PowerLinearIcon, PowerBoldIcon, "Power");
export const RefreshCw = /* @__PURE__ */ icon(RefreshLinearIcon, RefreshBoldIcon, "RefreshCw");
export const Repeat = /* @__PURE__ */ icon(RepeatLinearIcon, RepeatBoldIcon, "Repeat");
export const RotateCcw = /* @__PURE__ */ icon(RestartLinearIcon, RestartBoldIcon, "RotateCcw");
export const ScrollText = /* @__PURE__ */ icon(DocumentLinearIcon, DocumentBoldIcon, "ScrollText");
export const Search = /* @__PURE__ */ icon(MagnifierLinearIcon, MagnifierBoldIcon, "Search");
export const Send = /* @__PURE__ */ icon(PlaneLinearIcon, PlaneBoldIcon, "Send");
export const Settings = /* @__PURE__ */ icon(SettingsLinearIcon, SettingsBoldIcon, "Settings");
export const Share = /* @__PURE__ */ icon(ShareLinearIcon, ShareBoldIcon, "Share");
export const ShieldCheck = /* @__PURE__ */ icon(ShieldCheckLinearIcon, ShieldCheckBoldIcon, "ShieldCheck");
export const SlidersHorizontal = /* @__PURE__ */ icon(Tuning2LinearIcon, Tuning2BoldIcon, "SlidersHorizontal");
export const Smartphone = /* @__PURE__ */ icon(SmartphoneLinearIcon, SmartphoneBoldIcon, "Smartphone");
export const Sparkle = /* @__PURE__ */ icon(StarShineLinearIcon, StarShineBoldIcon, "Sparkle");
export const Sparkles = /* @__PURE__ */ icon(StarsLinearIcon, StarsBoldIcon, "Sparkles");
export const SquarePen = /* @__PURE__ */ icon(PenNewSquareLinearIcon, PenNewSquareBoldIcon, "SquarePen");
export const SquarePlus = /* @__PURE__ */ icon(AddSquareLinearIcon, AddSquareBoldIcon, "SquarePlus");
export const Glasses = /* @__PURE__ */ icon(GlassesLinearIcon, GlassesBoldIcon, "Glasses");
export const Smile = /* @__PURE__ */ icon(SmileCircleLinearIcon, SmileCircleBoldIcon, "Smile");
export const Crown = /* @__PURE__ */ icon(CrownLinearIcon, CrownBoldIcon, "Crown");
export const Star = /* @__PURE__ */ icon(StarLinearIcon, StarBoldIcon, "Star");
export const StickyNote = /* @__PURE__ */ icon(NotebookMinimalisticLinearIcon, NotebookMinimalisticBoldIcon, "StickyNote");
export const Sun = /* @__PURE__ */ icon(SunLinearIcon, SunBoldIcon, "Sun");
export const Sunrise = /* @__PURE__ */ icon(SunriseLinearIcon, SunriseBoldIcon, "Sunrise");
export const Sunset = /* @__PURE__ */ icon(SunsetLinearIcon, SunsetBoldIcon, "Sunset");
export const Target = /* @__PURE__ */ icon(TargetLinearIcon, TargetBoldIcon, "Target");
export const Trash2 = /* @__PURE__ */ icon(TrashBinTrashLinearIcon, TrashBinTrashBoldIcon, "Trash2");
export const Trees = /* @__PURE__ */ icon(LeafLinearIcon, LeafBoldIcon, "Trees");
export const TrendingUp = /* @__PURE__ */ icon(GraphUpLinearIcon, GraphUpBoldIcon, "TrendingUp");
export const Unplug = /* @__PURE__ */ icon(PlugCircleLinearIcon, PlugCircleBoldIcon, "Unplug");
export const Upload = /* @__PURE__ */ icon(UploadLinearIcon, UploadBoldIcon, "Upload");
export const UserPlus = /* @__PURE__ */ icon(UserPlusLinearIcon, UserPlusBoldIcon, "UserPlus");
export const UserRound = /* @__PURE__ */ icon(UserLinearIcon, UserBoldIcon, "UserRound");
export const Users = /* @__PURE__ */ icon(UsersGroupRoundedLinearIcon, UsersGroupRoundedBoldIcon, "Users");
export const Waves = /* @__PURE__ */ icon(WaterdropsLinearIcon, WaterdropsBoldIcon, "Waves");
export const Wrench = /* @__PURE__ */ icon(SettingsMinimalisticLinearIcon, SettingsMinimalisticBoldIcon, "Wrench");
export const X = /* @__PURE__ */ icon(CloseLinearIcon, CloseBoldIcon, "X");
export const Bookmark = /* @__PURE__ */ icon(BookmarkLinearIcon, BookmarkBoldIcon, "Bookmark");
export const Zap = /* @__PURE__ */ icon(BoltLinearIcon, BoltBoldIcon, "Zap");
export const Copy = /* @__PURE__ */ icon(CopyLinearIcon, CopyBoldIcon, "Copy");
export const GripVertical = /* @__PURE__ */ icon(MenuDotsVerticalLinearIcon, MenuDotsVerticalBoldIcon, "GripVertical");

export const Folder = /* @__PURE__ */ icon(Folder2LinearIcon, Folder2BoldIcon, "Folder");
export const FolderOpen = /* @__PURE__ */ icon(FolderOpenLinearIcon, FolderOpenBoldIcon, "FolderOpen");
export const Video = /* @__PURE__ */ icon(VideocameraLinearIcon, VideocameraBoldIcon, "Video");
export const Heart = /* @__PURE__ */ icon(HeartLinearIcon, HeartBoldIcon, "Heart");
export const Archive = /* @__PURE__ */ icon(InboxArchiveLinearIcon, InboxArchiveBoldIcon, "Archive");
export const Reply = /* @__PURE__ */ icon(ReplyLinearIcon, ReplyBoldIcon, "Reply");
export const History = /* @__PURE__ */ icon(HistoryLinearIcon, HistoryBoldIcon, "History");
export const UsersRound = /* @__PURE__ */ icon(UsersGroupRoundedLinearIcon, UsersGroupRoundedBoldIcon, "UsersRound");
export const Plane = /* @__PURE__ */ icon(SuitcaseLinearIcon, SuitcaseBoldIcon, "Plane");
export const Gift = /* @__PURE__ */ icon(GiftLinearIcon, GiftBoldIcon, "Gift");

export const MoreHorizontal = /* @__PURE__ */ icon(MenuDotsLinearIcon, MenuDotsBoldIcon, "MoreHorizontal");
export const Keyboard = /* @__PURE__ */ icon(KeyboardLinearIcon, KeyboardBoldIcon, "Keyboard");
export const ShoppingBag = /* @__PURE__ */ icon(Bag2LinearIcon, Bag2BoldIcon, "ShoppingBag");
