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
import { forwardRef, type ComponentType, type SVGProps } from "react";
import {
  KeyboardLinearIcon,
  MenuDotsLinearIcon,
  MenuDotsBoldIcon,
  MenuDotsBoldDuotoneIcon,
  KeyboardBoldIcon,
  KeyboardBoldDuotoneIcon,
  Bag2LinearIcon,
  Bag2BoldIcon,
  Bag2BoldDuotoneIcon,
  AddLinearIcon,
  AddBoldIcon,
  AddBoldDuotoneIcon,
  AddSquareLinearIcon,
  AddSquareBoldIcon,
  AddSquareBoldDuotoneIcon,
  AltArrowDownLinearIcon,
  AltArrowDownBoldIcon,
  AltArrowDownBoldDuotoneIcon,
  AltArrowLeftLinearIcon,
  AltArrowLeftBoldIcon,
  AltArrowLeftBoldDuotoneIcon,
  AltArrowRightLinearIcon,
  AltArrowRightBoldIcon,
  AltArrowRightBoldDuotoneIcon,
  ArrowLeftLinearIcon,
  ArrowLeftBoldIcon,
  ArrowLeftBoldDuotoneIcon,
  ArrowRightLinearIcon,
  ArrowRightBoldIcon,
  ArrowRightBoldDuotoneIcon,
  ArrowRightUpLinearIcon,
  ArrowRightUpBoldIcon,
  ArrowRightUpBoldDuotoneIcon,
  ArrowUpLinearIcon,
  ArrowUpBoldIcon,
  ArrowUpBoldDuotoneIcon,
  BellLinearIcon,
  BellBoldIcon,
  BellBoldDuotoneIcon,
  BoltLinearIcon,
  BoltBoldIcon,
  BoltBoldDuotoneIcon,
  Book2LinearIcon,
  Book2BoldIcon,
  Book2BoldDuotoneIcon,
  BugLinearIcon,
  BugBoldIcon,
  BugBoldDuotoneIcon,
  CalendarLinearIcon,
  CalendarBoldIcon,
  CalendarBoldDuotoneIcon,
  CalendarAddLinearIcon,
  CalendarAddBoldIcon,
  CalendarAddBoldDuotoneIcon,
  CalendarDateLinearIcon,
  CalendarDateBoldIcon,
  CalendarDateBoldDuotoneIcon,
  CalendarMarkLinearIcon,
  CalendarMarkBoldIcon,
  CalendarMarkBoldDuotoneIcon,
  CameraLinearIcon,
  CameraBoldIcon,
  CameraBoldDuotoneIcon,
  Chart2LinearIcon,
  Chart2BoldIcon,
  Chart2BoldDuotoneIcon,
  ChatRoundDotsLinearIcon,
  ChatRoundDotsBoldIcon,
  ChatRoundDotsBoldDuotoneIcon,
  ChatRoundLineLinearIcon,
  ChatRoundLineBoldIcon,
  ChatRoundLineBoldDuotoneIcon,
  CheckLinearIcon,
  CheckBoldIcon,
  CheckBoldDuotoneIcon,
  CheckCircleLinearIcon,
  CheckCircleBoldIcon,
  CheckCircleBoldDuotoneIcon,
  CheckReadLinearIcon,
  CheckReadBoldIcon,
  CheckReadBoldDuotoneIcon,
  ChecklistLinearIcon,
  ChecklistBoldIcon,
  ChecklistBoldDuotoneIcon,
  ClipboardLinearIcon,
  ClipboardBoldIcon,
  ClipboardBoldDuotoneIcon,
  ClipboardCheckLinearIcon,
  ClipboardCheckBoldIcon,
  ClipboardCheckBoldDuotoneIcon,
  ClipboardListLinearIcon,
  ClipboardListBoldIcon,
  ClipboardListBoldDuotoneIcon,
  ClockCircleLinearIcon,
  ClockCircleBoldIcon,
  ClockCircleBoldDuotoneIcon,
  CloseLinearIcon,
  CloseBoldIcon,
  CloseBoldDuotoneIcon,
  CloudCheckLinearIcon,
  CloudCheckBoldIcon,
  CloudCheckBoldDuotoneIcon,
  CloudCrossLinearIcon,
  CloudCrossBoldIcon,
  CloudCrossBoldDuotoneIcon,
  ConfettiLinearIcon,
  ConfettiBoldIcon,
  ConfettiBoldDuotoneIcon,
  CursorSquareLinearIcon,
  CursorSquareBoldIcon,
  CursorSquareBoldDuotoneIcon,
  DangerCircleLinearIcon,
  DangerCircleBoldIcon,
  DangerCircleBoldDuotoneIcon,
  DangerTriangleLinearIcon,
  DangerTriangleBoldIcon,
  DangerTriangleBoldDuotoneIcon,
  DocumentLinearIcon,
  DocumentBoldIcon,
  DocumentBoldDuotoneIcon,
  DocumentTextLinearIcon,
  DocumentTextBoldIcon,
  DocumentTextBoldDuotoneIcon,
  DownloadLinearIcon,
  DownloadBoldIcon,
  DownloadBoldDuotoneIcon,
  EyeLinearIcon,
  EyeBoldIcon,
  EyeBoldDuotoneIcon,
  EyeClosedLinearIcon,
  EyeClosedBoldIcon,
  EyeClosedBoldDuotoneIcon,
  FireLinearIcon,
  FireBoldIcon,
  FireBoldDuotoneIcon,
  FlagLinearIcon,
  FlagBoldIcon,
  FlagBoldDuotoneIcon,
  ForbiddenLinearIcon,
  ForbiddenBoldIcon,
  ForbiddenBoldDuotoneIcon,
  GalleryAddLinearIcon,
  GalleryAddBoldIcon,
  GalleryAddBoldDuotoneIcon,
  GraphUpLinearIcon,
  GraphUpBoldIcon,
  GraphUpBoldDuotoneIcon,
  HelpLinearIcon,
  HelpBoldIcon,
  HelpBoldDuotoneIcon,
  InboxLinearIcon,
  InboxBoldIcon,
  InboxBoldDuotoneIcon,
  InfoCircleLinearIcon,
  InfoCircleBoldIcon,
  InfoCircleBoldDuotoneIcon,
  KeyLinearIcon,
  KeyBoldIcon,
  KeyBoldDuotoneIcon,
  LayersLinearIcon,
  LayersBoldIcon,
  LayersBoldDuotoneIcon,
  LeafLinearIcon,
  LeafBoldIcon,
  LeafBoldDuotoneIcon,
  LetterLinearIcon,
  LetterBoldIcon,
  LetterBoldDuotoneIcon,
  LetterUnreadLinearIcon,
  LetterUnreadBoldIcon,
  LetterUnreadBoldDuotoneIcon,
  LightbulbLinearIcon,
  LightbulbBoldIcon,
  LightbulbBoldDuotoneIcon,
  LinkLinearIcon,
  LinkBoldIcon,
  LinkBoldDuotoneIcon,
  LockLinearIcon,
  LockBoldIcon,
  LockBoldDuotoneIcon,
  Logout2LinearIcon,
  Logout2BoldIcon,
  Logout2BoldDuotoneIcon,
  MagnifierLinearIcon,
  MagnifierBoldIcon,
  MagnifierBoldDuotoneIcon,
  MapPointLinearIcon,
  MapPointBoldIcon,
  MapPointBoldDuotoneIcon,
  MicrophoneLinearIcon,
  MicrophoneBoldIcon,
  MicrophoneBoldDuotoneIcon,
  MoonLinearIcon,
  MoonBoldIcon,
  MoonBoldDuotoneIcon,
  NotebookLinearIcon,
  NotebookBoldIcon,
  NotebookBoldDuotoneIcon,
  PaletteLinearIcon,
  PaletteBoldIcon,
  PaletteBoldDuotoneIcon,
  PaperclipLinearIcon,
  PaperclipBoldIcon,
  PaperclipBoldDuotoneIcon,
  PauseLinearIcon,
  PauseBoldIcon,
  PauseBoldDuotoneIcon,
  PenLinearIcon,
  PenBoldIcon,
  PenBoldDuotoneIcon,
  Pen2LinearIcon,
  Pen2BoldIcon,
  Pen2BoldDuotoneIcon,
  PenNewSquareLinearIcon,
  PenNewSquareBoldIcon,
  PenNewSquareBoldDuotoneIcon,
  PinLinearIcon,
  PinBoldIcon,
  PinBoldDuotoneIcon,
  PlaneLinearIcon,
  PlaneBoldIcon,
  PlaneBoldDuotoneIcon,
  PlanetLinearIcon,
  PlanetBoldIcon,
  PlanetBoldDuotoneIcon,
  PlayLinearIcon,
  PlayBoldIcon,
  PlayBoldDuotoneIcon,
  PlayCircleLinearIcon,
  PlayCircleBoldIcon,
  PlayCircleBoldDuotoneIcon,
  PlugCircleLinearIcon,
  PlugCircleBoldIcon,
  PlugCircleBoldDuotoneIcon,
  PowerLinearIcon,
  PowerBoldIcon,
  PowerBoldDuotoneIcon,
  QuestionCircleLinearIcon,
  QuestionCircleBoldIcon,
  QuestionCircleBoldDuotoneIcon,
  RefreshLinearIcon,
  RefreshBoldIcon,
  RefreshBoldDuotoneIcon,
  RepeatLinearIcon,
  RepeatBoldIcon,
  RepeatBoldDuotoneIcon,
  RestartLinearIcon,
  RestartBoldIcon,
  RestartBoldDuotoneIcon,
  SettingsLinearIcon,
  SettingsBoldIcon,
  SettingsBoldDuotoneIcon,
  SettingsMinimalisticLinearIcon,
  SettingsMinimalisticBoldIcon,
  SettingsMinimalisticBoldDuotoneIcon,
  ShareLinearIcon,
  ShareBoldIcon,
  ShareBoldDuotoneIcon,
  ShieldCheckLinearIcon,
  ShieldCheckBoldIcon,
  ShieldCheckBoldDuotoneIcon,
  SmartphoneLinearIcon,
  SmartphoneBoldIcon,
  SmartphoneBoldDuotoneIcon,
  SortVerticalLinearIcon,
  SortVerticalBoldIcon,
  SortVerticalBoldDuotoneIcon,
  SpeakerLinearIcon,
  SpeakerBoldIcon,
  SpeakerBoldDuotoneIcon,
  SquareAcademicCapLinearIcon,
  SquareAcademicCapBoldIcon,
  SquareAcademicCapBoldDuotoneIcon,
  SquareTopUpLinearIcon,
  SquareTopUpBoldIcon,
  SquareTopUpBoldDuotoneIcon,
  StarLinearIcon,
  StarBoldIcon,
  StarBoldDuotoneIcon,
  StarShineLinearIcon,
  StarShineBoldIcon,
  StarShineBoldDuotoneIcon,
  StarsLinearIcon,
  StarsBoldIcon,
  StarsBoldDuotoneIcon,
  SunLinearIcon,
  SunBoldIcon,
  SunBoldDuotoneIcon,
  SunriseLinearIcon,
  SunriseBoldIcon,
  SunriseBoldDuotoneIcon,
  SunsetLinearIcon,
  SunsetBoldIcon,
  SunsetBoldDuotoneIcon,
  TargetLinearIcon,
  TargetBoldIcon,
  TargetBoldDuotoneIcon,
  TestTubeLinearIcon,
  TestTubeBoldIcon,
  TestTubeBoldDuotoneIcon,
  TextFieldLinearIcon,
  TextFieldBoldIcon,
  TextFieldBoldDuotoneIcon,
  TrashBinTrashLinearIcon,
  TrashBinTrashBoldIcon,
  TrashBinTrashBoldDuotoneIcon,
  Tuning2LinearIcon,
  Tuning2BoldIcon,
  Tuning2BoldDuotoneIcon,
  UndoLeftRoundLinearIcon,
  UndoLeftRoundBoldIcon,
  UndoLeftRoundBoldDuotoneIcon,
  UploadLinearIcon,
  UploadBoldIcon,
  UploadBoldDuotoneIcon,
  UserLinearIcon,
  UserBoldIcon,
  UserBoldDuotoneIcon,
  UserPlusLinearIcon,
  UserPlusBoldIcon,
  UserPlusBoldDuotoneIcon,
  UsersGroupRoundedLinearIcon,
  UsersGroupRoundedBoldIcon,
  UsersGroupRoundedBoldDuotoneIcon,
  WalkingLinearIcon,
  WalkingBoldIcon,
  WalkingBoldDuotoneIcon,
  WaterdropsLinearIcon,
  WaterdropsBoldIcon,
  WaterdropsBoldDuotoneIcon,
  Widget2LinearIcon,
  Widget2BoldIcon,
  Widget2BoldDuotoneIcon,
  Widget4LinearIcon,
  Widget4BoldIcon,
  Widget4BoldDuotoneIcon,
  CopyLinearIcon,
  CopyBoldIcon,
  CopyBoldDuotoneIcon,
  MenuDotsVerticalLinearIcon,
  MenuDotsVerticalBoldIcon,
  MenuDotsVerticalBoldDuotoneIcon,
  Folder2LinearIcon,
  Folder2BoldIcon,
  Folder2BoldDuotoneIcon,
  FolderOpenLinearIcon,
  FolderOpenBoldIcon,
  FolderOpenBoldDuotoneIcon,
  VideocameraLinearIcon,
  VideocameraBoldIcon,
  VideocameraBoldDuotoneIcon,
  HeartLinearIcon,
  HeartBoldIcon,
  HeartBoldDuotoneIcon,
  InboxArchiveLinearIcon,
  InboxArchiveBoldIcon,
  InboxArchiveBoldDuotoneIcon,
  ReplyLinearIcon,
  ReplyBoldIcon,
  ReplyBoldDuotoneIcon,
  HistoryLinearIcon,
  HistoryBoldIcon,
  HistoryBoldDuotoneIcon,
  SuitcaseLinearIcon,
  SuitcaseBoldIcon,
  SuitcaseBoldDuotoneIcon,
  GiftLinearIcon,
  GiftBoldIcon,
  GiftBoldDuotoneIcon,
  NotebookMinimalisticLinearIcon,
  NotebookMinimalisticBoldIcon,
  NotebookMinimalisticBoldDuotoneIcon,
  ArrowDownLinearIcon,
  ArrowDownBoldIcon,
  ArrowDownBoldDuotoneIcon,
  BookmarkLinearIcon,
  BookmarkBoldIcon,
  BookmarkBoldDuotoneIcon,
  CrownLinearIcon,
  CrownBoldIcon,
  CrownBoldDuotoneIcon,
} from "@solar-icons/react";

export type IconWeight = "linear" | "bold" | "duotone";

export type LucideProps = Omit<SVGProps<SVGSVGElement>, "ref"> & {
  size?: number | string;
  strokeWidth?: number | string;
  absoluteStrokeWidth?: boolean;
  weight?: IconWeight;
};

type SolarIcon = ComponentType<Omit<SVGProps<SVGSVGElement>, "ref" | "color"> & { size?: number | string; strokeWidth?: number | string; ref?: React.Ref<SVGSVGElement> }>;

function icon(linear: SolarIcon, bold: SolarIcon, duotone: SolarIcon, name: string) {
  const Wrapped = forwardRef<SVGSVGElement, LucideProps>(function Icon({ strokeWidth, fill, weight, size, ...props }, ref) {
    const { absoluteStrokeWidth, ...rest } = props;
    void absoluteStrokeWidth;
    const w: IconWeight = weight ?? (fill && fill !== "none" ? "bold" : "linear");
    const Base = w === "bold" ? bold : w === "duotone" ? duotone : linear;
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

export const AlertCircle = icon(DangerCircleLinearIcon, DangerCircleBoldIcon, DangerCircleBoldDuotoneIcon, "AlertCircle");
export const AlertTriangle = icon(DangerTriangleLinearIcon, DangerTriangleBoldIcon, DangerTriangleBoldDuotoneIcon, "AlertTriangle");
export const AlignLeft = icon(TextFieldLinearIcon, TextFieldBoldIcon, TextFieldBoldDuotoneIcon, "AlignLeft");
export const Apple = icon(SmartphoneLinearIcon, SmartphoneBoldIcon, SmartphoneBoldDuotoneIcon, "Apple");
export const ArrowLeft = icon(ArrowLeftLinearIcon, ArrowLeftBoldIcon, ArrowLeftBoldDuotoneIcon, "ArrowLeft");
export const ArrowRight = icon(ArrowRightLinearIcon, ArrowRightBoldIcon, ArrowRightBoldDuotoneIcon, "ArrowRight");
export const ArrowUp = icon(ArrowUpLinearIcon, ArrowUpBoldIcon, ArrowUpBoldDuotoneIcon, "ArrowUp");
export const ArrowDown = icon(ArrowDownLinearIcon, ArrowDownBoldIcon, ArrowDownBoldDuotoneIcon, "ArrowDown");
export const ArrowUpRight = icon(ArrowRightUpLinearIcon, ArrowRightUpBoldIcon, ArrowRightUpBoldDuotoneIcon, "ArrowUpRight");
export const Ban = icon(ForbiddenLinearIcon, ForbiddenBoldIcon, ForbiddenBoldDuotoneIcon, "Ban");
export const BarChart3 = icon(Chart2LinearIcon, Chart2BoldIcon, Chart2BoldDuotoneIcon, "BarChart3");
export const Bell = icon(BellLinearIcon, BellBoldIcon, BellBoldDuotoneIcon, "Bell");
export const BellRing = icon(BellLinearIcon, BellBoldIcon, BellBoldDuotoneIcon, "BellRing");
export const BookOpen = icon(Book2LinearIcon, Book2BoldIcon, Book2BoldDuotoneIcon, "BookOpen");
export const Bug = icon(BugLinearIcon, BugBoldIcon, BugBoldDuotoneIcon, "Bug");
export const CalendarClock = icon(CalendarMarkLinearIcon, CalendarMarkBoldIcon, CalendarMarkBoldDuotoneIcon, "CalendarClock");
export const CalendarDays = icon(CalendarLinearIcon, CalendarBoldIcon, CalendarBoldDuotoneIcon, "CalendarDays");
export const CalendarPlus = icon(CalendarAddLinearIcon, CalendarAddBoldIcon, CalendarAddBoldDuotoneIcon, "CalendarPlus");
export const CalendarRange = icon(CalendarDateLinearIcon, CalendarDateBoldIcon, CalendarDateBoldDuotoneIcon, "CalendarRange");
export const Camera = icon(CameraLinearIcon, CameraBoldIcon, CameraBoldDuotoneIcon, "Camera");
export const Check = icon(CheckLinearIcon, CheckBoldIcon, CheckBoldDuotoneIcon, "Check");
export const CheckCheck = icon(CheckReadLinearIcon, CheckReadBoldIcon, CheckReadBoldDuotoneIcon, "CheckCheck");
export const CheckCircle2 = icon(CheckCircleLinearIcon, CheckCircleBoldIcon, CheckCircleBoldDuotoneIcon, "CheckCircle2");
export const ChevronDown = icon(AltArrowDownLinearIcon, AltArrowDownBoldIcon, AltArrowDownBoldDuotoneIcon, "ChevronDown");
export const ChevronLeft = icon(AltArrowLeftLinearIcon, AltArrowLeftBoldIcon, AltArrowLeftBoldDuotoneIcon, "ChevronLeft");
export const ChevronRight = icon(AltArrowRightLinearIcon, AltArrowRightBoldIcon, AltArrowRightBoldDuotoneIcon, "ChevronRight");
export const ChevronsUpDown = icon(SortVerticalLinearIcon, SortVerticalBoldIcon, SortVerticalBoldDuotoneIcon, "ChevronsUpDown");
export const CircleCheckBig = icon(CheckCircleLinearIcon, CheckCircleBoldIcon, CheckCircleBoldDuotoneIcon, "CircleCheckBig");
export const ClipboardCheck = icon(ClipboardCheckLinearIcon, ClipboardCheckBoldIcon, ClipboardCheckBoldDuotoneIcon, "ClipboardCheck");
export const ClipboardList = icon(ClipboardListLinearIcon, ClipboardListBoldIcon, ClipboardListBoldDuotoneIcon, "ClipboardList");
export const ClipboardPaste = icon(ClipboardLinearIcon, ClipboardBoldIcon, ClipboardBoldDuotoneIcon, "ClipboardPaste");
export const Clock = icon(ClockCircleLinearIcon, ClockCircleBoldIcon, ClockCircleBoldDuotoneIcon, "Clock");
export const CloudCheck = icon(CloudCheckLinearIcon, CloudCheckBoldIcon, CloudCheckBoldDuotoneIcon, "CloudCheck");
export const CloudOff = icon(CloudCrossLinearIcon, CloudCrossBoldIcon, CloudCrossBoldDuotoneIcon, "CloudOff");
export const CornerDownLeft = icon(UndoLeftRoundLinearIcon, UndoLeftRoundBoldIcon, UndoLeftRoundBoldDuotoneIcon, "CornerDownLeft");
export const Download = icon(DownloadLinearIcon, DownloadBoldIcon, DownloadBoldDuotoneIcon, "Download");
export const ExternalLink = icon(SquareTopUpLinearIcon, SquareTopUpBoldIcon, SquareTopUpBoldDuotoneIcon, "ExternalLink");
export const Eye = icon(EyeLinearIcon, EyeBoldIcon, EyeBoldDuotoneIcon, "Eye");
export const EyeOff = icon(EyeClosedLinearIcon, EyeClosedBoldIcon, EyeClosedBoldDuotoneIcon, "EyeOff");
export const FileSignature = icon(Pen2LinearIcon, Pen2BoldIcon, Pen2BoldDuotoneIcon, "FileSignature");
export const FileText = icon(DocumentTextLinearIcon, DocumentTextBoldIcon, DocumentTextBoldDuotoneIcon, "FileText");
export const Flag = icon(FlagLinearIcon, FlagBoldIcon, FlagBoldDuotoneIcon, "Flag");
export const Flame = icon(FireLinearIcon, FireBoldIcon, FireBoldDuotoneIcon, "Flame");
export const FlaskConical = icon(TestTubeLinearIcon, TestTubeBoldIcon, TestTubeBoldDuotoneIcon, "FlaskConical");
export const Flower2 = icon(LeafLinearIcon, LeafBoldIcon, LeafBoldDuotoneIcon, "Flower2");
export const Footprints = icon(WalkingLinearIcon, WalkingBoldIcon, WalkingBoldDuotoneIcon, "Footprints");
export const GraduationCap = icon(SquareAcademicCapLinearIcon, SquareAcademicCapBoldIcon, SquareAcademicCapBoldDuotoneIcon, "GraduationCap");
export const HelpCircle = icon(QuestionCircleLinearIcon, QuestionCircleBoldIcon, QuestionCircleBoldDuotoneIcon, "HelpCircle");
export const ImagePlus = icon(GalleryAddLinearIcon, GalleryAddBoldIcon, GalleryAddBoldDuotoneIcon, "ImagePlus");
export const Inbox = icon(InboxLinearIcon, InboxBoldIcon, InboxBoldDuotoneIcon, "Inbox");
export const Info = icon(InfoCircleLinearIcon, InfoCircleBoldIcon, InfoCircleBoldDuotoneIcon, "Info");
export const KeyRound = icon(KeyLinearIcon, KeyBoldIcon, KeyBoldDuotoneIcon, "KeyRound");
export const Layers = icon(LayersLinearIcon, LayersBoldIcon, LayersBoldDuotoneIcon, "Layers");
export const LayoutDashboard = icon(Widget2LinearIcon, Widget2BoldIcon, Widget2BoldDuotoneIcon, "LayoutDashboard");
export const LayoutGrid = icon(Widget4LinearIcon, Widget4BoldIcon, Widget4BoldDuotoneIcon, "LayoutGrid");
export const LifeBuoy = icon(HelpLinearIcon, HelpBoldIcon, HelpBoldDuotoneIcon, "LifeBuoy");
export const Lightbulb = icon(LightbulbLinearIcon, LightbulbBoldIcon, LightbulbBoldDuotoneIcon, "Lightbulb");
export const Link2 = icon(LinkLinearIcon, LinkBoldIcon, LinkBoldDuotoneIcon, "Link2");
export const ListChecks = icon(ChecklistLinearIcon, ChecklistBoldIcon, ChecklistBoldDuotoneIcon, "ListChecks");
export const ListPlus = icon(AddSquareLinearIcon, AddSquareBoldIcon, AddSquareBoldDuotoneIcon, "ListPlus");
export const Loader2 = icon(RestartLinearIcon, RestartBoldIcon, RestartBoldDuotoneIcon, "Loader2");
export const Lock = icon(LockLinearIcon, LockBoldIcon, LockBoldDuotoneIcon, "Lock");
export const LogOut = icon(Logout2LinearIcon, Logout2BoldIcon, Logout2BoldDuotoneIcon, "LogOut");
export const Mail = icon(LetterLinearIcon, LetterBoldIcon, LetterBoldDuotoneIcon, "Mail");
export const MailWarning = icon(LetterUnreadLinearIcon, LetterUnreadBoldIcon, LetterUnreadBoldDuotoneIcon, "MailWarning");
export const MapPin = icon(MapPointLinearIcon, MapPointBoldIcon, MapPointBoldDuotoneIcon, "MapPin");
export const Megaphone = icon(SpeakerLinearIcon, SpeakerBoldIcon, SpeakerBoldDuotoneIcon, "Megaphone");
export const MessageSquare = icon(ChatRoundLineLinearIcon, ChatRoundLineBoldIcon, ChatRoundLineBoldDuotoneIcon, "MessageSquare");
export const MessagesSquare = icon(ChatRoundDotsLinearIcon, ChatRoundDotsBoldIcon, ChatRoundDotsBoldDuotoneIcon, "MessagesSquare");
export const Mic = icon(MicrophoneLinearIcon, MicrophoneBoldIcon, MicrophoneBoldDuotoneIcon, "Mic");
export const Moon = icon(MoonLinearIcon, MoonBoldIcon, MoonBoldDuotoneIcon, "Moon");
export const MousePointerClick = icon(CursorSquareLinearIcon, CursorSquareBoldIcon, CursorSquareBoldDuotoneIcon, "MousePointerClick");
export const NotebookPen = icon(NotebookLinearIcon, NotebookBoldIcon, NotebookBoldDuotoneIcon, "NotebookPen");
export const Orbit = icon(PlanetLinearIcon, PlanetBoldIcon, PlanetBoldDuotoneIcon, "Orbit");
export const Palette = icon(PaletteLinearIcon, PaletteBoldIcon, PaletteBoldDuotoneIcon, "Palette");
export const Palmtree = icon(LeafLinearIcon, LeafBoldIcon, LeafBoldDuotoneIcon, "Palmtree");
export const Paperclip = icon(PaperclipLinearIcon, PaperclipBoldIcon, PaperclipBoldDuotoneIcon, "Paperclip");
export const PartyPopper = icon(ConfettiLinearIcon, ConfettiBoldIcon, ConfettiBoldDuotoneIcon, "PartyPopper");
export const Pause = icon(PauseLinearIcon, PauseBoldIcon, PauseBoldDuotoneIcon, "Pause");
export const PenLine = icon(PenLinearIcon, PenBoldIcon, PenBoldDuotoneIcon, "PenLine");
export const Pencil = icon(Pen2LinearIcon, Pen2BoldIcon, Pen2BoldDuotoneIcon, "Pencil");
export const Pin = icon(PinLinearIcon, PinBoldIcon, PinBoldDuotoneIcon, "Pin");
export const Play = icon(PlayLinearIcon, PlayBoldIcon, PlayBoldDuotoneIcon, "Play");
export const PlayCircle = icon(PlayCircleLinearIcon, PlayCircleBoldIcon, PlayCircleBoldDuotoneIcon, "PlayCircle");
export const Plug = icon(PlugCircleLinearIcon, PlugCircleBoldIcon, PlugCircleBoldDuotoneIcon, "Plug");
export const Plus = icon(AddLinearIcon, AddBoldIcon, AddBoldDuotoneIcon, "Plus");
export const Power = icon(PowerLinearIcon, PowerBoldIcon, PowerBoldDuotoneIcon, "Power");
export const RefreshCw = icon(RefreshLinearIcon, RefreshBoldIcon, RefreshBoldDuotoneIcon, "RefreshCw");
export const Repeat = icon(RepeatLinearIcon, RepeatBoldIcon, RepeatBoldDuotoneIcon, "Repeat");
export const RotateCcw = icon(RestartLinearIcon, RestartBoldIcon, RestartBoldDuotoneIcon, "RotateCcw");
export const ScrollText = icon(DocumentLinearIcon, DocumentBoldIcon, DocumentBoldDuotoneIcon, "ScrollText");
export const Search = icon(MagnifierLinearIcon, MagnifierBoldIcon, MagnifierBoldDuotoneIcon, "Search");
export const Send = icon(PlaneLinearIcon, PlaneBoldIcon, PlaneBoldDuotoneIcon, "Send");
export const Settings = icon(SettingsLinearIcon, SettingsBoldIcon, SettingsBoldDuotoneIcon, "Settings");
export const Share = icon(ShareLinearIcon, ShareBoldIcon, ShareBoldDuotoneIcon, "Share");
export const ShieldCheck = icon(ShieldCheckLinearIcon, ShieldCheckBoldIcon, ShieldCheckBoldDuotoneIcon, "ShieldCheck");
export const SlidersHorizontal = icon(Tuning2LinearIcon, Tuning2BoldIcon, Tuning2BoldDuotoneIcon, "SlidersHorizontal");
export const Smartphone = icon(SmartphoneLinearIcon, SmartphoneBoldIcon, SmartphoneBoldDuotoneIcon, "Smartphone");
export const Sparkle = icon(StarShineLinearIcon, StarShineBoldIcon, StarShineBoldDuotoneIcon, "Sparkle");
export const Sparkles = icon(StarsLinearIcon, StarsBoldIcon, StarsBoldDuotoneIcon, "Sparkles");
export const SquarePen = icon(PenNewSquareLinearIcon, PenNewSquareBoldIcon, PenNewSquareBoldDuotoneIcon, "SquarePen");
export const SquarePlus = icon(AddSquareLinearIcon, AddSquareBoldIcon, AddSquareBoldDuotoneIcon, "SquarePlus");
export const Crown = icon(CrownLinearIcon, CrownBoldIcon, CrownBoldDuotoneIcon, "Crown");
export const Star = icon(StarLinearIcon, StarBoldIcon, StarBoldDuotoneIcon, "Star");
export const StickyNote = icon(NotebookMinimalisticLinearIcon, NotebookMinimalisticBoldIcon, NotebookMinimalisticBoldDuotoneIcon, "StickyNote");
export const Sun = icon(SunLinearIcon, SunBoldIcon, SunBoldDuotoneIcon, "Sun");
export const Sunrise = icon(SunriseLinearIcon, SunriseBoldIcon, SunriseBoldDuotoneIcon, "Sunrise");
export const Sunset = icon(SunsetLinearIcon, SunsetBoldIcon, SunsetBoldDuotoneIcon, "Sunset");
export const Target = icon(TargetLinearIcon, TargetBoldIcon, TargetBoldDuotoneIcon, "Target");
export const Trash2 = icon(TrashBinTrashLinearIcon, TrashBinTrashBoldIcon, TrashBinTrashBoldDuotoneIcon, "Trash2");
export const Trees = icon(LeafLinearIcon, LeafBoldIcon, LeafBoldDuotoneIcon, "Trees");
export const TrendingUp = icon(GraphUpLinearIcon, GraphUpBoldIcon, GraphUpBoldDuotoneIcon, "TrendingUp");
export const Unplug = icon(PlugCircleLinearIcon, PlugCircleBoldIcon, PlugCircleBoldDuotoneIcon, "Unplug");
export const Upload = icon(UploadLinearIcon, UploadBoldIcon, UploadBoldDuotoneIcon, "Upload");
export const UserPlus = icon(UserPlusLinearIcon, UserPlusBoldIcon, UserPlusBoldDuotoneIcon, "UserPlus");
export const UserRound = icon(UserLinearIcon, UserBoldIcon, UserBoldDuotoneIcon, "UserRound");
export const Users = icon(UsersGroupRoundedLinearIcon, UsersGroupRoundedBoldIcon, UsersGroupRoundedBoldDuotoneIcon, "Users");
export const Waves = icon(WaterdropsLinearIcon, WaterdropsBoldIcon, WaterdropsBoldDuotoneIcon, "Waves");
export const Wrench = icon(SettingsMinimalisticLinearIcon, SettingsMinimalisticBoldIcon, SettingsMinimalisticBoldDuotoneIcon, "Wrench");
export const X = icon(CloseLinearIcon, CloseBoldIcon, CloseBoldDuotoneIcon, "X");
export const Bookmark = icon(BookmarkLinearIcon, BookmarkBoldIcon, BookmarkBoldDuotoneIcon, "Bookmark");
export const Zap = icon(BoltLinearIcon, BoltBoldIcon, BoltBoldDuotoneIcon, "Zap");
export const Copy = icon(CopyLinearIcon, CopyBoldIcon, CopyBoldDuotoneIcon, "Copy");
export const GripVertical = icon(MenuDotsVerticalLinearIcon, MenuDotsVerticalBoldIcon, MenuDotsVerticalBoldDuotoneIcon, "GripVertical");

export const Folder = icon(Folder2LinearIcon, Folder2BoldIcon, Folder2BoldDuotoneIcon, "Folder");
export const FolderOpen = icon(FolderOpenLinearIcon, FolderOpenBoldIcon, FolderOpenBoldDuotoneIcon, "FolderOpen");
export const Video = icon(VideocameraLinearIcon, VideocameraBoldIcon, VideocameraBoldDuotoneIcon, "Video");
export const Heart = icon(HeartLinearIcon, HeartBoldIcon, HeartBoldDuotoneIcon, "Heart");
export const Archive = icon(InboxArchiveLinearIcon, InboxArchiveBoldIcon, InboxArchiveBoldDuotoneIcon, "Archive");
export const Reply = icon(ReplyLinearIcon, ReplyBoldIcon, ReplyBoldDuotoneIcon, "Reply");
export const History = icon(HistoryLinearIcon, HistoryBoldIcon, HistoryBoldDuotoneIcon, "History");
export const UsersRound = icon(UsersGroupRoundedLinearIcon, UsersGroupRoundedBoldIcon, UsersGroupRoundedBoldDuotoneIcon, "UsersRound");
export const Plane = icon(SuitcaseLinearIcon, SuitcaseBoldIcon, SuitcaseBoldDuotoneIcon, "Plane");
export const Gift = icon(GiftLinearIcon, GiftBoldIcon, GiftBoldDuotoneIcon, "Gift");

export const MoreHorizontal = icon(MenuDotsLinearIcon, MenuDotsBoldIcon, MenuDotsBoldDuotoneIcon, "MoreHorizontal");
export const Keyboard = icon(KeyboardLinearIcon, KeyboardBoldIcon, KeyboardBoldDuotoneIcon, "Keyboard");
export const ShoppingBag = icon(Bag2LinearIcon, Bag2BoldIcon, Bag2BoldDuotoneIcon, "ShoppingBag");
