import {
  Button, Menu, MenuItem, MenuPopup, MenuTrigger, ToggleGroup, ToggleGroupItem, Toolbar, ToolbarButton,
  ToolbarGroup, ToolbarSeparator, Tooltip, TooltipPopup, TooltipProvider, TooltipTrigger,
} from "@ole/ui";
import { ChevronLeft, ChevronRight, Ellipsis, type LucideIcon } from "lucide-react";
import { createContext, useContext, type ComponentProps, type ReactElement, type ReactNode } from "react";

type Orientation = "horizontal" | "vertical";
const ToolbarOrientation = createContext<Orientation>("vertical");
const iconButton = <Button variant="ghost" size="icon-sm" />;

export function PreviewToolbar({ label, orientation = "vertical", className, ...props }:
  Omit<ComponentProps<typeof Toolbar>, "orientation"> & { label: string; orientation?: Orientation }) {
  const layout = orientation === "vertical" ? "w-fit flex-col items-center" : "w-fit max-w-full flex-wrap items-center";
  return (
    <ToolbarOrientation.Provider value={orientation}>
      <TooltipProvider>
        <Toolbar {...props} orientation={orientation} aria-label={label} data-preview-toolbar=""
          className={`${layout} gap-1${className ? ` ${className}` : ""}`} />
      </TooltipProvider>
    </ToolbarOrientation.Provider>
  );
}

function ToolbarTip({ label, trigger, children, disabled, describedBy }: {
  label: string; trigger: ReactElement; children: ReactNode; disabled?: boolean; describedBy?: string;
}) {
  const orientation = useContext(ToolbarOrientation);
  return (
    <Tooltip disabled={disabled}>
      <TooltipTrigger render={trigger} {...(describedBy ? { "aria-describedby": describedBy } : {})}>{children}</TooltipTrigger>
      <TooltipPopup side={orientation === "vertical" ? "right" : "bottom"}>{label}</TooltipPopup>
    </Tooltip>
  );
}

type IconControl = { label: string; Icon: LucideIcon; controls?: string; children?: ReactNode };

export function PreviewToolbarButton({ label, Icon, controls, children, onClick, disabled }: IconControl & {
  onClick: () => void; disabled?: boolean;
}) {
  const trigger = <ToolbarButton render={children ? <Button variant="ghost" size="sm" /> : iconButton}
    aria-label={label} aria-controls={controls} disabled={disabled} focusableWhenDisabled={false} onClick={onClick} />;
  return <ToolbarTip label={label} trigger={trigger} disabled={disabled}><Icon aria-hidden="true" />{children}</ToolbarTip>;
}

export function PreviewToolbarPager({ groupLabel, previousLabel, nextLabel, current, count, status, onChange, controls }: {
  groupLabel: string; previousLabel: string; nextLabel: string; current: number; count: number;
  status: ReactNode; onChange: (index: number) => void; controls?: string;
}) {
  const orientation = useContext(ToolbarOrientation);
  return (
    <ToolbarGroup aria-label={groupLabel} className={orientation === "vertical" ? "flex-col" : undefined}>
      <PreviewToolbarButton label={previousLabel} Icon={ChevronLeft} controls={controls} disabled={current === 0}
        onClick={() => onChange(current - 1)} />
      <span role="status" className="whitespace-nowrap px-1 text-ui-meta tabular-nums">{status}</span>
      <PreviewToolbarButton label={nextLabel} Icon={ChevronRight} controls={controls} disabled={current === count - 1}
        onClick={() => onChange(current + 1)} />
    </ToolbarGroup>
  );
}

export function PreviewToolbarDivider() {
  const orientation = useContext(ToolbarOrientation);
  return <ToolbarSeparator orientation={orientation === "vertical" ? "horizontal" : "vertical"} />;
}

export function PreviewToolbarOptions(props: Omit<ComponentProps<typeof ToggleGroup>, "orientation" | "size">) {
  const orientation = useContext(ToolbarOrientation);
  return <ToggleGroup {...props} orientation={orientation} size="sm" variant={orientation === "horizontal" ? "segmented" : "default"} />;
}

export function PreviewToolbarToggle({ label, Icon, controls, children, value, disabled, describedBy }: IconControl & {
  value: string; disabled?: boolean; describedBy?: string;
}) {
  const toggle = <ToggleGroupItem value={value} aria-label={label} aria-controls={controls}
    disabled={disabled} />;
  return (
    <ToolbarTip label={label} trigger={toggle} disabled={disabled} describedBy={describedBy}>
      <Icon aria-hidden="true" />{children}
    </ToolbarTip>
  );
}

export function PreviewToolbarReset({ onReset }: { onReset: () => void }) {
  return (
    <Menu>
      <MenuTrigger render={<ToolbarButton render={iconButton} />} aria-label="更多预览操作">
        <Ellipsis aria-hidden="true" />
      </MenuTrigger>
      <MenuPopup align="end"><MenuItem onClick={onReset}>还原预览</MenuItem></MenuPopup>
    </Menu>
  );
}
