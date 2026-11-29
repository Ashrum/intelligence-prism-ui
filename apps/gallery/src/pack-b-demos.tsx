import { useState } from "react";
import {
  Badge, Button, DatePicker, Dialog, DialogDescription, DialogHeader, DialogPanel, DialogPopup, DialogTitle, DialogTrigger,
  Drawer, DrawerDescription, DrawerHeader, DrawerPanel, DrawerPopup, DrawerTitle, DrawerTrigger,
  Menu, MenuItem, MenuPopup, MenuSub, MenuSubPopup, MenuSubTrigger, MenuTrigger,
  Meter, MeterIndicator, MeterLabel, MeterTrack, MeterValue, PageStatePanel,
  Popover, PopoverPopup, PopoverTitle, PopoverTrigger, PortalScope, Progress, ProgressIndicator, ProgressLabel, ProgressTrack, ProgressValue,
  Sheet, SheetDescription, SheetHeader, SheetPanel, SheetPopup, SheetTitle, SheetTrigger,
  ToastPrimitive, ToastProvider, Tooltip, TooltipPopup, TooltipProvider, TooltipTrigger, type OleDensity,
} from "@ole/ui";
import { DemoSection } from "./demo-section";

export function ProgressAndBadges() {
  const [reviewed, setReviewed] = useState(8);
  const [loading, setLoading] = useState(false);
  return (
    <DemoSection id="indicators" title="Badge, Progress and Meter">
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant="secondary">{reviewed} reviewed</Badge>
        <Badge variant="info">Review queue</Badge>
        <Badge variant="success">Ready to return</Badge>
        <Badge variant="outline">12 assigned</Badge>
      </div>
      <div className="grid max-w-lg gap-4">
        <Progress value={loading ? null : reviewed} max={12}>
          <div className="flex items-baseline justify-between gap-2">
            <ProgressLabel>{loading ? "Checking review queue" : "Assignment reviews"}</ProgressLabel>
            <ProgressValue />
          </div>
          <ProgressTrack><ProgressIndicator /></ProgressTrack>
        </Progress>
        <Meter value={reviewed} max={12}>
          <div className="flex items-baseline justify-between gap-2">
            <MeterLabel>Queue capacity used</MeterLabel>
            <MeterValue>{() => `${reviewed} / 12`}</MeterValue>
          </div>
          <MeterTrack><MeterIndicator /></MeterTrack>
        </Meter>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" onClick={() => setReviewed((value) => value === 12 ? 0 : value + 1)}>
          {reviewed === 12 ? "Reset review count" : "Review next assignment"}
        </Button>
        <Button variant="ghost" aria-pressed={loading} onClick={() => setLoading(!loading)}>
          {loading ? "Show review progress" : "Check queue"}
        </Button>
      </div>
    </DemoSection>
  );
}

export function PageStatesDemo() {
  const [feedback, setFeedback] = useState("");
  return (
    <DemoSection id="page-states" title="PageStatePanel">
      <div className="grid gap-3 min-[720px]:grid-cols-2 lg:grid-cols-3">
        <PageStatePanel state="loading" title="Loading" description="Fetching assignment submissions." />
        <PageStatePanel state="empty" title="Empty" description="This class has no assignments yet." />
        <PageStatePanel state="error" title="Error" description="The assignment list could not load."
          onRetry={() => setFeedback("Requested the assignment list again.")} />
        <PageStatePanel state="partial-success" title="Partial success" description="8 of 12 submissions were exported."
          onRetryFailed={() => setFeedback("Retried the 4 failed submissions.")} />
        <PageStatePanel state="no-results" title="No results" description="No assignments match the current filters."
          onReset={() => setFeedback("Cleared the assignment filters.")} />
        <PageStatePanel state="forbidden" title="Forbidden" description="Your role cannot view this class." />
      </div>
      <p role="status" className="text-ui-hint text-muted-foreground empty:hidden">{feedback}</p>
    </DemoSection>
  );
}

function PublishToast({ label, title }: { label: string; title: string }) {
  const toast = ToastPrimitive.useToastManager();
  return (
    <Button variant="outline" onClick={() => toast.add({
      id: title,
      title,
      description: "Press F6 to focus the notification area, then Tab to the notification.",
      type: "success",
      timeout: 0,
    })}>{label}</Button>
  );
}

export function ScopedOverlaysDemo() {
  const [theme, setTheme] = useState<"light" | "dark">("dark");
  const [density, setDensity] = useState<OleDensity>("compact");
  const [action, setAction] = useState("");

  return (
    <DemoSection id="scoped-overlays" title="Scoped overlays">
      <p className="text-ui-body text-muted-foreground">
        Open the review dialog and use Escape to close each layer. Change the local theme or density in the review options.
      </p>
      <div data-ole-context={theme} data-ole-density={density}
        className="grid gap-(--ole-inline-gap) rounded-lg border bg-card p-(--ole-panel-padding) text-card-foreground">
        <PortalScope oleContext={theme} oleDensity={density}>
          <div className="flex flex-wrap gap-(--ole-inline-gap)">
            <Dialog>
              <DialogTrigger render={<Button />}>Open review dialog</DialogTrigger>
              <DialogPopup>
                <DialogHeader>
                  <DialogTitle>Review workspace</DialogTitle>
                  <DialogDescription>Choose a review option, schedule a date or send a notification.</DialogDescription>
                </DialogHeader>
                <DialogPanel className="grid gap-(--ole-inline-gap)">
                  <PortalScope container={undefined}>
                    <ToastProvider>
                      <div className="flex flex-wrap items-center gap-(--ole-inline-gap)">
                        <Popover>
                          <PopoverTrigger render={<Button variant="outline" />}>Review options</PopoverTrigger>
                          <PopoverPopup className="w-64" align="start" initialFocus>
                            <PopoverTitle>Local appearance</PopoverTitle>
                            <div className="mt-3 grid gap-(--ole-inline-gap)">
                              <Button variant="outline" aria-pressed={theme === "dark"}
                                onClick={() => setTheme(theme === "dark" ? "light" : "dark")}>Dark theme</Button>
                              <Button variant="outline" aria-pressed={density === "compact"}
                                onClick={() => setDensity(density === "compact" ? "default" : "compact")}>Compact density</Button>
                            </div>
                          </PopoverPopup>
                        </Popover>
                        <Menu>
                          <MenuTrigger render={<Button variant="outline" />}>Review actions</MenuTrigger>
                          <MenuPopup align="start">
                            <MenuItem onClick={() => setAction("Marked ready.")}>Mark ready</MenuItem>
                            <MenuSub>
                              <MenuSubTrigger>Assign to</MenuSubTrigger>
                              <MenuSubPopup>
                                <MenuItem onClick={() => setAction("Assigned to mathematics.")}>Mathematics</MenuItem>
                              </MenuSubPopup>
                            </MenuSub>
                            <MenuItem disabled>Archive</MenuItem>
                          </MenuPopup>
                        </Menu>
                        <TooltipProvider>
                          <Tooltip>
                            <TooltipTrigger render={<Button variant="ghost" />}>Review help</TooltipTrigger>
                            <TooltipPopup>Only reviewers can mark this assignment ready.</TooltipPopup>
                          </Tooltip>
                        </TooltipProvider>
                        <DatePicker label="Review date" formatLocale="en" />
                        <PublishToast label="Notify this workspace" title="Review updated" />
                      </div>
                      <p role="status" className="text-ui-hint empty:hidden">{action}</p>
                    </ToastProvider>
                  </PortalScope>
                </DialogPanel>
              </DialogPopup>
            </Dialog>
            <Sheet>
              <SheetTrigger render={<Button variant="outline" />}>Open review sheet</SheetTrigger>
              <SheetPopup variant="inset">
                <SheetHeader>
                  <SheetTitle>Review schedule</SheetTitle>
                  <SheetDescription>Choose the next review date.</SheetDescription>
                </SheetHeader>
                <SheetPanel>
                  <PortalScope container={undefined}>
                    <DatePicker label="Next review date" formatLocale="en" />
                  </PortalScope>
                </SheetPanel>
              </SheetPopup>
            </Sheet>
            <Drawer>
              <DrawerTrigger render={<Button variant="outline" />}>Open review drawer</DrawerTrigger>
              <DrawerPopup showCloseButton>
                <DrawerHeader>
                  <DrawerTitle>Review notes</DrawerTitle>
                  <DrawerDescription>Confirm the scoring criteria before returning this assignment.</DrawerDescription>
                </DrawerHeader>
                <DrawerPanel>
                  <PortalScope container={undefined}>
                    <Popover>
                      <PopoverTrigger render={<Button variant="outline" />}>Scoring criteria</PopoverTrigger>
                      <PopoverPopup align="start" className="w-60">
                        <PopoverTitle>Scoring criteria</PopoverTitle>
                        <p className="mt-2 text-ui-body">Check that the method and final answer are both recorded.</p>
                      </PopoverPopup>
                    </Popover>
                  </PortalScope>
                </DrawerPanel>
              </DrawerPopup>
            </Drawer>
          </div>
        </PortalScope>
      </div>
      <div><PublishToast label="Show gallery notification" title="Assignment saved" /></div>
    </DemoSection>
  );
}
