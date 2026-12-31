
import {
  LayoutDashboard,
  Radio,
  Hospital,
  Info,
  LogIn,
  House,
  MapPinHouse
} from "lucide-react";

import { Link, useLocation } from "react-router-dom";

import "./Navbar.css";

function Navbar() {
  const location = useLocation();
  const isDisasterNews = location.pathname === "/disaster-news";
  const isHome = location.pathname === "/";

  return (
    <nav className="navbar">

      <Link to="/" className="nav-brand">
        <div className="brand-icon">
          <MapPinHouse size={30} strokeWidth={2.5} />
        </div>

        <div className="brand-text">
          <h2>ResQ<span>Link</span></h2>
          <p>DISASTER & EMERGENCY RESPONSE</p>
        </div>
      </Link>

      <div className="nav-links">

        <Link
          to="/"
          className={isHome ? "active" : ""}
        >
          <House size={19} /> Home
        </Link>

        <Link
          to={isHome ? "/#dashboard" : "/"}
        >
          <LayoutDashboard size={19} /> Dashboard
        </Link>

        <Link
          to="/disaster-news"
          className={isDisasterNews ? "active" : ""}
        >
          <Radio size={19} /> Live Alerts
        </Link>

        <Link to={isHome ? "/#hospitals" : "/"}>
          <Hospital size={19} /> Hospitals
        </Link>

        <Link to={isHome ? "/#about" : "/"}>
          <Info size={19} /> About
        </Link>

      </div>

      <Link to="/citizen-login" className="login-button">
        <LogIn size={18} /> Login
      </Link>

    </nav>
  );
}

export default Navbar;
