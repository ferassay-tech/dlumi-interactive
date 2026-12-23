import React from 'react';
import { Sparkles, RefreshCw } from 'lucide-react';

interface State {
  hasError: boolean;
}

/**
 * Graceful WebGL / 3D Canvas error boundary with original character art fallback.
 */
export class SceneErrorBoundary extends React.Component<
  { children: React.ReactNode },
  State
> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex h-full w-full flex-col items-center justify-center gap-5 px-6 text-center">
          <div className="glass-panel flex max-w-md flex-col items-center gap-4 rounded-4xl p-8">
            <div className="h-36 w-36 overflow-hidden rounded-full border-4 border-white shadow-glass">
              <img
                src="/images/lumi-expressions.jpg"
                alt="Lumi illustrated preview"
                className="h-full w-full scale-[1.85] object-cover object-left-top"
              />
            </div>
            <div className="flex items-center gap-2 text-sm font-semibold text-lumi-accentDeep">
              <Sparkles className="h-4 w-4" />
              3D Renderer Unavailable
            </div>
            <p className="text-sm leading-relaxed text-lumi-navySoft">
              Your browser couldn’t initialize the WebGL scene right now. You can still explore Lumi’s artwork and personality below.
            </p>
            <button
              type="button"
              onClick={() => this.setState({ hasError: false })}
              className="inline-flex items-center gap-2 rounded-full bg-lumi-navy px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-lumi-accentDeep"
            >
              <RefreshCw className="h-4 w-4" />
              Retry 3D Scene
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
