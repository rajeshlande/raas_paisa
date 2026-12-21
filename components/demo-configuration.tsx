"use client";
import { useState, useRef, type ComponentProps } from "react";
import ConfigurationWorkspace from "./configuration-workspace";
import TaxonomyTools from "./taxonomy-tools";
export default function DemoConfiguration({
  revision,
  onSaved,
  onBusy,
  ...props
}: Omit<
  ComponentProps<typeof ConfigurationWorkspace>,
  "onChildChange" | "validateChildChange" | "childrenTools"
> & {
  revision: number;
  onSaved: () => Promise<unknown>;
  onBusy: (busy: boolean) => void;
}) {
  const [working, setWorking] = useState(false),
    base = useRef(revision),
    inFlight = useRef(false);
  return (
    <ConfigurationWorkspace
      {...props}
      busy={props.busy || working}
      onBegin={() => {
        base.current = revision;
        props.onBegin?.();
      }}
      childrenTools={
        <TaxonomyTools
          active={props.taxonomy}
          unavailable={props.unavailable || working || props.busy}
          onUpgraded={() => {
            void onSaved();
          }}
        />
      }
      validateChildChange={async (change) => {
        const { readWorkspace, applyChildChange } =
          await import("@/lib/demo-workspace");
        applyChildChange(readWorkspace(), change);
      }}
      onChildChange={async (change) => {
        if (inFlight.current || props.busy || props.unavailable)
          throw new Error(
            "Configuration is unavailable. Reload before editing.",
          );
        inFlight.current = true;
        setWorking(true);
        onBusy(true);
        try {
          const { mutateWorkspace, applyChildChange } =
            await import("@/lib/demo-workspace");
          await mutateWorkspace(base.current, (workspace) =>
            applyChildChange(workspace, change),
          );
          await onSaved();
        } finally {
          inFlight.current = false;
          setWorking(false);
          onBusy(false);
        }
      }}
    />
  );
}
