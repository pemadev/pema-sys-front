import React from 'react';
import { NavItem, NavLink, Nav } from 'reactstrap';
import { useDispatch, useSelector } from 'react-redux';
import PropTypes from 'prop-types';
import { Link, useLocation } from 'react-router-dom';
import { ToggleMobileSidebar } from '../../../store/customizer/CustomizerSlice';

// Menu dengan submenu: terbuka lewat hover (desktop), klik / Enter / Spasi (semua perangkat), dan tertutup saat klik di luar, Esc, atau pindah halaman.
const NavSubItem = ({ to, icon, title, items, suffix, activeBck, suffixColor, ddType, auth }) => {
  const location = useLocation();
  const [isOpen, setIsOpen] = React.useState(false);
  const dispatch = useDispatch();
  const isMobileSidebar = useSelector((state) => state.customizer.isMobileSidebar);
  const wadah = React.useRef(null);

  const bolehLihat = (item) => !!auth?.user?.roles?.find((role) => item.allowedRoles?.includes(role));
  // induk dianggap aktif bila salah satu submenu yang boleh dilihat sedang dibuka
  const indukAktif = items.some((item) => bolehLihat(item) && item.href && (location.pathname === item.href || location.pathname.startsWith(`${item.href}/`)));

  React.useEffect(() => {
    setIsOpen(false);
  }, [location.pathname]);

  React.useEffect(() => {
    if (!isOpen) return undefined;
    const luar = (e) => {
      if (wadah.current && !wadah.current.contains(e.target)) setIsOpen(false);
    };
    const esc = (e) => {
      if (e.key === 'Escape') setIsOpen(false);
    };
    document.addEventListener('mousedown', luar);
    document.addEventListener('touchstart', luar);
    document.addEventListener('keydown', esc);

    return () => {
      document.removeEventListener('mousedown', luar);
      document.removeEventListener('touchstart', luar);
      document.removeEventListener('keydown', esc);
    };
  }, [isOpen]);

  const handleToggle = () => setIsOpen((v) => !v);
  // hover hanya untuk mouse di layar lebar; sentuhan memakai klik (tap memicu hover palsu yang akan langsung menutup lagi)
  const hoverMouse = (e, buka) => {
    if (e.pointerType === 'mouse' && window.matchMedia('(min-width: 992px)').matches) setIsOpen(buka);
  };
  const handleKey = (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      handleToggle();
    }
  };

  return (
    <NavItem
      innerRef={wadah}
      onPointerEnter={(e) => hoverMouse(e, true)}
      onPointerLeave={(e) => hoverMouse(e, false)}
      className={`navInduk ${indukAktif ? 'activeParent' : ''} ${isOpen ? 'isOpen' : ''} ${ddType || ''}`}>
      <NavLink
        to={to}
        tag="div"
        role="button"
        tabIndex={0}
        aria-haspopup="true"
        aria-expanded={isOpen}
        className="gap-3 cursor-pointer"
        onClick={handleToggle}
        onKeyDown={handleKey}
      >
        <span className="sidebarIcon d-flex align-items-center">{icon}</span>
        <div className="d-flex flex-grow-1 align-items-center gap-2">
          <span className="me-auto">{title}</span>
          {suffix ? <span className={`badge ${suffixColor}`}>{suffix}</span> : ''}
          <i className="bi bi-chevron-down navPanah" aria-hidden="true" />
        </div>
      </NavLink>
      <Nav vertical className={`firstDD bg-${activeBck} ${isOpen ? 'showfirstDD' : ''}`}>
        {items.map(
          (item) =>
            bolehLihat(item) && (
              <NavItem key={item.title} className={`${location.pathname === item.href ? 'activeLink' : ''}`}>
                <NavLink
                  tag={Link}
                  to={item.href}
                  className="gap-3"
                  aria-current={location.pathname === item.href ? 'page' : undefined}
                  onClick={() => {
                    setIsOpen(false);
                    if (isMobileSidebar) dispatch(ToggleMobileSidebar());
                  }}
                >
                  <span className="sidebarIcon">{item.icon}</span>
                  <span className="">
                    <span>{item.title}</span>
                  </span>
                </NavLink>
              </NavItem>
            ),
        )}
      </Nav>
    </NavItem>
  );
};

NavSubItem.propTypes = {
  title: PropTypes.string,
  to: PropTypes.string,
  icon: PropTypes.node,
  items: PropTypes.array,
  suffix: PropTypes.any,
  activeBck: PropTypes.string,
  suffixColor: PropTypes.string,
  ddType: PropTypes.string,
  auth: PropTypes.object,
};
export default NavSubItem;
