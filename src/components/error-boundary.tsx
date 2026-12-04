import { Component, type ErrorInfo, type ReactNode } from 'react';

type Props = { children: ReactNode };
type State = { error: Error | null };

/** Last line of defence: shows a readable screen instead of a blank page. Saved data is not touched. */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error(error, info.componentStack);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="app">
        <div className="notice bad" role="alert" style={{ marginTop: 24 }}>
          <b>Something went wrong.</b>
          <p style={{ margin: '6px 0' }}>Your saved data has not been changed. Reload the page to continue.</p>
          <p className="muted" style={{ wordBreak: 'break-word' }}>{this.state.error.message}</p>
          <button className="btn small primary" onClick={() => window.location.reload()}>Reload</button>
        </div>
      </div>
    );
  }
}
