import React from 'react';

interface CharacterFallbackBoundaryProps {
  children: React.ReactNode;
  fallback: React.ReactNode;
  onFallback?: (error: Error) => void;
}

interface CharacterFallbackBoundaryState {
  hasError: boolean;
}

/**
 * Dedicated character-level ErrorBoundary wrapping the Meshy v6.2 hero model.
 * If GLB loading, decoding, or shader initialization fails, it seamlessly swaps
 * in the original untouched procedural v2.1 mascot without crashing the page
 * or losing scroll, mood, or interaction state.
 */
export class CharacterFallbackBoundary extends React.Component<
  CharacterFallbackBoundaryProps,
  CharacterFallbackBoundaryState
> {
  state: CharacterFallbackBoundaryState = { hasError: false };

  static getDerivedStateFromError(): CharacterFallbackBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error) {
    console.warn(
      '[LUMI] Meshy v6.2 failed to initialize — automatically falling back to procedural v2.1:',
      error.message || error
    );
    this.props.onFallback?.(error);
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}
