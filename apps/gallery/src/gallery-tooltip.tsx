import { Tooltip, TooltipPopup, TooltipProvider, TooltipTrigger } from "@ole/ui";
import { useId, type ReactElement, type ReactNode } from "react";

export function GalleryTooltip({ trigger, children, description }: {
  trigger: ReactElement;
  children: ReactNode;
  description: string;
}) {
  const descriptionId = useId();
  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger render={trigger} aria-describedby={descriptionId}>{children}</TooltipTrigger>
        <TooltipPopup id={descriptionId} role="tooltip" portalProps={{ keepMounted: true }}>
          {description}
        </TooltipPopup>
      </Tooltip>
    </TooltipProvider>
  );
}
