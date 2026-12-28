import React from 'react';

// Shown in place of the render time when a render failed, with a button that renders again.
// name tells the buttons apart where there are several.
const RenderFailed: React.FC<{ onRetry: () => void; name?: string }> = ({ onRetry, name }) => (
  <>
    <span role="alert" className="text-danger">Could not render.</span>{' '}
    <button
      type="button"
      className="btn btn-sm btn-outline-secondary retry-btn"
      aria-label={name ? `Retry ${name}` : undefined}
      onClick={onRetry}
    >Retry</button>
  </>
);

export default RenderFailed;
