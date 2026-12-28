import React from 'react';
import { Link } from 'react-router-dom';
import { usePageTitle } from '../hooks/usePageTitle';

// Any address that is not a page of the site, such as a mistyped or an old link
const NotFound: React.FC = () => {
  usePageTitle('Page not found');
  return (
    <div className="mt-3">
      <h1 className="display-4 p-3">Page not found</h1>
      <p>There is no page at this address. See the <Link to="/" style={{ color: '#212529' }}>Gallery</Link>.</p>
    </div>
  );
};

export default NotFound;
