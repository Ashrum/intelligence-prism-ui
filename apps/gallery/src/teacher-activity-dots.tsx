import "./teacher-activity-dots.css";

export type TeacherDotsPattern = "scan-bar" | "radar-circle" | "orbit-circle";

// The adjacent OLE control announces the task. The mask contributes only its motion.
export function TeacherActivityDots({ pattern, large, once }: {
  pattern: TeacherDotsPattern;
  large?: boolean;
  once?: boolean;
}) {
  return <span aria-hidden="true" className="teacher-activity-dots" data-teacher-dots={pattern}
    data-large={large || undefined} data-once={once || undefined} />;
}
