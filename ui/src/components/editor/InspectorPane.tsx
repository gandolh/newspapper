import { useEffect, useRef } from "react";
import { allowedValues, getComponentSpec, propsFor, resolveProps, type WzdDocument } from "@newspapper/core/wizard";
import { Button, ChipRow, Icon, Input } from "../ui";
import { ancestorPaths, elementAtPath, type WzdPath } from "./paths.js";
import { inheritedAlign, textOf } from "./props.js";
import { DraftField } from "./DraftField.js";
import { hinge } from "@/lib/motion";

export interface InspectorPaneProps {
  doc: WzdDocument | null;
  selectedPath: WzdPath | null;
  onSelectPath: (path: WzdPath | null) => void;
  onSetProp: (path: WzdPath, name: string, value: string | null) => void;
  onSetText: (path: WzdPath, value: string) => void;
  onRemove: (path: WzdPath) => void;
  onDuplicate: (path: WzdPath) => void;
  onNudge: (path: WzdPath, delta: -1 | 1) => void;
  onPickImage: (path: WzdPath) => void;
  disabled: boolean;
}

export function InspectorPane(props: InspectorPaneProps) {
  const {
    doc,
    selectedPath,
    onSelectPath,
    onSetProp,
    onSetText,
    onRemove,
    onDuplicate,
    onNudge,
    onPickImage,
    disabled,
  } = props;

  const sheetRef = useRef<HTMLDivElement>(null);
  const pathKey = selectedPath ? selectedPath.join(".") : "";
  useEffect(() => {
    if (pathKey) hinge(sheetRef.current);
  }, [pathKey]);

  const element = doc && selectedPath ? elementAtPath(doc, selectedPath) : null;
  const spec = element ? getComponentSpec(element.type) : undefined;
  const resolved = element ? resolveProps(element) : {};

  return (
    <section
      aria-label="Inspector"
      className="flex origin-top flex-col border border-tissue-edge bg-tissue px-card py-snug shadow-hinged"
      ref={sheetRef}
    >
      <h2 className="mb-[4px] font-chrome text-section leading-section font-extrabold text-graphite-deep wdth-head">
        Selection
      </h2>
      <div className="flex flex-col gap-snug">
        {!element && (
          <>
            <div className="flex items-center gap-tight font-chrome text-body leading-body font-bold text-graphite">
              <Icon name="pointer" />
              Nothing selected
            </div>
          </>
        )}

        {element && selectedPath && (
          <>
            <nav className="flex flex-wrap items-center gap-0" aria-label="Ancestors">
              {ancestorPaths(selectedPath).map((path) => {
                const node = elementAtPath(doc as WzdDocument, path);
                if (!node) return null;
                return (
                  <Button
                    key={path.join(".")}
                    variant="ghost"
                    size="sm"
                    className="h-[24px] px-[4px] py-0 text-label after:ml-[4px] after:text-graphite-soft after:content-['/'] last:after:content-['']"
                    onClick={() => onSelectPath(path)}
                  >
                    {node.type}
                  </Button>
                );
              })}
            </nav>

            <div className="flex flex-col gap-[2px]">
              <h3 className="font-chrome text-head leading-head font-extrabold text-graphite-deep wdth-head">
                {element.type}
              </h3>
              {spec && (
                <span className="text-hint leading-hint font-medium text-graphite-soft">{spec.description}</span>
              )}
            </div>

            <div className="flex flex-wrap gap-[6px]">
              <Button variant="secondary" size="sm" disabled={disabled} onClick={() => onNudge(selectedPath, -1)}>
                Move up
              </Button>
              <Button variant="secondary" size="sm" disabled={disabled} onClick={() => onNudge(selectedPath, 1)}>
                Move down
              </Button>
              <Button variant="secondary" size="sm" disabled={disabled} onClick={() => onDuplicate(selectedPath)}>
                Duplicate
              </Button>
              <Button variant="danger" size="sm" disabled={disabled} onClick={() => onRemove(selectedPath)}>
                Delete
              </Button>
            </div>

            {spec?.children === "text" && (
              <DraftField
                label="Content"
                value={textOf(element)}
                hint="{title} and {date} fill in from the post."
                multiline
                disabled={disabled}
                onCommit={(next) => onSetText(selectedPath, next)}
              />
            )}

            {propsFor(element.type).map((propSpec) => {
              const written = element.props[propSpec.name];
              const isSet = written !== undefined;

              if (propSpec.kind === "enum") {
                const values = allowedValues(element.type, propSpec.name) ?? [];
                const inherits = propSpec.name === "align";
                const effective =
                  inherits && !isSet
                    ? inheritedAlign(doc as WzdDocument, selectedPath)
                    : (resolved[propSpec.name] ?? propSpec.default ?? "");
                return (
                  <div className="flex items-end gap-[6px] *:first:min-w-0 *:first:flex-1" key={propSpec.name}>
                    <ChipRow
                      kind="picker"
                      label={propSpec.name}
                      hint={inherits && !isSet ? "Inherited" : undefined}
                      options={values.map((value) => ({ value }))}
                      value={effective}
                      equal
                      disabled={disabled}
                      onValueChange={(value) => onSetProp(selectedPath, propSpec.name, value)}
                    />
                    <Button
                      variant="ghost"
                      size="sm"
                      className="shrink-0"
                      disabled={disabled || !isSet}
                      aria-label={`Reset ${propSpec.name} to the default`}
                      onClick={() => onSetProp(selectedPath, propSpec.name, null)}
                    >
                      Reset
                    </Button>
                  </div>
                );
              }

              if (element.type === "Image" && propSpec.name === "src") {
                return (
                  <div className="flex items-end gap-[6px] *:first:min-w-0 *:first:flex-1" key={propSpec.name}>
                    <Input label="src" value={written ?? ""} readOnly placeholder="No image chosen" />
                    <Button
                      variant="secondary"
                      size="sm"
                      className="shrink-0"
                      disabled={disabled}
                      onClick={() => onPickImage(selectedPath)}
                    >
                      Choose
                    </Button>
                  </div>
                );
              }

              return (
                <DraftField
                  key={propSpec.name}
                  label={propSpec.name + (propSpec.required ? " (required)" : "")}
                  value={written ?? ""}
                  hint={propSpec.description}
                  disabled={disabled}
                  onCommit={(next) => onSetProp(selectedPath, propSpec.name, next)}
                />
              );
            })}
          </>
        )}
      </div>
    </section>
  );
}
