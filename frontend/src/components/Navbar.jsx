import assets from '../config/assets';
import React, { useState, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Menu, X, ArrowRight, ShieldCheck } from 'lucide-react';

export default function Navbar() {
  const [isScrolled, setIsScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const location = useLocation();

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 10);
    };
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname]);

  const navLinks = [
    { name: 'Home', path: '/' },
    { name: 'Events', path: '/events' },
    { name: 'Achievements', path: '/achievements' },
    { name: 'Resources', path: '/resources' },
    { name: 'Team', path: '/team' },
    { name: 'About', path: '/about' },
    { name: 'Contact', path: '/contact' },
  ];

  const isActive = (path) => {
    if (path === '/') return location.pathname === '/';
    return location.pathname.startsWith(path);
  };

  if (location.pathname.startsWith('/admin')) {
    return null;
  }

  return (
    <header
      className={`fixed left-4 right-4 top-4 z-50 mx-auto max-w-[88rem] rounded-full border transition-all duration-300 ${
        isScrolled
          ? 'border-white/15 bg-[#211a16]/95 py-2.5 shadow-[0_16px_50px_rgba(33,26,22,.18)] backdrop-blur-xl'
          : 'border-[#4c352a]/10 bg-[#fff9f3]/95 py-3 shadow-[0_12px_40px_rgba(33,26,22,.10)] backdrop-blur-xl'
      }`}
    >
      <div className="px-5 sm:px-7 flex items-center justify-between">
        
        {/* Brand Logo & Title */}
        <Link to="/" className="flex items-center gap-2 sm:gap-3 group shrink-0 min-w-0">
          <img
            src={assets.logo}
            alt="E-Cell DAV Jalandhar Official Logo"
            className="w-10 h-10 sm:w-11 sm:h-11 object-contain group-hover:scale-105 transition-transform shrink-0"
          />
          <div className="flex flex-col min-w-0">
            <span className={`font-display font-black text-base sm:text-lg tracking-tight leading-none transition-colors ${isScrolled ? 'text-white' : 'text-[#211a16]'}`}>
              E-CELL
            </span>
            <span className="hidden sm:block text-[8px] text-[#a95532] font-extrabold uppercase tracking-[0.22em] mt-1 truncate">
              DAV College Jalandhar
            </span>
          </div>
        </Link>

        {/* Desktop Navigation Links */}
        <nav className="hidden xl:flex items-center gap-0.5">
          {navLinks.map((link) => (
            <Link
              key={link.name}
              to={link.path}
              aria-current={isActive(link.path) ? 'page' : undefined}
              className={`relative rounded-full px-3 py-2 text-[10px] font-bold uppercase tracking-[0.14em] transition-colors ${
                isActive(link.path)
                  ? isScrolled
                    ? 'font-extrabold text-[#f1b58b]'
                    : 'font-extrabold text-[#a95532]'
                  : isScrolled
                    ? 'text-white/75 hover:text-[#f1b58b]'
                    : 'text-[#211a16]/65 hover:text-[#a95532] hover:bg-[#eadbca]/60'
              }`}
            >
              {link.name}
              {isActive(link.path) && (
                <span
                  aria-hidden="true"
                  className={`absolute bottom-1 left-1/2 h-0.5 w-4 -translate-x-1/2 rounded-full ${
                    isScrolled ? 'bg-[#f1b58b]' : 'bg-[#a95532]'
                  }`}
                />
              )}
            </Link>
          ))}
        </nav>

        {/* Action Button: JOIN E-CELL (Solid Blue Pill) */}
        <div className="hidden xl:flex items-center gap-3 shrink-0">
          <Link
            to="/join"
            className="px-5 py-3 rounded-full text-[10px] font-black text-[#211a16] bg-[#f1b58b] hover:bg-white transition-all shadow-md flex items-center gap-2 uppercase tracking-[0.14em]"
          >
            <span>Join E-Cell</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {/* Mobile Menu Button */}
        <div className="flex items-center gap-2 xl:hidden">
          <Link
            to="/join"
            className="hidden min-[430px]:inline-flex px-3 py-1.5 rounded-full text-xs font-bold text-white bg-[#A95532] uppercase"
          >
            Join
          </Link>
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="p-2 rounded-lg bg-slate-100 text-slate-700 hover:bg-slate-200"
            aria-label="Toggle Menu"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="xl:hidden bg-white border-b border-slate-200 px-6 py-4 shadow-xl animate-fadeIn">
          <div className="flex flex-col space-y-1">
            {navLinks.map((link) => (
              <Link
                key={link.name}
                to={link.path}
                className={`px-3 py-2 rounded-lg text-sm font-bold flex items-center justify-between ${
                  isActive(link.path)
                    ? 'bg-[#f1b58b]/15 font-extrabold text-[#a95532]'
                    : 'text-slate-700 hover:bg-slate-50'
                }`}
                aria-current={isActive(link.path) ? 'page' : undefined}
              >
                <span>{link.name}</span>
                {isActive(link.path) && <div className="h-1.5 w-1.5 rounded-full bg-[#a95532]" />}
              </Link>
            ))}
            <div className="pt-3 border-t border-slate-100 flex flex-col gap-2">
              <Link
                to="/join"
                className="w-full py-2.5 rounded-full bg-blue-600 text-center font-bold text-white text-xs uppercase tracking-wider shadow-sm"
              >
                Join E-Cell
              </Link>
              <Link
                to="/admin/login"
                className="w-full py-2 text-center text-xs text-slate-500 hover:text-slate-800 flex items-center justify-center gap-1"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Admin Login</span>
              </Link>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
