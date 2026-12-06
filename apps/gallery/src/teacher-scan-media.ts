import type { scanRoster } from "./teacher-scan-model";

export type ScanStudent = (typeof scanRoster)[number];
export type ScanSide = "front" | "back";

const scanImages = import.meta.glob<string>("./teacher-scan-assets/student-*.jpg", {
  eager: true, import: "default", query: "?url",
});

export const seat = (value: number) => String(value).padStart(2, "0");
export const scanImage = (student: ScanStudent, side: ScanSide) =>
  scanImages[`./teacher-scan-assets/student-${seat(student.id)}-${side}.jpg`]!;
