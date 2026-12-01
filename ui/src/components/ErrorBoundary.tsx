import { Component, type ErrorInfo, type ReactNode } from "react";
import { EmptyState } from "./ui";
import { withBase } from "@/lib/base";

interface Props {
  children: ReactNode;
  backHref?: string;
  backLabel?: string;
}

interface State {
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  override state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  override componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error("Editor crashed", error, info.componentStack);
  }

  override render(): ReactNode {
    const { error } = this.state;
    if (!error) return this.props.children;
    return (
      <EmptyState
        title="This page hit an error"
        hint={`Something in it could not be shown: ${error.message}. Your saved posts are untouched.`}
        action={<a href={withBase(this.props.backHref ?? "/posts")}>{this.props.backLabel ?? "Back to your posts"}</a>}
      />
    );
  }
}
