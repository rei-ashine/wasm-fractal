import { useState, useCallback, useEffect, useId, useRef } from 'react';
import { FractalType, WorkerRequest } from '../workers/fractalWorker';
import { getWorkerPool } from '../workers/workerPool';

export interface RenderParams {
  type: FractalType;
  canvas: HTMLCanvasElement;
  x_min: number;
  x_max: number;
  y_min: number;
  y_max: number;
  max_iter: number;
  // z_0 for the Mandelbrot set, c for the Julia set; unused by the other fractals
  real?: number;
  imaginary?: number;
  aa_level?: number;
  // false keeps the current image instead of clearing the canvas before drawing (default true)
  clear?: boolean;
  // Fraction (0 to 1) of the canvas resolution to compute (default 1). Below 1, the image is
  // computed at that size and stretched over the canvas once every chunk is in.
  scale?: number;
  // Upper limit for devicePixelRatio (default: no limit)
  pixelRatioCap?: number;
  // The image is computed in chunks x chunks pieces (default 8). Smaller pieces spread the work
  // more evenly over the workers, and a cancelled render frees them sooner, since a piece
  // already running cannot be stopped.
  chunks?: number;
}

// Every chunk drawn; stopped by a newer render, a preview or unmounting; or a chunk that could
// not be computed (the Wasm file or the worker did not load, or the computation failed)
export type RenderOutcome = 'done' | 'cancelled' | 'failed';

// The devicePixelRatio the site renders for at most: a 3x phone screen is slightly coarser, but
// renders in about half the time
export const PIXEL_RATIO_CAP = 2;

// Canvas size in device pixels (CSS size x devicePixelRatio, for Retina screens), optionally capped
export function physicalCanvasSize(
  canvas: HTMLCanvasElement,
  pixelRatioCap = Infinity,
): { width: number; height: number } {
  const ratio = Math.min(window.devicePixelRatio || 1, pixelRatioCap);
  return {
    width: Math.floor(canvas.clientWidth * ratio),
    height: Math.floor(canvas.clientHeight * ratio),
  };
}

let globalJobIdCounter = 0;

export function useFractalWorkers() {
  const [elapsed, setElapsed] = useState<number | null>(null);
  const [isRendering, setIsRendering] = useState<boolean>(false);
  // Whether the last render failed
  const [failed, setFailed] = useState<boolean>(false);
  // Jobs from this hook form one group in the shared pool, so cancelling them
  // does not affect other canvases rendering at the same time.
  const group = useId();
  // The canvas the chunks of a render below full scale are drawn on, kept for the next one:
  // iOS Safari frees a dropped canvas late and stops drawing past its canvas memory limit
  const offscreenRef = useRef<HTMLCanvasElement | null>(null);

  // When unmounting, we should cancel any pending jobs.
  useEffect(() => {
    return () => {
      getWorkerPool().cancelGroup(group);
    };
  }, [group]);

  const cancelRendering = useCallback(() => {
    getWorkerPool().cancelGroup(group);
    setIsRendering(false);
  }, [group]);

  // Resolves once every chunk is drawn, or as soon as the render is cancelled or fails.
  const renderFractal = useCallback((params: RenderParams): Promise<RenderOutcome> => {
    cancelRendering();

    const {
      canvas, type, x_min, x_max, y_min, y_max, max_iter, real = 0, imaginary = 0,
      clear = true, scale = 1, pixelRatioCap, chunks = 8,
    } = params;
    const ctx = canvas.getContext('2d', { alpha: false });
    // Below full scale, chunks go to an offscreen canvas that is stretched over the canvas at the end
    if (scale < 1 && !offscreenRef.current) offscreenRef.current = document.createElement('canvas');
    const offscreen = scale < 1 ? offscreenRef.current : null;
    const chunkCtx = offscreen ? offscreen.getContext('2d') : ctx;
    if (!ctx || !chunkCtx) {
      console.warn('2D canvas context is not available');
      setFailed(true);
      return Promise.resolve('failed');
    }

    setElapsed(null);
    setFailed(false);
    setIsRendering(true);
    
    const start_time = performance.now();

    const { width: canvasWidth, height: canvasHeight } = physicalCanvasSize(canvas, pixelRatioCap);
    // Assigning the size clears the canvas, so only do it when the size changed
    if (canvas.width !== canvasWidth || canvas.height !== canvasHeight) {
      canvas.width = canvasWidth;
      canvas.height = canvasHeight;
    }
    if (clear) ctx.clearRect(0, 0, canvasWidth, canvasHeight);

    // The size to compute; smaller than the canvas when scale < 1
    const renderWidth = Math.max(1, Math.floor(canvasWidth * scale));
    const renderHeight = Math.max(1, Math.floor(canvasHeight * scale));
    if (offscreen && (offscreen.width !== renderWidth || offscreen.height !== renderHeight)) {
      offscreen.width = renderWidth;
      offscreen.height = renderHeight;
    }

    const chunksX = chunks;
    const chunksY = chunks;
    
    const totalChunks = chunksX * chunksY;
    let chunksCompleted = 0;

    // Settles once: at the first cancelled or failed chunk, or after the last chunk is handled
    let settled = false;
    let resolveOutcome!: (outcome: RenderOutcome) => void;
    const completion = new Promise<RenderOutcome>((resolve) => {
      resolveOutcome = resolve;
    });
    const settle = (outcome: RenderOutcome) => {
      settled = true;
      resolveOutcome(outcome);
    };

    const pool = getWorkerPool();
    // Workers lost to earlier failures get another chance
    pool.revive();

    for (let cy = 0; cy < chunksY; cy++) {
      for (let cx = 0; cx < chunksX; cx++) {
        const chunkW = Math.floor(renderWidth / chunksX);
        const chunkH = Math.floor(renderHeight / chunksY);
        
        const px_x = cx * chunkW;
        const px_y = cy * chunkH;
        const px_w = (cx === chunksX - 1) ? renderWidth - px_x : chunkW;
        const px_h = (cy === chunksY - 1) ? renderHeight - px_y : chunkH;

        const c_x_min = x_min + (x_max - x_min) * (px_x / renderWidth);
        const c_x_max = x_min + (x_max - x_min) * ((px_x + px_w) / renderWidth);
        const c_y_min = y_min + (y_max - y_min) * (px_y / renderHeight);
        const c_y_max = y_min + (y_max - y_min) * ((px_y + px_h) / renderHeight);

        const jobId = globalJobIdCounter++;

        const req: WorkerRequest = {
          id: jobId,
          type,
          width: px_w,
          height: px_h,
          x_min: c_x_min,
          x_max: c_x_max,
          y_min: c_y_min,
          y_max: c_y_max,
          max_iter,
          real,
          imaginary,
          aa_level: params.aa_level ?? 3
        };

        pool.submitTask(req, group).then((res) => {
          if (settled) return;
          // null means this render was cancelled; a newer render owns the canvas now
          if (res === null) {
            settle('cancelled');
            return;
          }

          // An image with a piece missing is a failed one: the other chunks are not worth waiting for
          if (res.error) {
            console.warn(`Chunk ${res.id} failed:`, res.error);
            settle('failed');
            cancelRendering();
            setFailed(true);
            return;
          }

          if (res.data) {
            // A chunk that cannot be drawn (e.g. zero-size on a tiny canvas) only warns: it is
            // still counted, so the render completes
            try {
              const imgData = new ImageData(res.data as any, px_w, px_h);
              chunkCtx.putImageData(imgData, px_x, px_y);
            } catch (err) {
              console.warn(`Chunk ${res.id} could not be drawn:`, err);
            }
          }
          
          chunksCompleted++;
          if (chunksCompleted === totalChunks) {
            if (offscreen) {
              try {
                ctx.imageSmoothingEnabled = true;
                ctx.drawImage(offscreen, 0, 0, canvasWidth, canvasHeight);
              } catch (err) {
                console.warn('The low-resolution image could not be stretched:', err);
              }
            }
            setElapsed(Math.round(performance.now() - start_time));
            setIsRendering(false);
            settle('done');
          }
        });
      }
    }

    return completion;
  }, [cancelRendering, group]);

  return { renderFractal, cancelRendering, elapsed, isRendering, failed };
}
