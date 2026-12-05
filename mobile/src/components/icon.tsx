import { SymbolView, type SymbolViewProps } from "expo-symbols";
import type { SFSymbol } from "sf-symbols-typescript";

// Each SF Symbol the app uses, with its Material Symbols twin for Android.
const ANDROID = {
  checkmark: "check",
  "checkmark.circle": "task_alt",
  "checkmark.circle.fill": "check_circle",
  "chevron.right": "chevron_right",
  "arrow.up.right": "open_in_new",
  xmark: "close",
  "xmark.circle.fill": "cancel",
  "folder.fill": "folder",
  "photo.on.rectangle": "photo_library",
  "camera.fill": "photo_camera",
  photo: "image",
  "doc.fill": "description",
  "paperplane.fill": "send",
  plus: "add",
  "arrow.up.doc": "upload_file",
  "arrow.uturn.backward": "undo",
  link: "link",
  "safari.fill": "open_in_browser",
  "sun.max.fill": "wb_sunny",
  "exclamationmark.circle.fill": "error",
  calendar: "calendar_today",
  "books.vertical": "school",
  "books.vertical.fill": "school",
  "paintpalette.fill": "palette",
  "gearshape.fill": "settings",
  "megaphone.fill": "campaign",
  "questionmark.folder": "folder_off",
  tray: "inbox",
  "envelope.fill": "mail",
  "link.badge.plus": "add_link",
  "arrow.up.circle.fill": "send",
  "bubble.left.and.bubble.right.fill": "forum",
  "paperclip": "attach_file",
  "graduationcap.fill": "school",
  "text.bubble": "comment",
  "arrow.triangle.2.circlepath": "autorenew",
  "flame.fill": "local_fire_department",
  "clock.fill": "schedule",
  "chevron.left": "chevron_left",
  "list.bullet": "list",
  "square.grid.2x2": "grid_view",
  "person.crop.circle.fill": "account_circle",
  "star.fill": "star",
  "rectangle.portrait.and.arrow.right": "logout",
  "wand.and.stars": "auto_fix_high",
  "moon.fill": "dark_mode",
  "circle.lefthalf.filled": "contrast",
  "tshirt.fill": "checkroom",
  "trophy.fill": "emoji_events",
  "chart.bar.fill": "bar_chart",
  "bell.fill": "notifications",
  "info.circle": "info",
} as const satisfies Partial<Record<SFSymbol, string>>;

export type IconName = keyof typeof ANDROID;

export function Icon({ name, ...rest }: Omit<SymbolViewProps, "name" | "fallback"> & { name: IconName }) {
  return <SymbolView name={{ ios: name, android: ANDROID[name], web: ANDROID[name] }} fallback={null} {...rest} />;
}
