import { Component } from 'react'

export class ErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { hasError: false, message: '' }
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, message: error?.message || 'Unexpected render error.' }
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-canvas p-6 text-ink">
          <div className="max-w-md rounded-2xl border border-rose-500/40 bg-surface p-6">
            <h1 className="text-lg font-semibold text-rose-300">Application Error</h1>
            <p className="mt-2 text-sm text-ink-muted">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-4 rounded-xl bg-accent px-4 py-2 text-sm font-semibold text-slate-950"
            >
              Reload Studio
            </button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}
