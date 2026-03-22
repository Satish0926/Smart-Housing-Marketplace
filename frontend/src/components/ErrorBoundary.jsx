import React from "react";

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, info) {
    if (typeof console !== "undefined") {
      console.error("UI crash captured by ErrorBoundary:", error, info);
    }
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const message =
      this.state.error?.message ||
      "Something went wrong while rendering this screen.";

    return (
      <div className="mx-auto grid min-h-screen w-full max-w-4xl place-items-center px-4 py-10">
        <div className="panel w-full p-6 text-center sm:p-8">
          <p className="eyebrow-text">Recovery Mode</p>
          <h1 className="page-title mt-2">We hit a UI error</h1>
          <p className="body-copy mt-3">{message}</p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              className="btn-secondary px-6 py-2.5"
              onClick={() => this.setState({ hasError: false, error: null })}
            >
              Try Again
            </button>
          </div>
          <p className="mt-4 text-xs text-textDim">
            If this keeps happening, share the steps you took and we’ll fix the exact flow.
          </p>
        </div>
      </div>
    );
  }
}

export default ErrorBoundary;
