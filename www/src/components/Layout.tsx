import React, { useEffect, useRef, useState } from 'react';
import { Outlet, Link, useLocation } from 'react-router-dom';
import { FRACTALS } from '../config/fractalConfig';

const Layout: React.FC = () => {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLElement>(null);
  const firstMenuLinkRef = useRef<HTMLAnchorElement>(null);
  // Whether the menu button was last pressed with the keyboard, not tapped or clicked
  const openedByKeyboardRef = useRef(false);

  // The open menu takes the focus, which would otherwise stay behind it on the page, and
  // Escape closes it, giving the focus back to the menu button. Opened with the keyboard the
  // first link takes it, ringed; tapped or clicked the menu itself does, with no ring on a link.
  useEffect(() => {
    if (!menuOpen) return;
    (openedByKeyboardRef.current ? firstMenuLinkRef : menuRef).current?.focus();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setMenuOpen(false);
      menuButtonRef.current?.focus();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [menuOpen]);
  const location = useLocation();

  // PrivacyとTermsページではGitHubアイコンを非表示にする要件
  const hideGithubIcon = location.pathname === '/privacy' || location.pathname === '/terms';

  return (
    <div className="container d-flex w-100 h-100 p-3 m-auto flex-column">
      <header>
        <nav ref={menuRef} id="Navigation" aria-label="Fractals" tabIndex={-1} className={`overlay${menuOpen ? ' open' : ''}`}>
          <div className="overlay-content">
            <Link ref={firstMenuLinkRef} to="/" onClick={() => setMenuOpen(false)}><span className="marker">Gallery</span></Link>
            {FRACTALS.map((fractal) => (
              <Link key={fractal.type} to={`/${fractal.path}`} onClick={() => setMenuOpen(false)}><span className="marker">{fractal.title}</span></Link>
            ))}
          </div>
        </nav>
      </header>

      <nav className="navbar navbar-dark bg-dark fixed-top">
        <Link className="navbar-brand p-3" to="/" style={{ fontSize: '25px' }} onClick={() => setMenuOpen(false)}>Fractals</Link>
        <div className="hamburger-menu">
          <button
            ref={menuButtonRef}
            type="button"
            className="menu-btn"
            id="menu"
            aria-label="Menu"
            aria-expanded={menuOpen}
            aria-controls="Navigation"
            onClick={(e) => {
              // A click from Enter or Space counts no presses
              openedByKeyboardRef.current = e.detail === 0;
              setMenuOpen((open) => !open);
            }}
          ><span></span></button>
        </div>
      </nav>

      {/* Behind the open menu the page is inert: Tab stays on the menu and the bar above it */}
      <main role="main" inert={menuOpen} className="container inner m-auto" style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
        <Outlet />
      </main>

      <footer inert={menuOpen} className="mastfoot m-auto mt-auto">
        {!hideGithubIcon && (
          <p>
            <a href="https://github.com/rei-ashine" target="_blank" rel="noopener noreferrer">
              <img className="ribbon btn-pop" src={`${import.meta.env.BASE_URL}assets/GitHub-Mark-120px-plus.png`} alt="GitHub" />
            </a>
          </p>
        )}
        <div className="inner">
          <p>&copy; 2023-{new Date().getFullYear()}, Rei Ashine.<br />
            <Link to="/" style={{ textDecoration: 'none', color: '#485859', fontSize: 'small' }}>| Home |</Link>
            <Link to="/terms" style={{ textDecoration: 'none', color: '#485859', fontSize: 'small' }}> Terms |</Link>
            <Link to="/privacy" style={{ textDecoration: 'none', color: '#485859', fontSize: 'small' }}> Privacy |</Link>
          </p>
        </div>
      </footer>
    </div>
  );
};

export default Layout;
