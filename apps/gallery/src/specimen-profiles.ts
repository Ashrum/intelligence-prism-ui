// The original 65 specimens were registered at 26bfeed0. Component names
// reflect the public JSX used by each specimen, including its own preset controls.
export interface SpecimenProfile {
  layout: "reading" | "wide" | "full-stage";
  stageMode: "auto" | "centered-atom" | "fixed-stage" | "paper";
  components: string[];
  inlineDebug: boolean;
}

const scanComponents = [
  "AlertDialog", "AlertDialogClose", "AlertDialogDescription", "AlertDialogFooter", "AlertDialogHeader",
  "AlertDialogPopup", "AlertDialogTitle", "Badge", "Button", "Dialog", "DialogClose",
  "DialogDescription", "DialogFooter", "DialogHeader", "DialogPanel", "DialogPopup", "DialogTitle",
  "Drawer", "DrawerClose", "DrawerDescription", "DrawerHeader", "DrawerPanel",
  "DrawerPopup", "DrawerTitle", "DrawerTrigger", "Popover", "PopoverPopup", "PopoverTitle", "PopoverTrigger",
  "PrismRulerShell", "Progress", "ProgressIndicator", "ProgressTrack",
  "ScanTaskDeck", "OpticalBatchTrack",
];

export const specimenProfiles: Readonly<Record<string, SpecimenProfile>> = {
  "ai-stage-artifact-shell": {
    layout: "reading", stageMode: "auto", inlineDebug: false,
    components: ["StageArtifactShell", "AiStateChip", "Button", "Badge", "Tabs", "TabsList", "TabsTab", "TabsPanel"],
  },
  "student-scan": {
    layout: "wide", stageMode: "auto", inlineDebug: false,
    components: [...scanComponents, "Card", "DrawerFooter", "Empty", "EmptyDescription", "EmptyHeader", "EmptyTitle", "PaperStage", "Toggle", "ToggleGroup", "ToggleGroupItem"],
  },
  "grading-monitor": {
    layout: "wide", stageMode: "auto", inlineDebug: false,
    components: scanComponents,
  },
  "teaching-image": {
    layout: "wide", stageMode: "auto", inlineDebug: false,
    components: ["Badge", "Button", "Card", "CardAction", "CardDescription", "CardFooter", "CardHeader", "CardPanel", "CardTitle",
      "Dialog", "DialogClose", "DialogDescription", "DialogHeader", "DialogPopup", "DialogTitle", "DialogTrigger",
      "Kbd", "Progress", "ProgressIndicator", "ProgressTrack", "ToggleGroup", "ToggleGroupItem"],
  },
  field: {
    layout: "reading", stageMode: "auto", inlineDebug: false,
    components: ["Field", "FieldLabel", "FieldDescription", "FieldError", "Input", "Textarea", "Button", "Card"],
  },
  empty: {
    layout: "reading", stageMode: "auto", inlineDebug: false,
    components: ["Empty", "EmptyHeader", "EmptyMedia", "EmptyTitle", "EmptyDescription", "EmptyContent", "Card", "Button", "Field", "FieldLabel", "Select", "SelectTrigger", "SelectValue", "SelectPopup", "SelectItem"],
  },
  tooltip: {
    layout: "reading", stageMode: "auto", inlineDebug: false,
    components: ["Tooltip", "TooltipProvider", "TooltipTrigger", "TooltipPopup", "Toolbar", "ToolbarButton", "ToolbarSeparator", "Button", "Kbd"],
  },
  textarea: {
    layout: "reading", stageMode: "auto", inlineDebug: false,
    components: ["Textarea", "Field", "FieldLabel", "FieldDescription", "FieldError", "Button"],
  },
  "radio-group": {
    layout: "reading", stageMode: "auto", inlineDebug: false,
    components: ["RadioGroup", "Radio", "Fieldset", "FieldsetLegend", "Label"],
  },
  switch: {
    layout: "reading", stageMode: "auto", inlineDebug: false,
    components: ["Switch", "Field", "FieldLabel", "FieldDescription", "Meter", "MeterTrack", "MeterIndicator", "MeterLabel", "MeterValue",
      "Table", "TableHeader", "TableBody", "TableRow", "TableHead", "TableCell"],
  },
  "prism-colors": { layout: "wide", stageMode: "auto", inlineDebug: false, components: ["Button", "Badge"] },
  ruler: { layout: "wide", stageMode: "auto", inlineDebug: false, components: ["PrismRulerShell", "TopBar", "Breadcrumb", "BreadcrumbList", "BreadcrumbItem", "BreadcrumbLink", "BreadcrumbPage", "BreadcrumbSeparator", "Button", "Badge"] },
  stepper: { layout: "wide", stageMode: "auto", inlineDebug: false, components: ["Stepper", "Button"] },
  table: {
    layout: "wide", stageMode: "auto", inlineDebug: false,
    components: ["Table", "TableCaption", "TableHeader", "TableHead", "TableBody", "TableRow", "TableCell", "TableFooter", "CardFrame", "Checkbox", "Badge", "useDataTable"],
  },
  dialog: {
    layout: "reading", stageMode: "auto", inlineDebug: false,
    components: ["Dialog", "DialogTrigger", "DialogPopup", "DialogHeader", "DialogTitle", "DialogDescription", "DialogPanel", "DialogFooter", "DialogClose",
      "AlertDialog", "AlertDialogPopup", "AlertDialogHeader", "AlertDialogTitle", "AlertDialogDescription", "AlertDialogFooter", "AlertDialogClose",
      "Menu", "MenuTrigger", "MenuPopup", "MenuItem", "Field", "FieldLabel", "FieldDescription", "Textarea", "Button", "Card", "CardHeader", "CardTitle", "CardDescription", "CardPanel", "CardFooter"],
  },
  "checkbox-group": {
    layout: "reading", stageMode: "auto", inlineDebug: false,
    components: ["CheckboxGroup", "Checkbox", "Label"],
  },
  group: {
    layout: "reading", stageMode: "auto", inlineDebug: false,
    components: ["Group", "GroupSeparator", "GroupText", "Button", "Toggle", "Input", "ScrollArea"],
  },
  "context-menu": {
    layout: "reading", stageMode: "auto", inlineDebug: false,
    components: ["ContextMenu", "ContextMenuTrigger", "ContextMenuPopup", "ContextMenuGroup", "ContextMenuGroupLabel", "ContextMenuItem",
      "ContextMenuSub", "ContextMenuSubTrigger", "ContextMenuSubPopup", "ContextMenuSeparator", "Badge", "Button", "Kbd"],
  },
  "tag-mentions": {
    layout: "reading", stageMode: "auto", inlineDebug: false,
    components: ["Composer", "Avatar", "AvatarImage", "AvatarFallback", "Badge", "Button", "Kbd"],
  },
  progress: {
    layout: "reading", stageMode: "auto", inlineDebug: false,
    components: ["Progress", "ProgressTrack", "ProgressIndicator", "ProgressLabel", "ProgressValue", "Button", "Card"],
  },
  autocomplete: {
    layout: "reading", stageMode: "auto", inlineDebug: false,
    components: ["Autocomplete", "AutocompleteInput", "AutocompletePopup", "AutocompleteList", "AutocompleteGroup", "AutocompleteGroupLabel", "AutocompleteCollection", "AutocompleteItem", "AutocompleteEmpty", "AutocompleteStatus", "Spinner", "Field", "FieldLabel", "FieldDescription", "Button"],
  },
  avatar: {
    layout: "reading", stageMode: "auto", inlineDebug: false,
    components: ["Avatar", "AvatarImage", "AvatarFallback", "Tooltip", "TooltipProvider", "TooltipTrigger", "TooltipPopup", "Popover", "PopoverTrigger", "PopoverPopup", "PopoverTitle", "Button"],
  },
  accordion: {
    layout: "reading", stageMode: "auto", inlineDebug: false,
    components: ["Accordion", "AccordionItem", "AccordionTrigger", "AccordionPanel", "Badge", "Button"],
  },
  input: {
    layout: "reading", stageMode: "auto", inlineDebug: false,
    components: ["Input", "Field", "FieldLabel", "FieldDescription", "FieldError", "Button"],
  },
  select: {
    layout: "reading", stageMode: "auto", inlineDebug: false,
    components: ["Select", "SelectTrigger", "SelectValue", "SelectPopup", "SelectItem", "SelectGroup", "SelectGroupLabel", "SelectSeparator", "Field", "FieldLabel", "FieldDescription", "Button"],
  },
  navigation: {
    layout: "reading", stageMode: "auto", inlineDebug: false,
    components: ["Button", "ScrollArea"],
  },
  "alert-dialog": {
    layout: "reading", stageMode: "auto", inlineDebug: false,
    components: ["AlertDialog", "AlertDialogTrigger", "AlertDialogPopup", "AlertDialogHeader", "AlertDialogTitle", "AlertDialogDescription", "AlertDialogFooter", "AlertDialogClose", "Button", "Card", "CardDescription", "CardFooter", "CardHeader", "CardPanel", "CardTitle", "Dialog", "DialogClose", "DialogDescription", "DialogFooter", "DialogHeader", "DialogPanel", "DialogPopup", "DialogTitle", "DialogTrigger", "Field", "FieldLabel", "Textarea"],
  },
  button: {
    layout: "reading", stageMode: "auto", inlineDebug: false,
    components: ["Button", "Spinner", "Card", "Field", "Input", "Group", "Progress", "ProgressLabel", "ProgressTrack", "ProgressIndicator", "Table"],
  },
  menu: {
    layout: "wide", stageMode: "auto", inlineDebug: false,
    components: ["Menu", "MenuTrigger", "MenuPopup", "MenuItem", "MenuCheckboxItem", "MenuRadioGroup", "MenuRadioItem", "AlertDialog", "Button", "Badge", "Table"],
  },
  command: {
    layout: "reading", stageMode: "auto", inlineDebug: false,
    components: ["Command", "CommandInput", "CommandList", "CommandDialog", "CommandFooter", "CommandItem", "Card", "Kbd"],
  },
  card: {
    layout: "wide", stageMode: "auto", inlineDebug: false,
    components: ["Card", "CardFrame", "Frame", "Tabs", "Field", "Input", "Select", "Table", "Checkbox", "Pagination", "Empty"],
  },
  "ai-conversation-directory": {
    layout: "wide", stageMode: "fixed-stage", inlineDebug: false,
    components: [
      "AiStateChip", "Button", "DrawerChannelHost", "Message", "PageStatePanel", "Select", "SelectItem",
      "SelectPopup", "SelectTrigger", "SelectValue",
    ],
  },
  "ai-teaching-input": {
    layout: "reading", stageMode: "auto", inlineDebug: false,
    components: [
      "AiStateChip", "Button", "Composer", "Message", "Select", "SelectItem", "SelectPopup", "SelectTrigger",
      "SelectValue", "ToggleGroup", "ToggleGroupItem",
    ],
  },
  "ai-streamed-answer": {
    layout: "reading", stageMode: "fixed-stage", inlineDebug: true,
    components: [
      "AiStateChip", "Button", "CodeBlock", "Message", "MessageScroller",
    ],
  },
  "ai-external-link": {
    layout: "reading", stageMode: "auto", inlineDebug: true,
    components: [
      "Button", "Dialog", "DialogClose", "DialogDescription", "DialogFooter", "DialogHeader", "DialogPopup",
      "DialogTitle", "DialogTrigger", "Field", "FieldLabel", "Input", "Message",
    ],
  },
  "ai-generation-approval": {
    layout: "wide", stageMode: "auto", inlineDebug: false,
    components: [
      "AiStateChip", "Button", "CodeBlock", "Confirmation", "Message", "Select", "SelectItem", "SelectPopup",
      "SelectTrigger", "SelectValue", "Tool", "Trace",
    ],
  },
  "ai-original-attachment": {
    layout: "wide", stageMode: "fixed-stage", inlineDebug: false,
    components: [
      "AiStateChip", "Attachment", "Button", "Message", "PageStatePanel", "Select", "SelectItem", "SelectPopup",
      "SelectTrigger", "SelectValue", "SplitReviewPane",
    ],
  },
  "ai-question-basket": {
    layout: "wide", stageMode: "fixed-stage", inlineDebug: false,
    components: [
      "AiStateChip", "Button", "Badge", "Card", "Checkbox", "Empty", "DrawerChannelHost", "InlineCitation",
      "Select", "SelectItem", "SelectPopup", "SelectTrigger", "SelectValue", "SplitReviewPane",
    ],
  },
  "ai-paper-versions": {
    layout: "wide", stageMode: "fixed-stage", inlineDebug: false,
    components: [
      "Button", "Confirmation", "InlineCitation", "Message", "SplitReviewPane",
    ],
  },
  "ai-work-surface": {
    layout: "full-stage", stageMode: "fixed-stage", inlineDebug: false,
    components: [
      "Button", "Field", "FieldLabel", "InlineCitation", "Input", "LeaveConfirmDialog", "Message",
      "SplitReviewPane", "ToggleGroup", "ToggleGroupItem",
    ],
  },
  "foundations": {
    layout: "wide", stageMode: "auto", inlineDebug: true,
    components: [
      "Card", "Input", "ToggleGroup", "ToggleGroupItem",
      "Button", "Field", "FieldLabel", "PaperStage", "Popover", "PopoverClose", "PopoverDescription",
      "PopoverPopup", "PopoverTitle", "PopoverTrigger", "PortalScope", "PrismRulerShell", "Select", "SelectItem",
      "SelectPopup", "SelectTrigger", "SelectValue", "Switch",
    ],
  },
  "controls": {
    layout: "wide", stageMode: "auto", inlineDebug: true,
    components: [
      "Accordion", "AccordionItem", "AccordionPanel", "AccordionTrigger", "AlertDialog", "AlertDialogClose",
      "AlertDialogDescription", "AlertDialogFooter", "AlertDialogHeader", "AlertDialogPopup", "AlertDialogTitle",
      "AlertDialogTrigger", "Button", "Checkbox", "Combobox", "ComboboxInput", "ComboboxItem", "ComboboxList",
      "ComboboxPopup", "Field", "FieldDescription", "FieldError", "FieldItem", "FieldLabel", "Input", "Radio",
      "RadioGroup", "Select", "SelectItem", "SelectPopup", "SelectTrigger", "SelectValue", "Switch", "Tabs",
      "TabsList", "TabsPanel", "TabsTab", "Textarea", "ToastProvider", "Toggle",
    ],
  },
  "status-labels": {
    layout: "reading", stageMode: "auto", inlineDebug: false,
    components: [
      "Badge", "Button",
    ],
  },
  "top-bar": {
    layout: "full-stage", stageMode: "fixed-stage", inlineDebug: false,
    components: [
      "Button", "Command", "CommandEmpty", "CommandInput", "CommandItem", "CommandList", "CommandPanel",
      "MenuCheckboxItem", "MenuGroup", "MenuGroupLabel", "PopoverClose", "PopoverTitle",
      "Sheet", "SheetHeader", "SheetPanel", "SheetPopup", "SheetTitle", "SheetTrigger", "StatusDotBadge", "TopBar",
      "WorkbenchNavRail", "WorkbenchNavRailItem", "WorkbenchNavTabs", "WorkbenchNotificationMenu",
      "WorkbenchSearchDialog", "WorkbenchSearchTrigger", "WorkbenchUserMenu",
    ],
  },
  "navigation-buttons": {
    layout: "reading", stageMode: "centered-atom", inlineDebug: false,
    components: [
      "Button",
    ],
  },
  "workbench-search": {
    layout: "reading", stageMode: "centered-atom", inlineDebug: false,
    components: [
      "Button", "Command", "CommandEmpty", "CommandInput", "CommandItem", "CommandList", "CommandPanel",
      "WorkbenchSearchDialog", "WorkbenchSearchTrigger",
    ],
  },
  "chapter-tree": {
    layout: "reading", stageMode: "auto", inlineDebug: false,
    components: [
      "Button", "Field", "FieldLabel", "Select", "SelectItem", "SelectPopup", "SelectTrigger", "SelectValue",
      "Tree",
    ],
  },
  "exam-stepper": {
    layout: "reading", stageMode: "auto", inlineDebug: true,
    components: [
      "Button", "Checkbox", "Field", "FieldLabel", "Fieldset", "FieldsetLegend", "Input", "Select", "SelectItem",
      "SelectPopup", "SelectTrigger", "SelectValue", "Stepper",
    ],
  },
  "breadcrumbs": {
    layout: "reading", stageMode: "auto", inlineDebug: false,
    components: [
      "Breadcrumb", "BreadcrumbItem", "BreadcrumbLink", "BreadcrumbList", "BreadcrumbPage", "BreadcrumbSeparator", "BreadcrumbEllipsis",
      "Button", "Menu", "MenuLinkItem", "MenuPopup", "MenuTrigger", "Select", "SelectItem", "SelectPopup", "SelectTrigger", "SelectValue",
    ],
  },
  "tabs": {
    layout: "reading", stageMode: "auto", inlineDebug: false,
    components: [
      "Badge", "Tabs", "TabsList", "TabsPanel", "TabsTab",
    ],
  },
  "pagination": {
    layout: "reading", stageMode: "auto", inlineDebug: false,
    components: [
      "Alert", "AlertAction", "AlertDescription", "Button", "Pagination", "PaginationContent", "PaginationEllipsis",
      "PaginationItem", "PaginationLink", "PaginationNext", "PaginationPrevious", "Select", "SelectItem",
      "SelectPopup", "SelectTrigger", "SelectValue", "Table", "TableBody", "TableCell", "TableHead", "TableHeader", "TableRow", "Toggle",
    ],
  },
  "toolbar": {
    layout: "reading", stageMode: "centered-atom", inlineDebug: false,
    components: [
      "Badge", "Button", "Menu", "MenuItem", "MenuPopup", "MenuTrigger", "ToggleGroup", "ToggleGroupItem",
      "Toolbar", "ToolbarButton", "ToolbarGroup", "ToolbarSeparator", "Tooltip", "TooltipPopup", "TooltipProvider", "TooltipTrigger",
    ],
  },
  "searchable-picker": {
    layout: "reading", stageMode: "auto", inlineDebug: false,
    components: [
      "Badge", "Combobox", "ComboboxChip", "ComboboxChips", "ComboboxChipsInput", "ComboboxEmpty", "ComboboxInput",
      "ComboboxItem", "ComboboxList", "ComboboxPopup", "ComboboxClear", "Button", "Field", "FieldDescription", "FieldLabel",
    ],
  },
  "sliders": {
    layout: "reading", stageMode: "auto", inlineDebug: false,
    components: [
      "Field", "FieldLabel", "NumberField", "NumberFieldDecrement", "NumberFieldGroup", "NumberFieldIncrement",
      "NumberFieldInput", "Slider", "SliderValue",
    ],
  },
  "date-picker": {
    layout: "reading", stageMode: "centered-atom", inlineDebug: false,
    components: [
      "DatePicker",
    ],
  },
  "tags-input": {
    layout: "reading", stageMode: "centered-atom", inlineDebug: false,
    components: [
      "Card", "CardHeader", "CardPanel", "CardTitle", "TagsInput", "Button", "Label", "Empty",
      "EmptyHeader", "EmptyMedia", "EmptyTitle", "EmptyDescription",
    ],
  },
  "editable": {
    layout: "reading", stageMode: "centered-atom", inlineDebug: false,
    components: [
      "Editable",
    ],
  },
  "file-upload": {
    layout: "reading", stageMode: "auto", inlineDebug: false,
    components: [
      "Alert", "AlertDescription", "Button", "Dialog", "DialogClose", "DialogDescription", "DialogFooter",
      "DialogHeader", "DialogPanel", "DialogPopup", "DialogTitle", "FileUpload",
    ],
  },
  "reminders": {
    layout: "reading", stageMode: "centered-atom", inlineDebug: false,
    components: [
      "Badge", "Button", "Card", "Empty", "EmptyDescription", "EmptyHeader", "EmptyMedia", "EmptyTitle",
      "Field", "FieldLabel", "Popover", "PopoverClose", "PopoverDescription", "PopoverPopup",
      "PopoverTitle", "PopoverTrigger", "Select", "SelectItem", "SelectPopup", "SelectTrigger", "SelectValue",
      "ToastProvider", "Toggle", "Tooltip", "TooltipPopup", "TooltipProvider", "TooltipTrigger",
    ],
  },
  "inline-alerts": {
    layout: "reading", stageMode: "auto", inlineDebug: false,
    components: [
      "Alert", "AlertAction", "AlertDescription", "AlertTitle", "Button",
    ],
  },
  "home-overlays": {
    layout: "wide", stageMode: "fixed-stage", inlineDebug: false,
    components: [
      "Card", "CardHeader", "CardPanel", "CardTitle",
      "AlertDialog", "AlertDialogClose", "AlertDialogDescription", "AlertDialogFooter", "AlertDialogHeader",
      "AlertDialogPopup", "AlertDialogTitle", "AlertDialogTrigger", "Button", "ContextMenu", "ContextMenuItem",
      "ContextMenuPopup", "ContextMenuSub", "ContextMenuSubPopup", "ContextMenuSubTrigger", "ContextMenuTrigger",
      "Dialog", "DialogClose", "DialogDescription", "DialogFooter", "DialogHeader", "DialogPanel", "DialogPopup",
      "DialogTitle", "DialogTrigger", "Field", "FieldLabel", "Input", "Menu", "MenuItem", "MenuPopup", "MenuTrigger", "Popover", "PopoverClose",
      "PopoverDescription", "PopoverPopup", "PopoverTitle", "PopoverTrigger", "PreviewCard", "PreviewCardPopup",
      "PreviewCardTrigger", "Select", "SelectItem", "SelectPopup", "SelectTrigger", "SelectValue", "Sheet",
      "SheetDescription", "SheetHeader", "SheetPanel", "SheetPopup", "SheetTitle", "SheetTrigger", "ToastProvider",
    ],
  },
  "scoped-overlays": {
    layout: "wide", stageMode: "fixed-stage", inlineDebug: true,
    components: [
      "Card", "CardDescription", "CardFooter", "CardHeader", "CardPanel", "CardTitle", "Checkbox", "CheckboxGroup",
      "DialogClose", "DialogFooter", "Field", "FieldLabel", "Input", "Label", "PopoverClose",
      "Button", "DatePicker", "Dialog", "DialogDescription", "DialogHeader", "DialogPanel", "DialogPopup",
      "DialogTitle", "DialogTrigger", "Drawer", "DrawerDescription", "DrawerHeader", "DrawerPanel", "DrawerPopup",
      "DrawerTitle", "DrawerTrigger", "Menu", "MenuItem", "MenuPopup", "MenuSub", "MenuSubPopup", "MenuSubTrigger",
      "MenuTrigger", "Popover", "PopoverPopup", "PopoverTitle", "PopoverTrigger", "PortalScope", "Sheet",
      "SheetDescription", "SheetHeader", "SheetPanel", "SheetPopup", "SheetTitle", "SheetTrigger", "ToastProvider",
      "Toggle", "Tooltip", "TooltipPopup", "TooltipProvider", "TooltipTrigger",
    ],
  },
  "inline-submission": {
    layout: "reading", stageMode: "auto", inlineDebug: false,
    components: [
      "Button", "Field", "FieldDescription", "FieldError", "FieldLabel", "Input",
    ],
  },
  "loading-states": {
    layout: "wide", stageMode: "auto", inlineDebug: false,
    components: [
      "Skeleton", "Badge", "Button", "Card", "CardHeader", "CardPanel", "ToggleGroup", "ToggleGroupItem", "Popover",
      "PopoverTrigger", "PopoverPopup", "PopoverTitle", "Progress", "ProgressDotTrack", "ProgressLabel",
      "AgentMessage", "AiMotionMatrix", "StageArtifactShell",
    ],
  },
  "agent-loading": {
    layout: "reading", stageMode: "auto", inlineDebug: false,
    components: [
      "AiMotionMatrix", "AiTaskStateChip", "Button", "ToggleGroup", "ToggleGroupItem", "AgentMessage", "ExecutionTrace", "ToolCallCard", "ApprovalGate",
    ],
  },
  "page-states": {
    layout: "wide", stageMode: "auto", inlineDebug: false,
    components: [
      "Alert", "AlertDescription", "AlertTitle", "Button", "PageStatePanel",
    ],
  },
  "data-textures": {
    layout: "wide", stageMode: "auto", inlineDebug: false,
    components: [
      "Button", "Field", "FieldLabel", "Meter", "MeterIndicator", "MeterLabel", "MeterTrack", "MeterValue",
      "Select", "SelectItem", "SelectPopup", "SelectTrigger", "SelectValue", "Skeleton", "Switch",
    ],
  },
  "indicators": {
    layout: "reading", stageMode: "auto", inlineDebug: true,
    components: [
      "Badge", "Button", "Meter", "MeterIndicator", "MeterLabel", "MeterTrack", "MeterValue", "Progress",
      "ProgressIndicator", "ProgressLabel", "ProgressTrack", "ProgressValue", "Toggle",
    ],
  },
  "data": {
    layout: "wide", stageMode: "auto", inlineDebug: false,
    components: [
      "Button", "DataTable", "FilterBar", "FilterBarActions", "FilterBarBody", "FilterBarChips", "FilterBarHeader",
      "FilterChipOptions", "FilterChipShell", "Pagination", "PaginationContent", "PaginationItem", "PaginationLink",
      "PaginationNext", "PaginationPrevious", "ToggleGroup", "ToggleGroupItem",
    ],
  },
  "reui-data-table": {
    layout: "wide", stageMode: "fixed-stage", inlineDebug: false,
    components: [
      "Button", "DataTable", "Input", "Separator",
    ],
  },
  "filter-list-bulk": {
    layout: "wide", stageMode: "auto", inlineDebug: false,
    components: [
      "BulkActionBar", "Button", "Checkbox", "DataTable", "Field", "FieldLabel", "QueryFilters", "Select",
      "SelectItem", "SelectPopup", "SelectTrigger", "SelectValue",
    ],
  },
  "paper-sortable": {
    layout: "wide", stageMode: "auto", inlineDebug: true,
    components: [
      "Button", "Sortable", "Toggle",
    ],
  },
  "classroom-question": {
    layout: "wide", stageMode: "auto", inlineDebug: false,
    components: [
      "Badge", "Button", "Card", "CardFooter", "CardHeader", "CardPanel", "CardTitle",
      "BasketTrigger", "Collapsible", "CollapsiblePanel", "CollapsibleTrigger",
      "Dialog", "DialogClose", "DialogDescription", "DialogFooter", "DialogHeader", "DialogPanel", "DialogPopup", "DialogTitle", "DialogTrigger",
      "DrawerChannelHost", "DrawerChannelProvider", "useBasketDrawer", "Field", "FieldError", "FieldLabel",
      "Select", "SelectItem", "SelectPopup", "SelectTrigger", "SelectValue", "Skeleton", "Textarea",
      "Table", "TableBody", "TableCell", "TableHead", "TableHeader", "TableRow",
      "Tabs", "TabsList", "TabsPanel", "TabsTab", "Toolbar", "ToolbarButton", "ToolbarGroup",
    ],
  },
  "grading-timeline": {
    layout: "wide", stageMode: "auto", inlineDebug: true,
    components: [
      "Badge", "Button", "Collapsible", "CollapsiblePanel", "CollapsibleTrigger", "Field", "FieldLabel", "Input",
      "Select", "SelectItem", "SelectPopup", "SelectTrigger", "SelectValue", "Timeline",
    ],
  },
  "virtual-list": {
    layout: "wide", stageMode: "fixed-stage", inlineDebug: true,
    components: [
      "Button", "Input", "Toggle", "VirtualList",
    ],
  },
  "resizable-panels": {
    layout: "wide", stageMode: "fixed-stage", inlineDebug: true,
    components: [
      "Button", "Field", "FieldLabel", "NumberField", "NumberFieldDecrement", "NumberFieldGroup",
      "NumberFieldIncrement", "NumberFieldInput", "ResizableHandle", "ResizablePanel", "ResizablePanelGroup",
      "ToggleGroup", "ToggleGroupItem", "ToggleGroupSeparator",
    ],
  },
  "ai-attachment": {
    layout: "wide", stageMode: "fixed-stage", inlineDebug: false,
    components: [
      "AiStateChip", "Attachment", "Button", "Message", "PageStatePanel", "Select", "SelectItem", "SelectPopup",
      "SelectTrigger", "SelectValue", "SplitReviewPane",
    ],
  },
  "ai-composer": {
    layout: "reading", stageMode: "auto", inlineDebug: false,
    components: [
      "AgentComposer", "AiStateChip", "AiTaskStateChip", "Button", "Composer", "Select", "SelectItem", "SelectPopup", "SelectTrigger", "SelectValue",
    ],
  },
  "ai-message-scroller": {
    layout: "reading", stageMode: "fixed-stage", inlineDebug: true,
    components: [
      "AgentMessage", "AgentThread", "AiTaskStateChip", "Button", "Message", "MessageScroller", "MessageScrollerEndButton",
      "MessageScrollerWithSlots", "PromptSuggestions", "Select", "SelectItem", "SelectPopup", "SelectTrigger", "SelectValue",
    ],
  },
  "ai-message": {
    layout: "reading", stageMode: "auto", inlineDebug: false,
    components: [
      "AgentMessage", "AiTaskStateChip", "Avatar", "AvatarFallback", "Button", "ConfidenceBadge", "InlineCitation",
      "LocalAttachmentPreview", "Message", "MessageActions", "MessageFrame", "PromptSuggestions", "Textarea", "Tooltip",
    ],
  },
  "ai-trace": {
    layout: "reading", stageMode: "auto", inlineDebug: false,
    components: [
      "AgentMessage", "AiStateChip", "Button", "ExecutionTrace", "Reasoning", "Select", "SelectItem", "SelectPopup",
      "SelectTrigger", "SelectValue", "Tabs", "TabsList", "TabsPanel", "TabsTab", "Trace",
    ],
  },
  "ai-tool": {
    layout: "reading", stageMode: "auto", inlineDebug: false,
    components: [
      "AgentMessage", "Button", "Select", "SelectItem", "SelectPopup", "SelectTrigger", "SelectValue", "Tool", "ToolCallCard",
    ],
  },
  "ai-confirmation": {
    layout: "reading", stageMode: "auto", inlineDebug: false,
    components: [
      "AgentMessage", "AlertDialog", "AlertDialogPopup", "ApprovalGate", "Button", "Confirmation", "Select",
      "SelectItem", "SelectPopup", "SelectTrigger", "SelectValue", "Textarea",
    ],
  },
  "ai-state-chip": {
    layout: "reading", stageMode: "auto", inlineDebug: true,
    components: [
      "AiStateChip", "Badge", "Button", "Select", "SelectItem", "SelectPopup", "SelectTrigger", "SelectValue",
    ],
  },
  "ai-inline-citation": {
    layout: "reading", stageMode: "centered-atom", inlineDebug: false,
    components: [
      "Button", "InlineCitation", "Select", "SelectItem", "SelectPopup", "SelectTrigger", "SelectValue",
    ],
  },
  "ai-code-block": {
    layout: "reading", stageMode: "auto", inlineDebug: false,
    components: [
      "AiStateChip", "Button", "CodeBlock",
    ],
  },
  "split-review-pane": {
    layout: "wide", stageMode: "fixed-stage", inlineDebug: true,
    components: [
      "Button", "SplitReviewPane", "ToggleGroup", "ToggleGroupItem",
    ],
  },
  "list": {
    layout: "full-stage", stageMode: "fixed-stage", inlineDebug: false,
    components: [
      "AppShell", "Badge", "BasketTrigger", "Button", "Card", "Collapsible", "CollapsiblePanel", "CollapsibleTrigger",
      "Drawer", "DrawerChannelHost", "DrawerClose", "DrawerDescription", "DrawerFooter", "DrawerHeader", "DrawerPanel",
      "DrawerPopup", "DrawerTitle", "DrawerTrigger", "Field", "FieldLabel", "FilterChipShell", "FilterSummaryList", "Input",
      "GradingQueueList", "NumericText", "PageStatePanel", "Select", "SelectItem", "SelectPopup", "SelectTrigger", "SelectValue", "Tabs", "TabsList", "TabsPanel", "TabsTab",
    ],
  },
  "split": {
    layout: "full-stage", stageMode: "fixed-stage", inlineDebug: false,
    components: [
      "AppShell", "Button", "Card", "CardDescription", "CardHeader", "CardPanel", "CardTitle",
      "Dialog", "DialogDescription", "DialogHeader", "DialogPanel", "DialogPopup", "DialogTitle", "DialogTrigger",
      "DrawerChannelHost", "Field", "FieldLabel", "Input", "LayoutSplit", "ToggleGroup",
      "ToggleGroupItem", "ToggleGroupSeparator",
    ],
  },
  "form": {
    layout: "wide", stageMode: "auto", inlineDebug: false,
    components: [
      "AppShell", "Button", "DrawerChannelHost", "Field", "FieldDescription", "FieldError", "FieldLabel", "Input",
      "LayoutForm", "LeaveConfirmDialog", "ProcessHost",
    ],
  },
  "focus": {
    layout: "full-stage", stageMode: "paper", inlineDebug: false,
    components: [
      "AppShell", "Button", "DrawerChannelHost", "Field", "FieldDescription", "FieldError", "FieldLabel", "Input",
      "InspectorSlot", "PaperStage", "Popover", "PopoverClose", "PopoverDescription", "PopoverPopup",
      "PopoverTitle", "PopoverTrigger", "PortalScope", "PrismRulerShell", "Select", "SelectItem", "SelectPopup",
      "SelectTrigger", "SelectValue", "Textarea", "ToggleGroup", "ToggleGroupItem", "ToggleGroupSeparator",
    ],
  },
  "grading": {
    layout: "full-stage", stageMode: "paper", inlineDebug: false,
    components: [
      "Accordion", "AccordionItem", "AccordionPanel", "AccordionTrigger", "AppShell", "Badge", "Button", "Checkbox",
      "Collapsible", "CollapsiblePanel", "CollapsibleTrigger", "DrawerChannelHost", "Field", "FieldDescription",
      "CodeId", "FieldError", "FieldLabel", "GradingProcessStepsTable", "Input", "LayoutSplit", "LeaveConfirmDialog", "LeaveGuardProvider",
      "NumericText", "RubricPointItem", "RubricScoreSummary", "Textarea", "useLeaveGuard",
    ],
  },
  "fixture-overlays": {
    layout: "full-stage", stageMode: "fixed-stage", inlineDebug: false,
    components: [
      "AppShell", "Button", "Checkbox", "DrawerChannelHost", "Field", "FieldLabel", "Input", "LayoutList",
      "LeaveConfirmDialog", "Popover", "PopoverPopup", "PopoverTrigger", "Select", "SelectItem", "SelectPopup",
      "SelectTrigger", "SelectValue", "ToastProvider", "WorkbenchDialog",
    ],
  },
  "states": {
    layout: "wide", stageMode: "auto", inlineDebug: false,
    components: [
      "AppShell", "DrawerChannelHost", "LayoutList", "PageStatePanel",
    ],
  },
  "ai-input-recovery": {
    layout: "reading", stageMode: "fixed-stage", inlineDebug: true,
    components: [
      "Button", "Composer", "Input", "Message", "MessageScroller", "Select", "SelectItem", "SelectPopup",
      "SelectTrigger", "SelectValue",
    ],
  },
  "ai-tool-approval": {
    layout: "wide", stageMode: "auto", inlineDebug: false,
    components: [
      "AiStateChip", "Button", "CodeBlock", "Confirmation", "Message", "Select", "SelectItem", "SelectPopup",
      "SelectTrigger", "SelectValue", "Tool", "Trace",
    ],
  },
  "ai-document-basket": {
    layout: "full-stage", stageMode: "fixed-stage", inlineDebug: false,
    components: [
      "BasketTrigger", "Button", "DrawerChannelHost", "Field", "FieldLabel", "InlineCitation", "Input",
      "LeaveConfirmDialog", "Message", "SplitReviewPane", "ToggleGroup", "ToggleGroupItem",
    ],
  },
  "chart-kpi-strip": {
    layout: "wide", stageMode: "auto", inlineDebug: false,
    components: ["PrismSparkStat", "PrismSparkStatGrid"],
  },
  "chart-trend": {
    layout: "wide", stageMode: "auto", inlineDebug: false,
    components: ["ChartShell", "PrismAreaLineChart"],
  },
  "chart-distribution": {
    layout: "wide", stageMode: "auto", inlineDebug: false,
    components: ["ChartShell", "PrismBarChart"],
  },
  "chart-mastery": {
    layout: "wide", stageMode: "auto", inlineDebug: false,
    components: ["ChartShell", "PrismMasteryHeatmap"],
  },
  "chart-radar": {
    layout: "wide", stageMode: "auto", inlineDebug: false,
    components: ["ChartShell", "PrismRadarChart"],
  },
  "chart-scatter": {
    layout: "wide", stageMode: "auto", inlineDebug: false,
    components: ["ChartShell", "PrismScatterChart", "Checkbox"],
  },
  "chart-donut": {
    layout: "wide", stageMode: "auto", inlineDebug: false,
    components: ["ChartShell", "PrismDonutChart"],
  },
  "chart-ridgeline": {
    layout: "wide", stageMode: "auto", inlineDebug: false,
    components: ["ChartShell", "PrismRidgelineChart"],
  },
  "chart-dumbbell": {
    layout: "wide", stageMode: "auto", inlineDebug: false,
    components: ["ChartShell", "PrismDumbbellChart"],
  },
  "chart-funnel": {
    layout: "wide", stageMode: "auto", inlineDebug: false,
    components: ["ChartShell", "PrismFunnelChart"],
  },
  "chart-combo": {
    layout: "wide", stageMode: "auto", inlineDebug: false,
    components: ["ChartShell", "PrismComboChart"],
  },
  "chart-bullet": {
    layout: "wide", stageMode: "auto", inlineDebug: false,
    components: ["ChartShell", "PrismBulletChart"],
  },
};
