import {
  Avatar, AvatarFallback, AvatarImage, Button, Popover, PopoverPopup, PopoverTitle,
  PopoverTrigger, Tooltip, TooltipPopup, TooltipProvider, TooltipTrigger,
} from "@ole/ui";
import { useId } from "react";
import portrait01 from "./avatar-specimen-portrait-01.jpg";
import portrait02 from "./avatar-specimen-portrait-02.jpg";

interface Member {
  name: string;
  role: string;
  photo?: string;
}

// Fictional member records, with stock portraits from https://coss.com/ui/docs/components/avatar#group-avatars
// Unsplash License: https://unsplash.com/license
// Portrait 01: https://images.unsplash.com/photo-1543610892-0b1f7e6d8ac1
// Portrait 02 (Giorgio Encinas): https://unsplash.com/photos/a-woman-wearing-glasses-n34dhlh0spw
const members: readonly Member[] = [
  { name: "李明远", role: "主备教师", photo: portrait01 },
  { name: "何予安", role: "教学设计", photo: portrait02 },
  { name: "周宁", role: "课件整理" },
  { name: "陈思远", role: "例题编写" },
  { name: "许知夏", role: "教案复核" },
];

const numberOfVisibleAvatars = 3;

function MemberPortrait({ member, showPhoto = true }: { member: Member; showPhoto?: boolean }) {
  return (
    <Avatar aria-hidden="true" className="size-10">
      {showPhoto && member.photo && <AvatarImage src={member.photo} alt="" />}
      <AvatarFallback className="text-ui-meta text-muted-foreground">{member.name.slice(-2)}</AvatarFallback>
    </Avatar>
  );
}

function MemberList({ entries, variant = "members" }: {
  entries: readonly Member[];
  variant?: "members" | "fallback" | "compact";
}) {
  const compact = variant === "compact";

  return (
    <ul className="divide-y divide-border">
      {entries.map((member) => (
        <li key={member.name} className={`flex min-w-0 items-center gap-3 ${compact ? "py-1.5" : "py-2"}`}>
          {!compact && <MemberPortrait member={member} showPhoto={variant === "members"} />}
          <p className="min-w-0 flex-1 wrap-anywhere text-ui-body font-medium">{member.name}</p>
          <p className="shrink-0 text-ui-meta text-muted-foreground">{member.role}</p>
        </li>
      ))}
    </ul>
  );
}

function MemberGroup() {
  const visibleMembers = members.slice(0, numberOfVisibleAvatars);
  const remainingMembers = members.slice(numberOfVisibleAvatars);

  return (
    <TooltipProvider>
      <div className="flex min-w-0 flex-wrap items-center justify-between gap-3 py-2">
        <span className="text-ui-body font-medium">备课成员</span>
        <ul className="isolate flex shrink-0 items-center -space-x-2">
          {visibleMembers.map((member) => (
            <li key={member.name} className="relative flex rounded-full ring-2 ring-card focus-within:z-10">
              <Tooltip>
                <TooltipTrigger
                  render={<span role="img" aria-label={member.name} tabIndex={0} />}
                  className="inline-flex rounded-full outline-hidden focus-visible:outline focus-visible:outline-[length:var(--ole-border-focus-ring-width)] focus-visible:outline-offset-2 focus-visible:outline-ring"
                >
                  <MemberPortrait member={member} />
                </TooltipTrigger>
                <TooltipPopup>{member.name}</TooltipPopup>
              </Tooltip>
            </li>
          ))}
          <li className="relative flex rounded-full ring-2 ring-card focus-within:z-10">
            <Popover>
              <PopoverTrigger
                aria-label={`查看另外 ${remainingMembers.length} 位备课成员`}
                render={<Button variant="outline" size="icon" className="size-10 rounded-full bg-muted text-ui-meta tabular-nums before:rounded-full" />}
              >
                +{remainingMembers.length}
              </PopoverTrigger>
              <PopoverPopup align="end" className="w-48 max-w-(--available-width)">
                <PopoverTitle className="border-b border-border pb-2 text-ui-action">其他备课成员</PopoverTitle>
                <MemberList entries={remainingMembers} variant="compact" />
              </PopoverPopup>
            </Popover>
          </li>
        </ul>
      </div>
    </TooltipProvider>
  );
}

export default function AvatarSpecimen({ state }: { state: string }) {
  const titleId = useId();
  const preset = state === "fallback" || state === "group" ? state : "members";

  return (
    <section
      aria-labelledby={titleId}
      data-stage-specimen=""
      data-avatar-specimen={preset}
      className="mx-auto grid w-full min-w-0 max-w-xl gap-2 rounded-(--ole-radius-floating) border border-border bg-card p-4 text-card-foreground sm:p-5"
    >
      <header className="grid gap-1 border-b border-border pb-3">
        <div className="flex min-w-0 flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
          <h3 id={titleId} className="text-ui-action font-semibold">共同备课</h3>
          <span className="text-ui-meta text-muted-foreground tabular-nums">{members.length} 位成员</span>
        </div>
        <p className="text-ui-meta text-muted-foreground">八年级数学 · 一次函数单元</p>
      </header>
      {preset === "group" ? <MemberGroup /> : <MemberList entries={members} variant={preset} />}
    </section>
  );
}
