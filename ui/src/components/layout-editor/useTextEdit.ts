import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from "react";
import { findBindings, getComponentSpec, isBindableField } from "@newspapper/core/wizard";
import type { WzdDocument } from "@newspapper/core/wizard";
import type { TextEditing } from "../editor/preview/TNodeView.js";
import { setHeadField, setTextContent } from "../editor/edits.js";
import { elementAtPath, type WzdPath } from "../editor/paths.js";

export const FIELD_LABELS: Record<string, string> = {
  title: "Post title",
  description: "Post description",
  keywords: "Post keywords",
  date: "Post date",
  caption: "Post caption",
  hashtags: "Post hashtags",
};

export function typing(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return target.isContentEditable || target.tagName === "INPUT" || target.tagName === "TEXTAREA";
}

export interface BlockEdit {
  path: WzdPath;
  offset: number;
  type: string;
  field: string | null;
  initial: string;
}

export interface UseTextEditOptions {
  doc: WzdDocument;
  broken: boolean;
  open: boolean;
  openEditing: boolean;
  selection: WzdPath | null;
  stage: HTMLElement | null;
  sourceRef: RefObject<string>;
  onChange: (source: string, selection: WzdPath | null) => void;
}

export function useTextEdit({
  doc,
  broken,
  open,
  openEditing,
  selection,
  stage,
  sourceRef,
  onChange,
}: UseTextEditOptions) {
  const [editing, setEditing] = useState<BlockEdit | null>(null);

  const beginEdit = useCallback(
    (path: WzdPath) => {
      const el = elementAtPath(doc, path);
      if (broken || !el || getComponentSpec(el.type)?.children !== "text") return;
      const raw = el.children
        .map((child) => (child.kind === "text" ? child.value : ""))
        .filter(Boolean)
        .join(" ");
      const bindings = findBindings(raw);
      const only = bindings.length === 1 ? bindings[0] : undefined;
      const field = only?.raw === raw && isBindableField(only.name) ? only.name : null;
      setEditing({
        path,
        offset: el.loc.start.offset,
        type: el.type,
        field,
        initial: field ? (doc.head[field] ?? "") : raw,
      });
    },
    [doc, broken],
  );

  const cancelEdit = useCallback(() => setEditing(null), []);

  const leaveEdit = useCallback(() => {
    setEditing(null);
    requestAnimationFrame(() => {
      if (!document.activeElement || document.activeElement === document.body) stage?.focus();
    });
  }, [stage]);

  const commitEdit = useCallback(
    (value: string) => {
      const current = editing;
      leaveEdit();
      if (!current) return;
      const next = value.trim();
      if (next === current.initial.trim()) return;
      if (current.field) {
        if (!next) return;
        onChange(setHeadField(sourceRef.current, current.field, next), current.path);
        return;
      }
      onChange(setTextContent(sourceRef.current, current.path, next), current.path);
    },
    [editing, leaveEdit, onChange, sourceRef],
  );

  const gesture = useMemo<TextEditing | null>(
    () =>
      editing
        ? {
            offset: editing.offset,
            child: editing.type === "Item" ? 1 : 0,
            initial: editing.initial,
            onCommit: commitEdit,
            onCancel: leaveEdit,
          }
        : null,
    [editing, commitEdit, leaveEdit],
  );

  const latest = useRef({ beginEdit, selection });
  useEffect(() => {
    latest.current = { beginEdit, selection };
  }, [beginEdit, selection]);

  useEffect(() => {
    if (!open || !openEditing || !stage) return;
    const timer = window.setTimeout(() => {
      const { beginEdit: begin, selection: path } = latest.current;
      if (path) begin(path);
    }, 150);
    return () => window.clearTimeout(timer);
  }, [open, openEditing, stage]);

  return { editing, beginEdit, cancelEdit, gesture };
}
