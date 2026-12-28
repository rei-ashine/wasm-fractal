import React from 'react';
import FractalCard from '../components/FractalCard';
import { FRACTALS } from '../config/fractalConfig';
import { usePageTitle } from '../hooks/usePageTitle';

const Home: React.FC = () => {
  usePageTitle('Gallery');
  return (
    <>
      <div className="mt-3">
        <h1 className="display-4 p-3">Gallery</h1>
      </div>

      <div className="mt-3">
        <div className="row">
          {FRACTALS.map((fractal) => (
            <div key={fractal.type} className="col-sm-6 mb-4">
              <FractalCard fractal={fractal} />
            </div>
          ))}
        </div>
      </div>
    </>
  );
};

export default Home;
