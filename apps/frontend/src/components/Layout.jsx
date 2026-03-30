import { Outlet } from "react-router-dom";
import Navbar from "./Navbar";

export default function Layout({ user, onLogin, onLogout }) {
  return (
    <div className="min-h-screen grain-overlay">
      <Navbar user={user} onLogin={onLogin} onLogout={onLogout} />
      <Outlet />
    </div>
  );
}
