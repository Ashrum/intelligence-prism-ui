import {
  ArrowDown as LucideArrowDown,
  ArrowLeft as LucideArrowLeft,
  ArrowRight as LucideArrowRight,
  ArrowUp as LucideArrowUp,
  CalendarDays as LucideCalendarDays,
  Check as LucideCheck,
  ChevronDown as LucideChevronDown,
  ChevronLeft as LucideChevronLeft,
  ChevronRight as LucideChevronRight,
  ChevronsUpDown as LucideChevronsUpDown,
  CircleAlert as LucideCircleAlert,
  Clock3 as LucideClock3,
  Copy as LucideCopy,
  Ellipsis as LucideEllipsis,
  FileText as LucideFileText,
  Info as LucideInfo,
  Paperclip as LucidePaperclip,
  Plus as LucidePlus,
  RotateCcw as LucideRotateCcw,
  Ruler as LucideRuler,
  Search as LucideSearch,
  X as LucideX,
  type LucideIcon, type LucideProps,
} from "lucide-react";

/** Decorative icons. Name their meaning on the surrounding control or text. */
export type IconProps = Omit<LucideProps, "absoluteStrokeWidth" | "color" | "stroke" | "strokeWidth" | "aria-hidden" | "role">;

function decorative(Icon: LucideIcon) {
  return function DecorativeIcon(props: IconProps) {
    return <Icon {...props} color="currentColor" stroke="currentColor" strokeWidth={1.75} absoluteStrokeWidth={false} aria-hidden="true" focusable="false" />;
  };
}

export const ArrowDown = decorative(LucideArrowDown);
export const ArrowLeft = decorative(LucideArrowLeft);
export const ArrowRight = decorative(LucideArrowRight);
export const ArrowUp = decorative(LucideArrowUp);
export const CalendarDays = decorative(LucideCalendarDays);
export const Check = decorative(LucideCheck);
export const ChevronDown = decorative(LucideChevronDown);
export const ChevronLeft = decorative(LucideChevronLeft);
export const ChevronRight = decorative(LucideChevronRight);
export const ChevronsUpDown = decorative(LucideChevronsUpDown);
export const CircleAlert = decorative(LucideCircleAlert);
export const Clock3 = decorative(LucideClock3);
export const Copy = decorative(LucideCopy);
export const Ellipsis = decorative(LucideEllipsis);
export const FileText = decorative(LucideFileText);
export const Info = decorative(LucideInfo);
export const Paperclip = decorative(LucidePaperclip);
export const Plus = decorative(LucidePlus);
export const RotateCcw = decorative(LucideRotateCcw);
export const Ruler = decorative(LucideRuler);
export const Search = decorative(LucideSearch);
export const X = decorative(LucideX);
