import React, { useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import FractalSimulator from '../components/FractalSimulator';
import MathBlock from '../components/MathBlock';
import { useMathJax } from '../hooks/useMathJax';
import { FractalDefinition } from '../config/fractalConfig';
import { usePageTitle } from '../hooks/usePageTitle';
import { parseView } from '../utils/viewUrl';

// The page of one fractal: its definition typeset by MathJax and a simulator to explore it,
// opened at the view in search, the query of the address.
const FractalPage: React.FC<{ fractal: FractalDefinition; search: string }> = ({ fractal, search }) => {
  usePageTitle(fractal.title);
  const mathRef = useMathJax<HTMLDivElement>();
  const [initialView] = useState(() => parseView(fractal, search));
  // The Julia set's c, shown by the formula and rendered by the simulator
  const [c, setC] = useState(initialView.c);
  const tex = `\\[
            \\begin{cases}
            \\begin{align}
              ${fractal.formula(c).join(' \\\\\n              \\\\[0.01em]\n              ')}
            \\end{align}
            \\end{cases}
          \\]`;

  return (
    <>
      <div className="mt-3">
        <h1 className="display-4">{fractal.title}</h1>
      </div>

      <div ref={mathRef} className="lead mt-3">
        {`A complex number \\( ${fractal.variable} \\) `}<br className="d-md-none" />
        {`is in ${fractal.setName} if,`}<br />
        {'as \\( n \\) → \\( \\infty \\), \\( z_n \\) does not '}<br className="d-md-none" />
        diverge where :
      </div>

      {/* A new c makes a new formula, which MathBlock typesets before it replaces the old one */}
      <MathBlock tex={tex} className="lead" />

      <FractalSimulator fractal={fractal} initialView={initialView} c={c} onCChange={setC} />
    </>
  );
};

// Every navigation opens the page anew: another fractal, the same one from the menu (which goes
// back to its first view) or an address with another view. The simulator changes the address as
// the view moves without navigating, so that does not.
const FractalRoute: React.FC<{ fractal: FractalDefinition }> = ({ fractal }) => {
  const location = useLocation();
  const visitRef = useRef({ location, id: 0 });
  if (visitRef.current.location !== location) visitRef.current = { location, id: visitRef.current.id + 1 };
  return <FractalPage key={visitRef.current.id} fractal={fractal} search={location.search} />;
};

export default FractalRoute;
