import { Link } from 'react-router-dom';
import Logo from '../ui/Logo';
import { footerColumns } from '../../data/navigation';
import './Footer.css';

/** Site footer: brand blurb, link groups, and a tracked colophon line. */
export default function Footer() {
  const year = new Date().getFullYear();

  return (
    <footer className="footer">
      <div className="page footer__inner">
        <div className="footer__brand">
          <Logo />
          <p className="footer__blurb">
            A living archive of folklore, traditions and cultural identities — kept by
            the communities who carry them.
          </p>
        </div>

        <div className="footer__columns">
          {footerColumns.map((column) => (
            <nav key={column.title} aria-label={column.title}>
              <h2 className="footer__column-title">{column.title}</h2>
              <ul className="footer__links">
                {column.links.map((link) => (
                  <li key={link.to}>
                    <Link to={link.to} className="footer__link">
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>
      </div>

      <div className="page footer__bottom">
        <p>&copy; {year} ROOTS · Every place has a story</p>
        <p className="footer__note">Built with communities, for communities</p>
      </div>
    </footer>
  );
}
