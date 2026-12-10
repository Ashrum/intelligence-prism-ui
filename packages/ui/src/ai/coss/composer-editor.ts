// Adapted from COSS UI registry lib/composer-editor.ts at 106c20b698cad8f7a3f549fd55747a641c8cfd40 (MIT).
"use client";

import { Popover as PopoverPrimitive } from "@base-ui/react/popover";
import type {
  ComponentProps,
  Context,
  KeyboardEvent,
  MouseEvent,
  ReactElement,
  ReactNode,
  RefObject,
} from "react";
import {
  createContext,
  createElement,
  useCallback,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import {
  type ComposerEditorController,
  type ComposerItemValue,
  type ComposerQuery,
  type ComposerSubmitKey,
  type ComposerValue,
  type UseComposerEditorOptions,
  useComposerEditor,
} from "./use-composer-editor.js";

type ComposerEditorOptions = Omit<
  UseComposerEditorOptions,
  "value" | "onValueChange"
> & {
  value?: ComposerValue;
  defaultValue?: ComposerValue;
  onValueChange?: UseComposerEditorOptions["onValueChange"];
  name?: string;
  getSuggestionsAnnouncement?: (count: number) => string;
};

type ComposerContextValue = ComposerEditorController & { reset: () => void };
const ComposerEditorContext: Context<ComposerContextValue | null> =
  createContext<ComposerContextValue | null>(null);

function useComposerEditorContext(): ComposerContextValue | null {
  return useContext(ComposerEditorContext);
}

function useComposerContext(): Pick<
  ComposerContextValue,
  | "value"
  | "isEmpty"
  | "canSubmit"
  | "disabled"
  | "readOnly"
  | "status"
  | "submit"
  | "insertTrigger"
  | "reset"
> {
  const context = useComposerEditorContext();
  if (!context)
    throw new Error("useComposerContext must be used within Composer.");
  const {
    value,
    isEmpty,
    canSubmit,
    disabled,
    readOnly,
    status,
    submit,
    insertTrigger,
    reset,
  } = context;
  return {
    value,
    isEmpty,
    canSubmit,
    disabled,
    readOnly,
    status,
    submit,
    insertTrigger,
    reset,
  };
}

function useComposerAnchorContext():
  | RefObject<HTMLFormElement | null>
  | undefined {
  return useComposerEditorContext()?.rootRef;
}

const emptyValue: ComposerValue = [];

function ComposerEditorProvider({
  value: controlledValue,
  defaultValue = emptyValue,
  onValueChange,
  getSuggestionsAnnouncement,
  children,
  ...options
}: ComposerEditorOptions & { children: ReactNode }): ReactElement {
  const [uncontrolledValue, setUncontrolledValue] = useState(defaultValue);
  const editor = useComposerEditor({
    ...options,
    value: controlledValue ?? uncontrolledValue,
    onValueChange: (nextValue, details) => {
      if (controlledValue === undefined) setUncontrolledValue(nextValue);
      onValueChange?.(nextValue, details);
    },
  });
  const reset = () => editor.reset(defaultValue);
  const resetRef = useRef(reset);
  resetRef.current = reset;
  useEffect(() => {
    const form = editor.rootRef.current?.closest("form");
    if (!form) return;
    const onReset = (event: Event) => {
      queueMicrotask(() => {
        if (!event.defaultPrevented) resetRef.current();
      });
    };
    form.addEventListener("reset", onReset);
    return () => form.removeEventListener("reset", onReset);
  });

  return createElement(
    ComposerEditorContext.Provider,
    { value: { ...editor, reset } },
    createElement(
      ComposerSuggestions,
      { ...editor.suggestions, getSuggestionsAnnouncement },
      children,
    ),
  );
}

type RegisteredItem = { element: HTMLElement; disabled: boolean };
type SuggestionsContextValue = {
  items: readonly ComposerItemValue[];
  listId: string;
  highlightedId: string | undefined;
  inputProps: ComponentProps<"div">;
  registerItem: (id: string, item: RegisteredItem | null) => void;
  registerList: (element: HTMLElement | null) => void;
  highlightItem: (value: ComposerItemValue) => void;
  selectItem: (value: ComposerItemValue, shiftKey: boolean) => void;
};
const ComposerSuggestionsContext: Context<SuggestionsContextValue | null> =
  createContext<SuggestionsContextValue | null>(null);
function useComposerSuggestionsContext(): SuggestionsContextValue | null {
  return useContext(ComposerSuggestionsContext);
}

function defaultAnnouncement(count: number): string {
  return `${count} suggestion${count === 1 ? "" : "s"} available. Use the up and down arrow keys to navigate.`;
}

function ComposerSuggestions({
  enabled,
  items,
  open,
  keepOpenOnShift,
  onOpenChange,
  onItemSelect,
  getSuggestionsAnnouncement = defaultAnnouncement,
  submitOnEmptySuggestions,
  selectSuggestionOnTab,
  isComposing,
  submitOnEnter,
  children,
}: {
  enabled: boolean;
  submitOnEmptySuggestions: boolean;
  selectSuggestionOnTab: boolean;
  isComposing: () => boolean;
  submitOnEnter: ComposerSubmitKey;
  items: readonly ComposerItemValue[];
  open: boolean;
  keepOpenOnShift: boolean;
  onOpenChange: (open: boolean) => void;
  onItemSelect: (item: ComposerItemValue, shiftKey: boolean) => "close" | "keep" | undefined;
  getSuggestionsAnnouncement?: (count: number) => string;
  children?: ReactNode;
}): ReactElement {
  const listId = useId();
  const [highlightedValue, setHighlightedValue] = useState<string>();
  const [registered, setRegistered] = useState<
    ReadonlyMap<string, RegisteredItem>
  >(() => new Map());
  const [listElement, registerList] = useState<HTMLElement | null>(null);
  const registerItem = useCallback(
    (id: string, item: RegisteredItem | null) => {
      setRegistered((previous) => {
        const next = new Map(previous);
        if (item) next.set(id, item);
        else next.delete(id);
        return next;
      });
    },
    [],
  );
  const enabledItems = items.filter(
    (item) =>
      !item.disabled &&
      registered.has(item.id) &&
      !registered.get(item.id)?.disabled,
  );
  const highlightedId =
    enabledItems.find((item) => item.id === highlightedValue)?.id ??
    enabledItems[0]?.id;

  function selectItem(value: ComposerItemValue, shiftKey: boolean): void {
    const item = enabledItems.find((item) => item.id === value.id);
    if (!open || !item) return;
    const result = onItemSelect(item, shiftKey);
    if (!result) return;
    if (result === "close") onOpenChange(false);
    setHighlightedValue(undefined);
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>): void {
    if (
      !open ||
      event.defaultPrevented ||
      (event.target instanceof Element && event.target.closest("[data-composer-token]") !== null) ||
      isComposing() ||
      event.nativeEvent.isComposing ||
      event.nativeEvent.keyCode === 229
    )
      return;
    if (event.key === "Enter" && submitOnEnter === "mod-enter" && (event.ctrlKey || event.metaKey)) return;
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      onOpenChange(false);
      setHighlightedValue(undefined);
    } else if (
      event.key === "Tab" && selectSuggestionOnTab && highlightedId &&
      !event.shiftKey && !event.ctrlKey && !event.metaKey && !event.altKey
    ) {
      // Open Claude UI RichComposerWithMentions uses forward Tab to accept a highlighted option.
      const item = enabledItems.find((option) => option.id === highlightedId);
      if (!item) return;
      event.preventDefault();
      selectItem(item, false);
    } else if (
      event.key === "Tab" ||
      (event.key === "Enter" && event.shiftKey && !keepOpenOnShift)
    ) {
      onOpenChange(false);
    } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (!enabledItems.length) return;
      const direction = event.key === "ArrowDown" ? 1 : -1;
      const index = enabledItems.findIndex((item) => item.id === highlightedId);
      const item =
        enabledItems[
          (index + direction + enabledItems.length) % enabledItems.length
        ];
      if (!item) return;
      setHighlightedValue(item.id);
      registered.get(item.id)?.element.scrollIntoView({ block: "nearest" });
    } else if (event.key === "Enter") {
      if (!enabledItems.length && (event.shiftKey || submitOnEmptySuggestions)) return;
      event.preventDefault();
      const item = enabledItems.find((item) => item.id === highlightedId);
      if (item) selectItem(item, event.shiftKey);
    }
  }

  return createElement(
    ComposerSuggestionsContext.Provider,
    {
      value: {
        items,
        listId,
        highlightedId,
        registerItem,
        registerList,
        inputProps: {
          "aria-autocomplete": enabled ? "list" : undefined,
          "aria-haspopup": enabled ? "listbox" : undefined,
          "aria-controls": open ? listElement?.id || undefined : undefined,
          "aria-activedescendant":
            open && listElement && highlightedId
              ? registered.get(highlightedId)?.element.id || undefined
              : undefined,
          onKeyDown,
        },
        highlightItem: (value) => setHighlightedValue(value.id),
        selectItem,
      },
    },
    createElement(
      PopoverPrimitive.Root,
      {
        open,
        onOpenChange: (nextOpen: boolean) => {
          if (!nextOpen) setHighlightedValue(undefined);
          onOpenChange(nextOpen);
        },
      },
      children,
      createElement(
        "span",
        {
          role: "status",
          "aria-atomic": true,
          style: {
            position: "absolute",
            width: 1,
            height: 1,
            padding: 0,
            margin: -1,
            overflow: "hidden",
            clipPath: "inset(50%)",
            whiteSpace: "nowrap",
          },
        },
        open && listElement && enabledItems.length
          ? getSuggestionsAnnouncement(enabledItems.length)
          : "",
      ),
    ),
  );
}

function useComposerItem(
  value: ComposerItemValue | undefined,
  disabled: boolean,
) {
  const suggestions = useComposerSuggestionsContext();
  const registerItem = suggestions?.registerItem;
  const id = value?.id;
  const ref = useCallback(
    (element: HTMLElement | null) => {
      if (id !== undefined)
        registerItem?.(id, element ? { element, disabled } : null);
    },
    [id, disabled, registerItem],
  );
  const highlighted = id !== undefined && id === suggestions?.highlightedId;
  return {
    ref,
    highlighted,
    props: {
      id:
        id !== undefined && suggestions
          ? `${suggestions.listId}-${encodeURIComponent(id)}`
          : undefined,
      role: suggestions ? "option" : undefined,
      tabIndex: suggestions ? -1 : undefined,
      "aria-selected": suggestions ? highlighted : undefined,
      "aria-disabled": disabled || undefined,
      "data-highlighted": highlighted ? "" : undefined,
      "data-disabled": disabled ? "" : undefined,
      onPointerMove: () => {
        if (!disabled && value) suggestions?.highlightItem(value);
      },
      onClick: (event: MouseEvent<HTMLButtonElement>) => {
        if (!disabled && value) suggestions?.selectItem(value, event.shiftKey);
      },
      onMouseDown: (event: MouseEvent<HTMLButtonElement>) => {
        if (suggestions) event.preventDefault();
      },
    },
  };
}

function focusComposerInput(
  event: MouseEvent<HTMLFormElement>,
  preventDefault: boolean,
): void {
  // React portals bubble through the form without being part of its clickable surface.
  if (event.defaultPrevented || !(event.target instanceof Element) || !event.currentTarget.contains(event.target)) return;
  const interactive = event.target.closest(
    "button, a, input, select, textarea, label, summary, [data-slot='composer-input'], [contenteditable], [role='button'], [role='combobox'], [role='menuitem'], [tabindex]:not([tabindex='-1'])",
  );
  if (
    interactive &&
    interactive !== event.currentTarget &&
    event.currentTarget.contains(interactive)
  )
    return;
  const input = event.currentTarget.querySelector<HTMLElement>(
    '[data-slot="composer-input"]',
  );
  if (!input || input.matches(":disabled, [aria-disabled='true']")) return;
  const appearance = event.currentTarget.dataset.composerAppearance;
  if ((appearance === "dock" || appearance === "conversation") && (preventDefault || event.detail > 0)) {
    input.setAttribute("data-pointer-focus", "");
  }
  if (preventDefault) event.preventDefault();
  input.focus();
}

function useComposerInputLayout(onMeasureScroll?: (viewportHeight: number, contentHeight: number) => void) {
  const editor = useComposerEditorContext();
  const scrollRef = useRef<HTMLDivElement>(null);
  const [input, setInput] = useState<HTMLElement | null>(null);
  const scheduleMeasureRef = useRef<(() => void) | null>(null);
  useLayoutEffect(() => {
    for (const host of editor?.tokenHosts ?? []) {
      const fallback = host.previousElementSibling;
      if (fallback instanceof HTMLElement) fallback.hidden = true;
    }
  }, [editor?.tokenHosts]);
  useLayoutEffect(() => {
    const scroll = scrollRef.current;
    if (!scroll || !input) return;
    const frame = scroll.closest<HTMLElement>('[data-slot="composer"]');
    const viewport = onMeasureScroll && scroll.querySelector<HTMLElement>('[data-slot="scroll-area-viewport"]');
    const controls = new Set<HTMLElement>();
    let animationFrame: number | null = null;

    function scheduleMeasure(): void {
      if (animationFrame !== null) return;
      animationFrame = requestAnimationFrame(() => {
        animationFrame = null;
        measure();
      });
    }

    const observer = new ResizeObserver(scheduleMeasure);

    function measure(): void {
      if (!scroll || !input) return;
      // Observe the groups themselves: their wrapper has no box in compact mode.
      // Reconcile here so conditional controls don't require a new observer.
      const nextControls = new Set(
        frame?.querySelectorAll<HTMLElement>(
          ':scope > [data-slot="composer-actions"] > [data-slot="composer-action-group"]',
        ),
      );
      for (const control of controls) {
        if (!nextControls.has(control)) {
          observer.unobserve(control);
          controls.delete(control);
        }
      }
      for (const control of nextControls) {
        if (!controls.has(control)) {
          observer.observe(control);
          controls.add(control);
        }
      }
      const style = getComputedStyle(input);
      const lineHeight =
        Number.parseFloat(style.lineHeight) ||
        Number.parseFloat(style.fontSize) * 1.2;
      const padding =
        Number.parseFloat(style.paddingTop) +
        Number.parseFloat(style.paddingBottom);
      for (const [property, value] of [
        ["--composer-line-height", `${lineHeight}px`],
        ["--composer-input-padding", `${padding}px`],
      ] as const) {
        if (scroll.style.getPropertyValue(property) !== value) {
          scroll.style.setProperty(property, value);
        }
      }
      if (viewport) onMeasureScroll?.(viewport.clientHeight, viewport.scrollHeight);
      if (!frame || frame.dataset.layout !== "adaptive" || !controls.size) {
        frame?.removeAttribute("data-multiline");
        return;
      }
      const minRows = Number.parseFloat(
        style.getPropertyValue("--composer-min-rows"),
      );
      if (minRows > 1) {
        frame.toggleAttribute("data-multiline", true);
        return;
      }

      // Measure at the narrow, one-line width even after the actions move below.
      // This keeps the layout from oscillating when full-width text fits one line.
      frame.removeAttribute("data-multiline");
      const minHeight = input.style.getPropertyValue("min-height");
      const minHeightPriority = input.style.getPropertyPriority("min-height");
      input.style.setProperty("min-height", "0px", "important");
      const contentHeight = input.scrollHeight;
      if (minHeight) {
        input.style.setProperty("min-height", minHeight, minHeightPriority);
      } else {
        input.style.removeProperty("min-height");
      }
      frame.toggleAttribute(
        "data-multiline",
        contentHeight > lineHeight * 1.5 + padding,
      );
    }
    scheduleMeasureRef.current = scheduleMeasure;
    measure();
    observer.observe(input);
    if (viewport) observer.observe(viewport);
    if (frame) observer.observe(frame);
    input.addEventListener("input", scheduleMeasure);
    window.addEventListener("resize", scheduleMeasure);
    document.fonts.addEventListener("loadingdone", scheduleMeasure);
    return () => {
      scheduleMeasureRef.current = null;
      if (animationFrame !== null) cancelAnimationFrame(animationFrame);
      observer.disconnect();
      input.removeEventListener("input", scheduleMeasure);
      window.removeEventListener("resize", scheduleMeasure);
      document.fonts.removeEventListener("loadingdone", scheduleMeasure);
    };
  }, [input, onMeasureScroll]);
  // Controlled drafts, layout props, and conditional actions can change without
  // an input event. Coalesce these commits with input and resize notifications.
  useLayoutEffect(() => {
    scheduleMeasureRef.current?.();
  });
  return { scrollRef, inputRef: setInput };
}

export {
  type ComposerChangeDetails,
  type ComposerItemValue,
  type ComposerPart,
  type ComposerQuery,
  type ComposerTokenPart,
  type ComposerTrigger,
  type ComposerValue,
  getComposerText,
  useComposerFilter,
} from "./use-composer-editor.js";
export type { ComposerEditorOptions };
export {
  ComposerEditorProvider,
  focusComposerInput,
  useComposerAnchorContext,
  useComposerContext,
  useComposerEditorContext,
  useComposerInputLayout,
  useComposerItem,
  useComposerSuggestionsContext,
};
