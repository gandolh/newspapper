import { useEffect, useRef, type KeyboardEvent } from "react";

export interface TextEditing {
  offset: number;
  child: number;
  initial: string;
  onCommit: (value: string) => void;
  onCancel: () => void;
}

export interface EditableTextProps {
  initial: string;
  onCommit: (value: string) => void;
  onCancel: () => void;
}

export function EditableText({ initial, onCommit, onCancel }: EditableTextProps) {
  const ref = useRef<HTMLSpanElement>(null);
  const done = useRef(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.focus();
    const range = document.createRange();
    range.selectNodeContents(el);
    const selection = window.getSelection();
    selection?.removeAllRanges();
    selection?.addRange(range);
  }, []);

  const finish = (commit: boolean): void => {
    if (done.current) return;
    done.current = true;
    if (commit) onCommit(ref.current?.textContent ?? "");
    else onCancel();
  };

  const onKeyDown = (event: KeyboardEvent<HTMLSpanElement>): void => {
    if (event.key === "Enter") {
      event.preventDefault();
      event.stopPropagation();
      finish(true);
    } else if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      finish(false);
    }
  };

  return (
    <span
      ref={ref}
      contentEditable="plaintext-only"
      suppressContentEditableWarning
      spellCheck={false}
      role="textbox"
      aria-label="Edit text"
      data-wzd-editing=""
      className="cursor-text outline-2 outline-offset-4 outline-process-blue outline-solid"
      onKeyDown={onKeyDown}
      onBlur={() => finish(true)}
    >
      {initial}
    </span>
  );
}
