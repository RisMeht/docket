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
  MinusLinearIcon,
  MinusBoldIcon,
  MinusBoldDuotoneIcon,
  AddSquareLinearIcon,
  AddSquareBoldIcon,
  AddSquareBoldDuotoneIcon,
  AltArrowDownLinearIcon,
  AltArrowDownBoldIcon,
  AltArrowDownBoldDuotoneIcon,
  AltArrowLeftLinearIcon,
  SidebarMinimalisticLinearIcon,
  SidebarMinimalisticBoldIcon,
  SidebarMinimalisticBoldDuotoneIcon,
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
  GlassesLinearIcon,
  GlassesBoldIcon,
  GlassesBoldDuotoneIcon,
  SmileCircleLinearIcon,
  SmileCircleBoldIcon,
  SmileCircleBoldDuotoneIcon,
  MaximizeSquareMinimalisticLinearIcon,
  MaximizeSquareMinimalisticBoldIcon,
  MaximizeSquareMinimalisticBoldDuotoneIcon,
  MinimizeSquareMinimalisticLinearIcon,
  MinimizeSquareMinimalisticBoldIcon,
  MinimizeSquareMinimalisticBoldDuotoneIcon,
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

export const AlertCircle = /* @__PURE__ */ icon(DangerCircleLinearIcon, DangerCircleBoldIcon, DangerCircleBoldDuotoneIcon, "AlertCircle");
export const AlertTriangle = /* @__PURE__ */ icon(DangerTriangleLinearIcon, DangerTriangleBoldIcon, DangerTriangleBoldDuotoneIcon, "AlertTriangle");
export const AlignLeft = /* @__PURE__ */ icon(TextFieldLinearIcon, TextFieldBoldIcon, TextFieldBoldDuotoneIcon, "AlignLeft");
export const Apple = /* @__PURE__ */ icon(SmartphoneLinearIcon, SmartphoneBoldIcon, SmartphoneBoldDuotoneIcon, "Apple");
export const ArrowLeft = /* @__PURE__ */ icon(ArrowLeftLinearIcon, ArrowLeftBoldIcon, ArrowLeftBoldDuotoneIcon, "ArrowLeft");
export const ArrowRight = /* @__PURE__ */ icon(ArrowRightLinearIcon, ArrowRightBoldIcon, ArrowRightBoldDuotoneIcon, "ArrowRight");
export const ArrowUp = /* @__PURE__ */ icon(ArrowUpLinearIcon, ArrowUpBoldIcon, ArrowUpBoldDuotoneIcon, "ArrowUp");
export const ArrowDown = /* @__PURE__ */ icon(ArrowDownLinearIcon, ArrowDownBoldIcon, ArrowDownBoldDuotoneIcon, "ArrowDown");
export const ArrowUpRight = /* @__PURE__ */ icon(ArrowRightUpLinearIcon, ArrowRightUpBoldIcon, ArrowRightUpBoldDuotoneIcon, "ArrowUpRight");
export const Ban = /* @__PURE__ */ icon(ForbiddenLinearIcon, ForbiddenBoldIcon, ForbiddenBoldDuotoneIcon, "Ban");
export const BarChart3 = /* @__PURE__ */ icon(Chart2LinearIcon, Chart2BoldIcon, Chart2BoldDuotoneIcon, "BarChart3");
export const Bell = /* @__PURE__ */ icon(BellLinearIcon, BellBoldIcon, BellBoldDuotoneIcon, "Bell");
export const BellRing = /* @__PURE__ */ icon(BellLinearIcon, BellBoldIcon, BellBoldDuotoneIcon, "BellRing");
export const BookOpen = /* @__PURE__ */ icon(Book2LinearIcon, Book2BoldIcon, Book2BoldDuotoneIcon, "BookOpen");
export const Maximize = /* @__PURE__ */ icon(MaximizeSquareMinimalisticLinearIcon, MaximizeSquareMinimalisticBoldIcon, MaximizeSquareMinimalisticBoldDuotoneIcon, "Maximize");
export const Minimize = /* @__PURE__ */ icon(MinimizeSquareMinimalisticLinearIcon, MinimizeSquareMinimalisticBoldIcon, MinimizeSquareMinimalisticBoldDuotoneIcon, "Minimize");
export const Bug = /* @__PURE__ */ icon(BugLinearIcon, BugBoldIcon, BugBoldDuotoneIcon, "Bug");
export const CalendarClock = /* @__PURE__ */ icon(CalendarMarkLinearIcon, CalendarMarkBoldIcon, CalendarMarkBoldDuotoneIcon, "CalendarClock");
export const CalendarDays = /* @__PURE__ */ icon(CalendarLinearIcon, CalendarBoldIcon, CalendarBoldDuotoneIcon, "CalendarDays");
export const CalendarPlus = /* @__PURE__ */ icon(CalendarAddLinearIcon, CalendarAddBoldIcon, CalendarAddBoldDuotoneIcon, "CalendarPlus");
export const CalendarRange = /* @__PURE__ */ icon(CalendarDateLinearIcon, CalendarDateBoldIcon, CalendarDateBoldDuotoneIcon, "CalendarRange");
export const Camera = /* @__PURE__ */ icon(CameraLinearIcon, CameraBoldIcon, CameraBoldDuotoneIcon, "Camera");
export const Check = /* @__PURE__ */ icon(CheckLinearIcon, CheckBoldIcon, CheckBoldDuotoneIcon, "Check");
export const CheckCheck = /* @__PURE__ */ icon(CheckReadLinearIcon, CheckReadBoldIcon, CheckReadBoldDuotoneIcon, "CheckCheck");
export const CheckCircle2 = /* @__PURE__ */ icon(CheckCircleLinearIcon, CheckCircleBoldIcon, CheckCircleBoldDuotoneIcon, "CheckCircle2");
export const ChevronDown = /* @__PURE__ */ icon(AltArrowDownLinearIcon, AltArrowDownBoldIcon, AltArrowDownBoldDuotoneIcon, "ChevronDown");
export const ChevronLeft = /* @__PURE__ */ icon(AltArrowLeftLinearIcon, AltArrowLeftBoldIcon, AltArrowLeftBoldDuotoneIcon, "ChevronLeft");
export const SidebarIcon = /* @__PURE__ */ icon(SidebarMinimalisticLinearIcon, SidebarMinimalisticBoldIcon, SidebarMinimalisticBoldDuotoneIcon, "SidebarIcon");
export const ChevronRight = /* @__PURE__ */ icon(AltArrowRightLinearIcon, AltArrowRightBoldIcon, AltArrowRightBoldDuotoneIcon, "ChevronRight");
export const ChevronsUpDown = /* @__PURE__ */ icon(SortVerticalLinearIcon, SortVerticalBoldIcon, SortVerticalBoldDuotoneIcon, "ChevronsUpDown");
export const CircleCheckBig = /* @__PURE__ */ icon(CheckCircleLinearIcon, CheckCircleBoldIcon, CheckCircleBoldDuotoneIcon, "CircleCheckBig");
export const ClipboardCheck = /* @__PURE__ */ icon(ClipboardCheckLinearIcon, ClipboardCheckBoldIcon, ClipboardCheckBoldDuotoneIcon, "ClipboardCheck");
export const ClipboardList = /* @__PURE__ */ icon(ClipboardListLinearIcon, ClipboardListBoldIcon, ClipboardListBoldDuotoneIcon, "ClipboardList");
export const ClipboardPaste = /* @__PURE__ */ icon(ClipboardLinearIcon, ClipboardBoldIcon, ClipboardBoldDuotoneIcon, "ClipboardPaste");
export const Clock = /* @__PURE__ */ icon(ClockCircleLinearIcon, ClockCircleBoldIcon, ClockCircleBoldDuotoneIcon, "Clock");
export const CloudCheck = /* @__PURE__ */ icon(CloudCheckLinearIcon, CloudCheckBoldIcon, CloudCheckBoldDuotoneIcon, "CloudCheck");
export const CloudOff = /* @__PURE__ */ icon(CloudCrossLinearIcon, CloudCrossBoldIcon, CloudCrossBoldDuotoneIcon, "CloudOff");
export const CornerDownLeft = /* @__PURE__ */ icon(UndoLeftRoundLinearIcon, UndoLeftRoundBoldIcon, UndoLeftRoundBoldDuotoneIcon, "CornerDownLeft");
export const Download = /* @__PURE__ */ icon(DownloadLinearIcon, DownloadBoldIcon, DownloadBoldDuotoneIcon, "Download");
export const ExternalLink = /* @__PURE__ */ icon(SquareTopUpLinearIcon, SquareTopUpBoldIcon, SquareTopUpBoldDuotoneIcon, "ExternalLink");
export const Eye = /* @__PURE__ */ icon(EyeLinearIcon, EyeBoldIcon, EyeBoldDuotoneIcon, "Eye");
export const EyeOff = /* @__PURE__ */ icon(EyeClosedLinearIcon, EyeClosedBoldIcon, EyeClosedBoldDuotoneIcon, "EyeOff");
export const FileSignature = /* @__PURE__ */ icon(Pen2LinearIcon, Pen2BoldIcon, Pen2BoldDuotoneIcon, "FileSignature");
export const FileText = /* @__PURE__ */ icon(DocumentTextLinearIcon, DocumentTextBoldIcon, DocumentTextBoldDuotoneIcon, "FileText");
export const Flag = /* @__PURE__ */ icon(FlagLinearIcon, FlagBoldIcon, FlagBoldDuotoneIcon, "Flag");
export const Flame = /* @__PURE__ */ icon(FireLinearIcon, FireBoldIcon, FireBoldDuotoneIcon, "Flame");
export const FlaskConical = /* @__PURE__ */ icon(TestTubeLinearIcon, TestTubeBoldIcon, TestTubeBoldDuotoneIcon, "FlaskConical");
export const Flower2 = /* @__PURE__ */ icon(LeafLinearIcon, LeafBoldIcon, LeafBoldDuotoneIcon, "Flower2");
export const Footprints = /* @__PURE__ */ icon(WalkingLinearIcon, WalkingBoldIcon, WalkingBoldDuotoneIcon, "Footprints");
export const GraduationCap = /* @__PURE__ */ icon(SquareAcademicCapLinearIcon, SquareAcademicCapBoldIcon, SquareAcademicCapBoldDuotoneIcon, "GraduationCap");
export const HelpCircle = /* @__PURE__ */ icon(QuestionCircleLinearIcon, QuestionCircleBoldIcon, QuestionCircleBoldDuotoneIcon, "HelpCircle");
export const ImagePlus = /* @__PURE__ */ icon(GalleryAddLinearIcon, GalleryAddBoldIcon, GalleryAddBoldDuotoneIcon, "ImagePlus");
export const Inbox = /* @__PURE__ */ icon(InboxLinearIcon, InboxBoldIcon, InboxBoldDuotoneIcon, "Inbox");
export const Info = /* @__PURE__ */ icon(InfoCircleLinearIcon, InfoCircleBoldIcon, InfoCircleBoldDuotoneIcon, "Info");
export const KeyRound = /* @__PURE__ */ icon(KeyLinearIcon, KeyBoldIcon, KeyBoldDuotoneIcon, "KeyRound");
export const Layers = /* @__PURE__ */ icon(LayersLinearIcon, LayersBoldIcon, LayersBoldDuotoneIcon, "Layers");
export const LayoutDashboard = /* @__PURE__ */ icon(Widget2LinearIcon, Widget2BoldIcon, Widget2BoldDuotoneIcon, "LayoutDashboard");
export const LayoutGrid = /* @__PURE__ */ icon(Widget4LinearIcon, Widget4BoldIcon, Widget4BoldDuotoneIcon, "LayoutGrid");
export const LifeBuoy = /* @__PURE__ */ icon(HelpLinearIcon, HelpBoldIcon, HelpBoldDuotoneIcon, "LifeBuoy");
export const Lightbulb = /* @__PURE__ */ icon(LightbulbLinearIcon, LightbulbBoldIcon, LightbulbBoldDuotoneIcon, "Lightbulb");
export const Link2 = /* @__PURE__ */ icon(LinkLinearIcon, LinkBoldIcon, LinkBoldDuotoneIcon, "Link2");
export const ListChecks = /* @__PURE__ */ icon(ChecklistLinearIcon, ChecklistBoldIcon, ChecklistBoldDuotoneIcon, "ListChecks");
export const ListPlus = /* @__PURE__ */ icon(AddSquareLinearIcon, AddSquareBoldIcon, AddSquareBoldDuotoneIcon, "ListPlus");
export const Loader2 = /* @__PURE__ */ icon(RestartLinearIcon, RestartBoldIcon, RestartBoldDuotoneIcon, "Loader2");
export const Lock = /* @__PURE__ */ icon(LockLinearIcon, LockBoldIcon, LockBoldDuotoneIcon, "Lock");
export const LogOut = /* @__PURE__ */ icon(Logout2LinearIcon, Logout2BoldIcon, Logout2BoldDuotoneIcon, "LogOut");
export const Mail = /* @__PURE__ */ icon(LetterLinearIcon, LetterBoldIcon, LetterBoldDuotoneIcon, "Mail");
export const MailWarning = /* @__PURE__ */ icon(LetterUnreadLinearIcon, LetterUnreadBoldIcon, LetterUnreadBoldDuotoneIcon, "MailWarning");
export const MapPin = /* @__PURE__ */ icon(MapPointLinearIcon, MapPointBoldIcon, MapPointBoldDuotoneIcon, "MapPin");
export const Megaphone = /* @__PURE__ */ icon(SpeakerLinearIcon, SpeakerBoldIcon, SpeakerBoldDuotoneIcon, "Megaphone");
export const MessageSquare = /* @__PURE__ */ icon(ChatRoundLineLinearIcon, ChatRoundLineBoldIcon, ChatRoundLineBoldDuotoneIcon, "MessageSquare");
export const MessagesSquare = /* @__PURE__ */ icon(ChatRoundDotsLinearIcon, ChatRoundDotsBoldIcon, ChatRoundDotsBoldDuotoneIcon, "MessagesSquare");
export const Mic = /* @__PURE__ */ icon(MicrophoneLinearIcon, MicrophoneBoldIcon, MicrophoneBoldDuotoneIcon, "Mic");
export const Moon = /* @__PURE__ */ icon(MoonLinearIcon, MoonBoldIcon, MoonBoldDuotoneIcon, "Moon");
export const MousePointerClick = /* @__PURE__ */ icon(CursorSquareLinearIcon, CursorSquareBoldIcon, CursorSquareBoldDuotoneIcon, "MousePointerClick");
export const NotebookPen = /* @__PURE__ */ icon(NotebookLinearIcon, NotebookBoldIcon, NotebookBoldDuotoneIcon, "NotebookPen");
export const Orbit = /* @__PURE__ */ icon(PlanetLinearIcon, PlanetBoldIcon, PlanetBoldDuotoneIcon, "Orbit");
export const Palette = /* @__PURE__ */ icon(PaletteLinearIcon, PaletteBoldIcon, PaletteBoldDuotoneIcon, "Palette");
export const Palmtree = /* @__PURE__ */ icon(LeafLinearIcon, LeafBoldIcon, LeafBoldDuotoneIcon, "Palmtree");
export const Paperclip = /* @__PURE__ */ icon(PaperclipLinearIcon, PaperclipBoldIcon, PaperclipBoldDuotoneIcon, "Paperclip");
export const PartyPopper = /* @__PURE__ */ icon(ConfettiLinearIcon, ConfettiBoldIcon, ConfettiBoldDuotoneIcon, "PartyPopper");
export const Pause = /* @__PURE__ */ icon(PauseLinearIcon, PauseBoldIcon, PauseBoldDuotoneIcon, "Pause");
export const PenLine = /* @__PURE__ */ icon(PenLinearIcon, PenBoldIcon, PenBoldDuotoneIcon, "PenLine");
export const Pencil = /* @__PURE__ */ icon(Pen2LinearIcon, Pen2BoldIcon, Pen2BoldDuotoneIcon, "Pencil");
export const Pin = /* @__PURE__ */ icon(PinLinearIcon, PinBoldIcon, PinBoldDuotoneIcon, "Pin");
export const Play = /* @__PURE__ */ icon(PlayLinearIcon, PlayBoldIcon, PlayBoldDuotoneIcon, "Play");
export const PlayCircle = /* @__PURE__ */ icon(PlayCircleLinearIcon, PlayCircleBoldIcon, PlayCircleBoldDuotoneIcon, "PlayCircle");
export const Plug = /* @__PURE__ */ icon(PlugCircleLinearIcon, PlugCircleBoldIcon, PlugCircleBoldDuotoneIcon, "Plug");
export const Plus = /* @__PURE__ */ icon(AddLinearIcon, AddBoldIcon, AddBoldDuotoneIcon, "Plus");
export const Minus = /* @__PURE__ */ icon(MinusLinearIcon, MinusBoldIcon, MinusBoldDuotoneIcon, "Minus");
export const Power = /* @__PURE__ */ icon(PowerLinearIcon, PowerBoldIcon, PowerBoldDuotoneIcon, "Power");
export const RefreshCw = /* @__PURE__ */ icon(RefreshLinearIcon, RefreshBoldIcon, RefreshBoldDuotoneIcon, "RefreshCw");
export const Repeat = /* @__PURE__ */ icon(RepeatLinearIcon, RepeatBoldIcon, RepeatBoldDuotoneIcon, "Repeat");
export const RotateCcw = /* @__PURE__ */ icon(RestartLinearIcon, RestartBoldIcon, RestartBoldDuotoneIcon, "RotateCcw");
export const ScrollText = /* @__PURE__ */ icon(DocumentLinearIcon, DocumentBoldIcon, DocumentBoldDuotoneIcon, "ScrollText");
export const Search = /* @__PURE__ */ icon(MagnifierLinearIcon, MagnifierBoldIcon, MagnifierBoldDuotoneIcon, "Search");
export const Send = /* @__PURE__ */ icon(PlaneLinearIcon, PlaneBoldIcon, PlaneBoldDuotoneIcon, "Send");
export const Settings = /* @__PURE__ */ icon(SettingsLinearIcon, SettingsBoldIcon, SettingsBoldDuotoneIcon, "Settings");
export const Share = /* @__PURE__ */ icon(ShareLinearIcon, ShareBoldIcon, ShareBoldDuotoneIcon, "Share");
export const ShieldCheck = /* @__PURE__ */ icon(ShieldCheckLinearIcon, ShieldCheckBoldIcon, ShieldCheckBoldDuotoneIcon, "ShieldCheck");
export const SlidersHorizontal = /* @__PURE__ */ icon(Tuning2LinearIcon, Tuning2BoldIcon, Tuning2BoldDuotoneIcon, "SlidersHorizontal");
export const Smartphone = /* @__PURE__ */ icon(SmartphoneLinearIcon, SmartphoneBoldIcon, SmartphoneBoldDuotoneIcon, "Smartphone");
export const Sparkle = /* @__PURE__ */ icon(StarShineLinearIcon, StarShineBoldIcon, StarShineBoldDuotoneIcon, "Sparkle");
export const Sparkles = /* @__PURE__ */ icon(StarsLinearIcon, StarsBoldIcon, StarsBoldDuotoneIcon, "Sparkles");
export const SquarePen = /* @__PURE__ */ icon(PenNewSquareLinearIcon, PenNewSquareBoldIcon, PenNewSquareBoldDuotoneIcon, "SquarePen");
export const SquarePlus = /* @__PURE__ */ icon(AddSquareLinearIcon, AddSquareBoldIcon, AddSquareBoldDuotoneIcon, "SquarePlus");
export const Glasses = /* @__PURE__ */ icon(GlassesLinearIcon, GlassesBoldIcon, GlassesBoldDuotoneIcon, "Glasses");
export const Smile = /* @__PURE__ */ icon(SmileCircleLinearIcon, SmileCircleBoldIcon, SmileCircleBoldDuotoneIcon, "Smile");
export const Crown = /* @__PURE__ */ icon(CrownLinearIcon, CrownBoldIcon, CrownBoldDuotoneIcon, "Crown");
export const Star = /* @__PURE__ */ icon(StarLinearIcon, StarBoldIcon, StarBoldDuotoneIcon, "Star");
export const StickyNote = /* @__PURE__ */ icon(NotebookMinimalisticLinearIcon, NotebookMinimalisticBoldIcon, NotebookMinimalisticBoldDuotoneIcon, "StickyNote");
export const Sun = /* @__PURE__ */ icon(SunLinearIcon, SunBoldIcon, SunBoldDuotoneIcon, "Sun");
export const Sunrise = /* @__PURE__ */ icon(SunriseLinearIcon, SunriseBoldIcon, SunriseBoldDuotoneIcon, "Sunrise");
export const Sunset = /* @__PURE__ */ icon(SunsetLinearIcon, SunsetBoldIcon, SunsetBoldDuotoneIcon, "Sunset");
export const Target = /* @__PURE__ */ icon(TargetLinearIcon, TargetBoldIcon, TargetBoldDuotoneIcon, "Target");
export const Trash2 = /* @__PURE__ */ icon(TrashBinTrashLinearIcon, TrashBinTrashBoldIcon, TrashBinTrashBoldDuotoneIcon, "Trash2");
export const Trees = /* @__PURE__ */ icon(LeafLinearIcon, LeafBoldIcon, LeafBoldDuotoneIcon, "Trees");
export const TrendingUp = /* @__PURE__ */ icon(GraphUpLinearIcon, GraphUpBoldIcon, GraphUpBoldDuotoneIcon, "TrendingUp");
export const Unplug = /* @__PURE__ */ icon(PlugCircleLinearIcon, PlugCircleBoldIcon, PlugCircleBoldDuotoneIcon, "Unplug");
export const Upload = /* @__PURE__ */ icon(UploadLinearIcon, UploadBoldIcon, UploadBoldDuotoneIcon, "Upload");
export const UserPlus = /* @__PURE__ */ icon(UserPlusLinearIcon, UserPlusBoldIcon, UserPlusBoldDuotoneIcon, "UserPlus");
export const UserRound = /* @__PURE__ */ icon(UserLinearIcon, UserBoldIcon, UserBoldDuotoneIcon, "UserRound");
export const Users = /* @__PURE__ */ icon(UsersGroupRoundedLinearIcon, UsersGroupRoundedBoldIcon, UsersGroupRoundedBoldDuotoneIcon, "Users");
export const Waves = /* @__PURE__ */ icon(WaterdropsLinearIcon, WaterdropsBoldIcon, WaterdropsBoldDuotoneIcon, "Waves");
export const Wrench = /* @__PURE__ */ icon(SettingsMinimalisticLinearIcon, SettingsMinimalisticBoldIcon, SettingsMinimalisticBoldDuotoneIcon, "Wrench");
export const X = /* @__PURE__ */ icon(CloseLinearIcon, CloseBoldIcon, CloseBoldDuotoneIcon, "X");
export const Bookmark = /* @__PURE__ */ icon(BookmarkLinearIcon, BookmarkBoldIcon, BookmarkBoldDuotoneIcon, "Bookmark");
export const Zap = /* @__PURE__ */ icon(BoltLinearIcon, BoltBoldIcon, BoltBoldDuotoneIcon, "Zap");
export const Copy = /* @__PURE__ */ icon(CopyLinearIcon, CopyBoldIcon, CopyBoldDuotoneIcon, "Copy");
export const GripVertical = /* @__PURE__ */ icon(MenuDotsVerticalLinearIcon, MenuDotsVerticalBoldIcon, MenuDotsVerticalBoldDuotoneIcon, "GripVertical");

export const Folder = /* @__PURE__ */ icon(Folder2LinearIcon, Folder2BoldIcon, Folder2BoldDuotoneIcon, "Folder");
export const FolderOpen = /* @__PURE__ */ icon(FolderOpenLinearIcon, FolderOpenBoldIcon, FolderOpenBoldDuotoneIcon, "FolderOpen");
export const Video = /* @__PURE__ */ icon(VideocameraLinearIcon, VideocameraBoldIcon, VideocameraBoldDuotoneIcon, "Video");
export const Heart = /* @__PURE__ */ icon(HeartLinearIcon, HeartBoldIcon, HeartBoldDuotoneIcon, "Heart");
export const Archive = /* @__PURE__ */ icon(InboxArchiveLinearIcon, InboxArchiveBoldIcon, InboxArchiveBoldDuotoneIcon, "Archive");
export const Reply = /* @__PURE__ */ icon(ReplyLinearIcon, ReplyBoldIcon, ReplyBoldDuotoneIcon, "Reply");
export const History = /* @__PURE__ */ icon(HistoryLinearIcon, HistoryBoldIcon, HistoryBoldDuotoneIcon, "History");
export const UsersRound = /* @__PURE__ */ icon(UsersGroupRoundedLinearIcon, UsersGroupRoundedBoldIcon, UsersGroupRoundedBoldDuotoneIcon, "UsersRound");
export const Plane = /* @__PURE__ */ icon(SuitcaseLinearIcon, SuitcaseBoldIcon, SuitcaseBoldDuotoneIcon, "Plane");
export const Gift = /* @__PURE__ */ icon(GiftLinearIcon, GiftBoldIcon, GiftBoldDuotoneIcon, "Gift");

export const MoreHorizontal = /* @__PURE__ */ icon(MenuDotsLinearIcon, MenuDotsBoldIcon, MenuDotsBoldDuotoneIcon, "MoreHorizontal");
export const Keyboard = /* @__PURE__ */ icon(KeyboardLinearIcon, KeyboardBoldIcon, KeyboardBoldDuotoneIcon, "Keyboard");
export const ShoppingBag = /* @__PURE__ */ icon(Bag2LinearIcon, Bag2BoldIcon, Bag2BoldDuotoneIcon, "ShoppingBag");
