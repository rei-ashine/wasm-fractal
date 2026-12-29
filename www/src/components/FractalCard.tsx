import React, { useCallback, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import RenderFailed from './RenderFailed';
import { PIXEL_RATIO_CAP, useFractalWorkers } from '../hooks/useFractalWorkers';
import { FractalDefinition } from '../config/fractalConfig';

interface FractalCardProps {
  fractal: FractalDefinition;
}

// A gallery card: a 300x300 canvas that renders its fractal on mount and the fractal's name,
// both a link to its page, with the render time below.
const FractalCard: React.FC<FractalCardProps> = ({ fractal }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { renderFractal, isRendering, elapsed, failed } = useFractalWorkers();

  const render = useCallback(() => {
    if (canvasRef.current) {
      renderFractal({ canvas: canvasRef.current, type: fractal.type, ...fractal.view, pixelRatioCap: PIXEL_RATIO_CAP });
    }
  }, [renderFractal, fractal]);
  useEffect(render, [render]);

  return (
    <>
      <Link to={`/${fractal.path}`} className="fractal-card">
        {/* The name below names the link */}
        <canvas
          ref={canvasRef}
          aria-hidden="true"
          className="btn-pop"
          style={{
            width: '300px',
            height: '300px',
            borderRadius: '5px',
          }}
        />
        <span className="fractal-card-title">{fractal.title}</span>
      </Link>
      {/* Out of the link, which cannot hold a button */}
      <p className="text-muted" style={{ fontSize: '0.8rem' }}>
        {failed && <RenderFailed onRetry={render} name={fractal.title} />}
        {isRendering ? 'Rendering...' : (elapsed !== null ? `Rendered in ${elapsed} ms` : '')}
      </p>
    </>
  );
};

export default FractalCard;
