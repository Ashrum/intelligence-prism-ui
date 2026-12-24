// Adapted from COSS UI registry hooks/use-composer-editor.ts at 106c20b698cad8f7a3f549fd55747a641c8cfd40 (MIT).
"use client";

import { Autocomplete as AutocompletePrimitive } from "@base-ui/react/autocomplete";
import type {
  ComponentProps,
  FormEvent,
  KeyboardEvent,
  RefObject,
} from "react";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { flushSync } from "react-dom";
import {
  COMPOSER_CLIPBOARD_TYPE,
  normalizeComposerValue,
  parseComposerClipboard,
  writeComposerClipboard,
  type ComposerClipboardPolicy,
} from "./composer-clipboard.js";
import {
  type ActiveQuery,
  type ComposerItemValue,
  type ComposerPart,
  type ComposerQuery,
  type ComposerSelection,
  type ComposerSnapshot,
  type ComposerTokenPart,
  type ComposerTrigger,
  type ComposerValue,
  currentQuery,
  equalValue,
  getComposerText,
  getFilteredItems,
  hasVisibleItems,
  insertItem,
  insertPlainText,
  pastedTextToken,
  readSelectionValue,
  readSelection,
  readToken,
  readValue,
  restoreSelection,
  writeValue,
} from "./composer-document.js";
import { continuesPastQuery } from "./composer-query.js";

type ComposerChangeDetails = {
  reason: "input" | "selection" | "history" | "reset";
};
export type ComposerSubmitKey = "desktop" | "always" | "never" | "mod-enter";

type UseComposerEditorOptions = {
  value: ComposerValue;
  onValueChange: (value: ComposerValue, details: ComposerChangeDetails) => void;
  onSubmit?: (value: ComposerValue) => void;
  clipboard: ComposerClipboardPolicy;
  onQueryChange?: (query: ComposerQuery | null) => void;
  onAction?: (item: ComposerItemValue, query: ComposerQuery) => void;
  onEscape?: () => void;
  validateItem?: (item: ComposerItemValue) => boolean;
  pasteAsFileThreshold?: number;
  submitOnEmptySuggestions?: boolean;
  selectSuggestionOnTab?: boolean;
  keepMentionsOpenOnShift?: boolean;
  triggers?: readonly ComposerTrigger[];
  disabled?: boolean;
  readOnly?: boolean;
  submitDisabled?: boolean;
  allowEmpty?: boolean;
  submitOnEnter?: ComposerSubmitKey;
};

type ComposerEditorController = {
  value: ComposerValue;
  inputProps: ComponentProps<"div">;
  formProps: Pick<ComponentProps<"form">, "onSubmit">;
  rootRef: RefObject<HTMLFormElement | null>;
  isEmpty: boolean;
  isTextarea: boolean;
  isComposing: boolean;
  canSubmit: boolean;
  disabled: boolean;
  readOnly: boolean;
  commitComposition: () => boolean;
  submit: () => void;
  insertTrigger: (character: string) => void;
  reset: (value?: ComposerValue) => void;
  removeTokens: (match: (token: ComposerTokenPart, host: HTMLSpanElement) => boolean) => void;
  status: "ready" | "loading" | "error";
  tokenHosts: readonly HTMLSpanElement[];
  activeTrigger: string | undefined;
  suggestions: {
    enabled: boolean;
    submitOnEmptySuggestions: boolean;
    selectSuggestionOnTab: boolean;
    items: readonly ComposerItemValue[];
    open: boolean;
    keepOpenOnShift: boolean;
    onOpenChange: (open: boolean) => void;
    onItemSelect: (item: ComposerItemValue, shiftKey: boolean) => "close" | "keep" | undefined;
    isComposing: () => boolean;
    submitOnEnter: ComposerSubmitKey;
  };
};

function isCompositionInput(event: InputEvent) {
  return event.isComposing || /composition/i.test(event.inputType);
}

export function useComposerEditor({
  value,
  onValueChange,
  onSubmit,
  clipboard,
  onQueryChange,
  onAction,
  onEscape,
  validateItem,
  pasteAsFileThreshold = 0,
  submitOnEmptySuggestions = false,
  selectSuggestionOnTab = false,
  keepMentionsOpenOnShift = false,
  triggers = [],
  disabled = false,
  readOnly = false,
  submitDisabled = false,
  allowEmpty = false,
  submitOnEnter = "always",
}: UseComposerEditorOptions): ComposerEditorController {
  const inputRef = useRef<HTMLDivElement>(null);
  const [inputElement, setInputElement] = useState<HTMLDivElement | null>(null);
  const setInputRef = useCallback((element: HTMLDivElement | null): void => {
    inputRef.current = element;
    setInputElement(element);
  }, []);
  const isTextarea = inputElement?.tagName === "TEXTAREA";
  const history = useRef<{
    current: ComposerSnapshot;
    past: ComposerSnapshot[];
    future: ComposerSnapshot[];
    inputType: string;
    timestamp: number;
  }>({
    current: { value, selection: null },
    past: [],
    future: [],
    inputType: "",
    timestamp: 0,
  });
  const pendingInput = useRef({
    type: "",
    selection: null as ComposerSelection | null,
  });
  const lastSelection = useRef<ComposerSelection | null>(null);
  const historyAction = useRef<(direction: "undo" | "redo") => void>(() => {});
  const rootRef = useRef<HTMLFormElement>(null);
  const composing = useRef(false);
  const cancelledComposition = useRef(false);
  const [isComposing, setIsComposing] = useState(false);
  // Preedit text is visible before the controlled owner receives a committed revision.
  const [hasPreeditText, setHasPreeditText] = useState(false);
  const compositionValue = useRef(value);
  const ignoreCompositionInput = useRef(false);
  const dismissedQuery = useRef<string | null>(null);
  const keptQueryNode = useRef<Text | null>(null);
  const queryAction = useRef<() => void>(() => {});
  const [query, setQuery] = useState<ActiveQuery | null>(null);
  const dispatchSubmit = useRef<(cleaned?: ComposerValue) => void>(() => {});
  const [tokenHosts, setTokenHosts] = useState<HTMLSpanElement[]>([]);
  const [, forceReconcile] = useState(0);
  const trigger = triggers.find((item) => item.character === query?.character);
  const { contains } = useComposerFilter();
  const options = getFilteredItems(trigger, query, contains);
  const open =
    !isTextarea &&
    !isComposing &&
    !disabled &&
    !readOnly &&
    Boolean(query) &&
    (query?.spaceAfter
      ? options.some((item) => continuesPastQuery(item.label, query.text))
      : hasVisibleItems(trigger, options));
  const text = getComposerText(value);
  const isEmpty = !text;
  const hasContent = allowEmpty || Boolean(text.trim());
  const canSubmit = !disabled && !readOnly && !submitDisabled && (hasContent || hasPreeditText);
  const onQueryChangeRef = useRef(onQueryChange);
  onQueryChangeRef.current = onQueryChange;
  const queryCharacter = query?.character;
  const queryText = query?.text;
  const queryKey = query?.key;

  const syncTokenHosts = useCallback((input: HTMLDivElement): void => {
    const next = Array.from(
      input.querySelectorAll<HTMLSpanElement>(
        '[data-slot="composer-token-renderer"]',
      ),
    );
    setTokenHosts((previous) =>
      previous.length === next.length &&
      previous.every((host, index) => host === next[index])
        ? previous
        : next,
    );
  }, []);

  useEffect(() => {
    onQueryChangeRef.current?.(
      queryCharacter && queryText !== undefined && queryKey
        ? { character: queryCharacter, text: queryText, key: queryKey }
        : null,
    );
  }, [queryCharacter, queryText, queryKey]);

  useEffect(() => {
    if (
      query &&
      (disabled ||
        readOnly ||
        !triggers.some((item) => item.character === query.character))
    )
      setQuery(null);
  }, [disabled, readOnly, query, triggers]);

  useLayoutEffect(() => {
    const input = inputElement;
    if (!input || input instanceof HTMLTextAreaElement || disabled || readOnly)
      return;
    const initializeCaret = (): void => {
      if (composing.current || readValue(input).length > 0) return;
      input.ownerDocument.getSelection()?.setBaseAndExtent(input, 0, input, 0);
    };
    // Initialize before focusin, while the drawer's temporary focus geometry is
    // still applied, so Safari doesn't pan to reveal the empty editor's caret.
    input.addEventListener("focus", initializeCaret);
    return () => input.removeEventListener("focus", initializeCaret);
  }, [inputElement, disabled, readOnly]);

  useEffect(() => {
    const input = inputElement;
    if (!input || input instanceof HTMLTextAreaElement) return;
    const beforeInput = (event: InputEvent) => {
      if (event.defaultPrevented) return;
      if (disabled || readOnly || event.inputType.startsWith("format") ||
        (cancelledComposition.current && isCompositionInput(event))) {
        event.preventDefault();
        return;
      }
      if (cancelledComposition.current && event.isTrusted) {
        // A cancelled IME may never deliver compositionend after focus moves.
        ignoreCompositionInput.current = false;
      }
      if (
        event.inputType === "historyUndo" ||
        event.inputType === "historyRedo"
      ) {
        event.preventDefault();
        historyAction.current(
          event.inputType === "historyUndo" ? "undo" : "redo",
        );
      } else if (!composing.current) {
        pendingInput.current = {
          type: event.inputType,
          selection: readSelection(input),
        };
      }
    };
    input.addEventListener("beforeinput", beforeInput);
    return () => input.removeEventListener("beforeinput", beforeInput);
  }, [inputElement, disabled, readOnly]);

  useLayoutEffect(() => {
    const input = inputElement;
    if (!input || input instanceof HTMLTextAreaElement) return;
    const owner = input.ownerDocument;
    const copy = (event: ClipboardEvent) => {
      if (event.defaultPrevented || !event.clipboardData) return;
      if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) return;
      const selection = owner.getSelection();
      if (!selection?.rangeCount || selection.isCollapsed) return;
      const range = selection.getRangeAt(0);
      const contained = input.contains(range.startContainer) && input.contains(range.endContainer);
      if (event.type === "cut" && contained && event.target instanceof Node && input.contains(event.target)) return;
      if (!contained && !Array.from(input.querySelectorAll("[data-composer-token]"))
        .some((token) => range.intersectsNode(token))) return;
      // Chrome can send copy to a node outside the editor for a spanning Range.
      // Serialize only the editor intersection when a reference is selected.
      event.preventDefault();
      writeComposerClipboard(event.clipboardData, readSelectionValue(input, range), clipboard);
    };
    owner.addEventListener("copy", copy);
    owner.addEventListener("cut", copy);
    return () => {
      owner.removeEventListener("copy", copy);
      owner.removeEventListener("cut", copy);
    };
  }, [inputElement, clipboard]);

  useEffect(() => {
    const onSelectionChange = () => {
      const input = inputRef.current;
      if (input && document.activeElement === input && !composing.current) {
        lastSelection.current = readSelection(input);
        queryAction.current();
      }
    };
    document.addEventListener("selectionchange", onSelectionChange);
    return () =>
      document.removeEventListener("selectionchange", onSelectionChange);
  }, []);

  // Check each commit, including edits the controlled owner rejects without changing value.
  useLayoutEffect(() => {
    const input = inputRef.current;
    if (!input) return;
    const expected: ComposerValue =
      input instanceof HTMLTextAreaElement
        ? getComposerText(value)
          ? [{ type: "text", text: getComposerText(value) }]
          : []
        : value;
    if (composing.current) {
      const authorityChanged = !equalValue(compositionValue.current, expected);
      if (!authorityChanged && !disabled && !readOnly) return;
      composing.current = false;
      cancelledComposition.current = true;
      setHasPreeditText(false);
      ignoreCompositionInput.current = true;
      setIsComposing(false);
      setQuery(null);
      lastSelection.current = null;
      pendingInput.current = { type: "", selection: null };
      history.current = {
        current: { value: expected, selection: null },
        past: [],
        future: [],
        inputType: "",
        timestamp: 0,
      };
      writeValue(input, expected);
      syncTokenHosts(input);
      if (input instanceof HTMLTextAreaElement) {
        input.disabled = disabled;
        input.readOnly = readOnly;
      }
      return;
    }
    if (!equalValue(history.current.current.value, expected)) {
      lastSelection.current = null;
      history.current = {
        current: { value: expected, selection: null },
        past: [],
        future: [],
        inputType: "",
        timestamp: 0,
      };
    }
    if (!equalValue(readValue(input), expected)) {
      // A retained DOM selection can still be inside the editor after the user focuses an external control.
      // Restoring that selection would focus the editor again during an ordinary host update.
      const selection = input.ownerDocument.activeElement === input ? readSelection(input) : null;
      writeValue(input, expected);
      restoreSelection(input, selection);
      setQuery(null);
      dismissedQuery.current = null;
    }
    syncTokenHosts(input);
    if (input instanceof HTMLTextAreaElement) {
      input.disabled = disabled;
      input.readOnly = readOnly;
    }
  });

  const updateQuery = (): void => {
    const input = inputRef.current;
    const next =
      input &&
      !composing.current &&
      document.activeElement === input &&
      triggers.length > 0 &&
      !disabled &&
      !readOnly &&
      !(input instanceof HTMLTextAreaElement)
        ? currentQuery(input, triggers)
        : null;
    if (!next || next.key !== dismissedQuery.current)
      dismissedQuery.current = null;
    const active = next?.key === dismissedQuery.current ? null : next;
    setQuery((previous) =>
      previous?.key === active?.key && previous?.node === active?.node
        ? previous
        : active,
    );
  };

  queryAction.current = updateQuery;

  const dismissSuggestions = (): void => {
    dismissedQuery.current = query?.key ?? null;
    setQuery(null);
  };

  const publish = (reason: ComposerChangeDetails["reason"] = "input"): void => {
    const input = inputRef.current;
    if (!input || composing.current || disabled || readOnly) return;
    const next = readValue(input);
    lastSelection.current = readSelection(input);
    if (!(input instanceof HTMLTextAreaElement)) {
      const previous = history.current;
      if (!equalValue(previous.current.value, next)) {
        const before = pendingInput.current;
        const now = Date.now();
        const group =
          reason === "input" &&
          /^(insertText|deleteContentBackward|deleteContentForward)$/.test(
            before.type,
          ) &&
          previous.inputType === before.type &&
          now - previous.timestamp < 1000 &&
          before.selection?.anchor === previous.current.selection?.anchor &&
          before.selection?.focus === previous.current.selection?.focus;
        if (!group)
          previous.past.push({
            ...previous.current,
            selection: before.selection,
          });
        if (previous.past.length > 100) previous.past.shift();
        previous.future = [];
        previous.current = { value: next, selection: lastSelection.current };
        previous.inputType = before.type;
        previous.timestamp = now;
      }
      pendingInput.current = { type: "", selection: null };
    }
    if (!equalValue(next, value)) onValueChange(next, { reason });
    forceReconcile((revision) => revision + 1);
    syncTokenHosts(input);
    dismissedQuery.current = null;
    updateQuery();
  };

  function removeTokens(match: (token: ComposerTokenPart, host: HTMLSpanElement) => boolean) {
    const input = inputRef.current;
    if (!input || input instanceof HTMLTextAreaElement || disabled || readOnly || composing.current) return;
    const tokens = Array.from(input.querySelectorAll<HTMLSpanElement>("[data-composer-token]")).filter((host) => {
      const type = host.dataset.composerToken;
      return (type === "mention" || type === "action") && match(readToken(host, type), host);
    });
    if (!tokens.length) return;

    const selection = input.ownerDocument.activeElement === input
      ? readSelection(input) ?? lastSelection.current
      : lastSelection.current;
    input.focus({ preventScroll: true });
    if (selection) restoreSelection(input, selection);
    else input.ownerDocument.getSelection()?.collapse(input, input.childNodes.length);
    pendingInput.current = { type: "deleteComposerToken", selection: readSelection(input) };
    // The live range follows removed nodes. Publish through the editor so undo and controlled drafts behave like Backspace.
    for (const host of tokens) host.remove();
    publish();
  }

  function removeQueryText(query: ActiveQuery) {
    const range = query.node.ownerDocument.createRange();
    range.setStart(query.node, query.start);
    range.setEnd(query.node, query.end);
    range.deleteContents();
    range.collapse(true);
    const selection = query.node.ownerDocument.getSelection();
    selection?.removeAllRanges();
    selection?.addRange(range);
  }

  function cancelKeptQuery(): ComposerValue | undefined {
    const input = inputRef.current;
    const node = keptQueryNode.current;
    keptQueryNode.current = null;
    // The retained query starts immediately after the separator inserted with the mention.
    if (query?.start !== 1 || query.node !== node || !input?.contains(node)) return;
    pendingInput.current = { type: "selection", selection: readSelection(input) };
    removeQueryText(query);
    const cleaned = readValue(input);
    publish("selection");
    return cleaned;
  }

  const selectItem = (suggestion: ComposerItemValue, shiftKey: boolean): "close" | "keep" | undefined => {
    const input = inputRef.current;
    if (
      disabled ||
      readOnly ||
      composing.current ||
      suggestion.disabled ||
      (validateItem && !validateItem(suggestion)) ||
      !query ||
      !input?.contains(query.node)
    )
      return;
    if (suggestion.type === "retry") {
      onAction?.(suggestion, query);
      return;
    }
    pendingInput.current = {
      type: "selection",
      selection: readSelection(input),
    };
    if (suggestion.type === "action" && onAction) {
      removeQueryText(query);
      publish("selection");
      setQuery(null);
      onAction(suggestion, query);
      return "close";
    }
    const keepOpen = keepMentionsOpenOnShift && query.character === "@" && shiftKey;
    keptQueryNode.current = insertItem(input, query, suggestion, keepOpen);
    publish("selection");
    if (keepOpen) return "keep";
    setQuery(null);
    return "close";
  };

  const insertTrigger = (character: string): void => {
    const input = inputRef.current;
    if (
      !input ||
      input instanceof HTMLTextAreaElement ||
      disabled ||
      readOnly ||
      composing.current ||
      !triggers.some((trigger) => trigger.character === character)
    )
      return;
    const text = getComposerText(readValue(input));
    const selection = readSelection(input) ??
      lastSelection.current ?? {
        anchor: text.length,
        focus: text.length,
      };
    input.focus({ preventScroll: true });
    restoreSelection(input, selection);
    const start = Math.min(selection.anchor, selection.focus);
    const end = Math.max(selection.anchor, selection.focus);
    const preceding = text.slice(0, start);
    const following = text.slice(end);
    const prefix = preceding && !/\s$/u.test(preceding) ? " " : "";
    const suffix = following && !/^\s/u.test(following) ? " " : "";
    pendingInput.current = { type: "trigger", selection: readSelection(input) };
    insertPlainText(input, `${prefix}${character}${suffix}`);
    if (suffix) {
      const caret = start + prefix.length + character.length;
      restoreSelection(input, { anchor: caret, focus: caret });
    }
    publish();
    lastSelection.current = readSelection(input);
  };

  historyAction.current = (direction) => {
    const input = inputRef.current;
    if (
      !input ||
      input instanceof HTMLTextAreaElement ||
      disabled ||
      readOnly ||
      composing.current
    )
      return;
    const state = history.current;
    const source = direction === "undo" ? state.past : state.future;
    const destination = direction === "undo" ? state.future : state.past;
    const snapshot = source.pop();
    if (!snapshot) return;
    destination.push({
      value: readValue(input),
      selection: readSelection(input),
    });
    const restored = normalizeComposerValue(snapshot.value, clipboard);
    state.current = { ...snapshot, value: restored };
    state.inputType = "";
    writeValue(input, restored);
    restoreSelection(input, snapshot.selection);
    onValueChange(restored, { reason: "history" });
    forceReconcile((revision) => revision + 1);
    syncTokenHosts(input);
    dismissSuggestions();
  };

  dispatchSubmit.current = (cleaned) => {
    if (!canSubmit || composing.current || (cleaned && !equalValue(value, cleaned))) return;
    dismissSuggestions();
    onSubmit?.(value);
  };

  const performSubmit = (): void => {
    if (!canSubmit || composing.current) return;
    let cleaned: ComposerValue | undefined;
    if (keptQueryNode.current) {
      // Publish the cleanup before submitting so the controlled owner supplies the current revision.
      flushSync(() => { cleaned = cancelKeptQuery(); });
    }
    dispatchSubmit.current(cleaned);
  };

  // Both Send and the text-only fallback must commit the IME buffer before
  // capturing a revision. A controlled owner may reject the edit during blur.
  const commitComposition = (): boolean => {
    if (!composing.current) return true;
    const input = inputRef.current;
    if (!input) return false;
    let committed: ComposerValue | undefined;
    flushSync(() => {
      input.blur();
      committed = readValue(input);
    });
    return !composing.current && !cancelledComposition.current && inputRef.current === input &&
      committed !== undefined && equalValue(committed, readValue(input));
  };

  const submit = (): void => {
    if (!canSubmit || !commitComposition()) return;
    const root = rootRef.current;
    if (root instanceof HTMLFormElement) root.requestSubmit();
    else performSubmit();
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    if (
      event.defaultPrevented ||
      (event.target instanceof Element && event.target.closest("[data-composer-token]") !== null) ||
      composing.current ||
      event.nativeEvent.isComposing ||
      event.nativeEvent.keyCode === 229
    )
      return;
    if (
      !(event.currentTarget instanceof HTMLTextAreaElement) &&
      (event.metaKey || event.ctrlKey) &&
      !event.altKey &&
      (event.key.toLowerCase() === "z" ||
        (event.ctrlKey && event.key.toLowerCase() === "y"))
    ) {
      event.preventDefault();
      historyAction.current(
        event.shiftKey || event.key.toLowerCase() === "y" ? "redo" : "undo",
      );
      return;
    }
    if (
      event.key === "Enter" &&
      canSubmit &&
      !event.shiftKey &&
      (submitOnEnter === "always" ||
        (submitOnEnter === "mod-enter" && (event.metaKey || event.ctrlKey)) ||
        (submitOnEnter === "desktop" &&
          window.matchMedia("(pointer: fine)").matches))
    ) {
      event.preventDefault();
      submit();
    } else if (event.key === "Escape" && !open && onEscape && !disabled) {
      event.preventDefault();
      event.stopPropagation();
      onEscape();
    }
  };

  return {
    value,
    isEmpty,
    isTextarea,
    isComposing,
    canSubmit,
    disabled,
    readOnly,
    tokenHosts,
    commitComposition,
    submit,
    insertTrigger,
    removeTokens,
    rootRef,
    reset: (next = []) => {
      lastSelection.current = null;
      history.current = {
        current: { value: next, selection: null },
        past: [],
        future: [],
        inputType: "",
        timestamp: 0,
      };
      dismissSuggestions();
      onValueChange(next, { reason: "reset" });
      forceReconcile((revision) => revision + 1);
    },
    formProps: {
      onSubmit: (event: FormEvent<HTMLFormElement>) => {
        if (event.defaultPrevented || event.target !== event.currentTarget)
          return;
        event.preventDefault();
        performSubmit();
      },
    },
    inputProps: {
      ref: setInputRef,
      contentEditable: isTextarea ? undefined : !disabled && !readOnly,
      role: "textbox",
      tabIndex: disabled ? -1 : 0,
      suppressContentEditableWarning: true,
      "aria-disabled": disabled || undefined,
      "aria-readonly": readOnly || undefined,
      "aria-multiline": true,
      onKeyDown,
      onKeyUp: (event) => {
        if (!event.defaultPrevented && !composing.current) updateQuery();
      },
      onClick: updateQuery,
      onFocus: updateQuery,
      onBlur: (event) => {
        lastSelection.current =
          readSelection(event.currentTarget) ?? lastSelection.current;
        dismissedQuery.current = null;
        setQuery(null);
      },
      onInput: (event) => {
        const cancelled = cancelledComposition.current &&
          (ignoreCompositionInput.current || isCompositionInput(event.nativeEvent as InputEvent));
        if (cancelled) forceReconcile((revision) => revision + 1);
        if (cancelled || ignoreCompositionInput.current) return;
        if (composing.current) {
          if (!hasContent) setHasPreeditText(Boolean(getComposerText(readValue(event.currentTarget)).trim()));
          return;
        }
        publish();
      },
      onCompositionStart: () => {
        if (disabled || readOnly) return;
        cancelledComposition.current = false;
        ignoreCompositionInput.current = false;
        pendingInput.current = {
          type: "composition",
          selection: inputRef.current ? readSelection(inputRef.current) : null,
        };
        composing.current = true;
        setIsComposing(true);
        compositionValue.current = value;
        setQuery(null);
      },
      onCompositionUpdate: (event) => {
        if (composing.current && !hasContent) setHasPreeditText(Boolean(event.data?.trim()));
      },
      onCompositionEnd: () => {
        setHasPreeditText(false);
        if (cancelledComposition.current) {
          cancelledComposition.current = false;
          composing.current = false;
          setIsComposing(false);
          setQuery(null);
          ignoreCompositionInput.current = true;
          queueMicrotask(() => {
            ignoreCompositionInput.current = false;
          });
          forceReconcile((revision) => revision + 1);
          return;
        }
        composing.current = false;
        setIsComposing(false);
        ignoreCompositionInput.current = true;
        queueMicrotask(() => {
          ignoreCompositionInput.current = false;
        });
        if (equalValue(compositionValue.current, value)) publish();
        forceReconcile((revision) => revision + 1);
      },
      onCut: (event) => {
        if (
          event.defaultPrevented ||
          event.currentTarget instanceof HTMLTextAreaElement
        )
          return;
        const selection = window.getSelection();
        if (
          !selection?.rangeCount ||
          selection.isCollapsed ||
          !event.currentTarget.contains(selection.anchorNode) ||
          !event.currentTarget.contains(selection.focusNode)
        )
          return;
        event.preventDefault();
        const copiedValue = readSelectionValue(event.currentTarget, selection.getRangeAt(0));
        writeComposerClipboard(event.clipboardData, copiedValue, clipboard);
        if (disabled || readOnly || composing.current) return;
        pendingInput.current = {
          type: "cut",
          selection: readSelection(event.currentTarget),
        };
        selection.getRangeAt(0).deleteContents();
        publish();
      },
      onPaste: (event) => {
        if (
          event.defaultPrevented ||
          event.currentTarget instanceof HTMLTextAreaElement
        )
          return;
        event.preventDefault();
        if (disabled || readOnly || composing.current) return;
        pendingInput.current = {
          type: "paste",
          selection: readSelection(event.currentTarget),
        };
        const pastedValue = parseComposerClipboard(
          event.clipboardData.getData(COMPOSER_CLIPBOARD_TYPE),
          clipboard,
        );
        if (pastedValue) {
          const selection = window.getSelection();
          if (
            !selection?.rangeCount ||
            !event.currentTarget.contains(selection.anchorNode) ||
            !event.currentTarget.contains(selection.focusNode)
          )
            return;
          const range = selection.getRangeAt(0);
          range.deleteContents();
          const fragment = document.createElement("div");
          writeValue(fragment, pastedValue);
          const nodes = Array.from(fragment.childNodes).filter(
            (node) =>
              !(
                node instanceof HTMLElement &&
                node.hasAttribute("data-composer-placeholder")
              ),
          );
          const last = nodes.at(-1);
          for (const node of nodes.reverse()) range.insertNode(node);
          if (last) range.setStartAfter(last);
          range.collapse(true);
          selection.removeAllRanges();
          selection.addRange(range);
        } else {
          const text = event.clipboardData.getData("text/plain");
          const collapse = pasteAsFileThreshold > 0 && text.length > pasteAsFileThreshold &&
            !event.clipboardData.types.includes("text/html") && !event.clipboardData.files.length;
          insertPlainText(event.currentTarget, text, collapse ? pastedTextToken(crypto.randomUUID(), text) : undefined);
        }
        publish();
      },
      onDrop: (event) => {
        if (
          event.defaultPrevented ||
          event.currentTarget instanceof HTMLTextAreaElement
        )
          return;
        event.preventDefault();
        if (disabled || readOnly || composing.current) return;
        const text = event.dataTransfer.getData("text/plain");
        if (!text) return;
        const documentWithCaret = document as Document & {
          caretPositionFromPoint?: (
            x: number,
            y: number,
          ) => { offsetNode: Node; offset: number } | null;
          caretRangeFromPoint?: (x: number, y: number) => Range | null;
        };
        const position = documentWithCaret.caretPositionFromPoint?.(
          event.clientX,
          event.clientY,
        );
        const range = documentWithCaret.caretRangeFromPoint?.(
          event.clientX,
          event.clientY,
        );
        const node = position?.offsetNode ?? range?.startContainer;
        const offset = position?.offset ?? range?.startOffset;
        if (
          !node ||
          offset === undefined ||
          !event.currentTarget.contains(node)
        )
          return;
        const token = (
          node instanceof Element ? node : node.parentElement
        )?.closest("[data-composer-token]");
        if (token) {
          const afterToken = document.createRange();
          afterToken.setStartAfter(token);
          afterToken.collapse(true);
          const selection = window.getSelection();
          selection?.removeAllRanges();
          selection?.addRange(afterToken);
        } else {
          window.getSelection()?.collapse(node, offset);
        }
        event.currentTarget.focus({ preventScroll: true });
        pendingInput.current = {
          type: "drop",
          selection: readSelection(event.currentTarget),
        };
        insertPlainText(event.currentTarget, text);
        publish();
      },
    },
    status: trigger?.status ?? "ready",
    activeTrigger: query?.character,
    suggestions: {
      isComposing: () => composing.current,
      submitOnEnter,
      submitOnEmptySuggestions,
      selectSuggestionOnTab,
      enabled:
        triggers.length > 0 &&
        !isTextarea &&
        !isComposing &&
        !disabled &&
        !readOnly,
      items: options,
      open,
      keepOpenOnShift: keepMentionsOpenOnShift && query?.character === "@",
      onOpenChange: (nextOpen) => {
        if (nextOpen) return;
        cancelKeptQuery();
        dismissSuggestions();
      },
      onItemSelect: selectItem,
    },
  };
}

export const useComposerFilter: typeof AutocompletePrimitive.useFilter =
  AutocompletePrimitive.useFilter;
export {
  type ComposerChangeDetails,
  type ComposerEditorController,
  type ComposerItemValue,
  type ComposerPart,
  type ComposerQuery,
  type ComposerTokenPart,
  type ComposerTrigger,
  type ComposerValue,
  getComposerText,
  type UseComposerEditorOptions,
};
