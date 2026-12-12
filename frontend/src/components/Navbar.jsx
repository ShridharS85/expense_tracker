import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
    LayoutDashboard,
    ChartPie,
    ReceiptText,
    Wallet,
    FileText,
    UserCircle,
    Settings,
    Users,
    LogOut,
    Plus,
} from 'lucide-react';
import './Navbar.css';

function Navbar() {
    const { user, logout } = useAuth();
    const location = useLocation();
    const navigate = useNavigate();

    const handleLogout = () => {
        logout();
        navigate('/login');
    };

    const isActive = (path) => location.pathname === path
        || (path === '/profile' && location.pathname === '/settings');

    /* Desktop sidebar order mirrors the reference: Overview, Analytics,
       Expenses, Income, Reports, Account, Settings (+ Users for ADMIN). */
    const navItems = [
        { path: '/dashboard', label: 'Overview', icon: <LayoutDashboard size={19} /> },
        { path: '/analytics', label: 'Analytics', icon: <ChartPie size={19} /> },
        { path: '/expenses', label: 'Expenses', icon: <ReceiptText size={19} /> },
        { path: '/income', label: 'Income', icon: <Wallet size={19} /> },
        { path: '/reports', label: 'Reports', icon: <FileText size={19} /> },
        { path: '/profile', label: 'Account', icon: <UserCircle size={19} /> },
        { path: '/settings', label: 'Settings', icon: <Settings size={19} /> },
    ];

    if (user && user.role === 'ADMIN') {
        navItems.push({ path: '/admin/users', label: 'Users', icon: <Users size={19} /> });
    }

    const initials = user?.name
        ? user.name
            .split(' ')
            .map((part) => part.charAt(0))
            .slice(0, 2)
            .join('')
            .toUpperCase()
        : 'U';

    const bottomActive = (key) => {
        const p = location.pathname;
        if (key === 'overview') return p === '/dashboard' || p === '/expenses' || p === '/income';
        if (key === 'analytics') return p === '/analytics';
        if (key === 'add') return p === '/add';
        if (key === 'reports') return p === '/reports';
        if (key === 'account') return p === '/profile' || p === '/settings';
        return false;
    };

    return (
        <>
            {/* Slim brand row on mobile (bottom bar is the nav) */}
            <header className="topbar">
                <Link to="/dashboard" className="topbar-brand">
                    <span className="brand-tile brand-tile-sm">
                        <Wallet size={18} />
                    </span>
                    <span className="brand-text">ExpenseTracker</span>
                </Link>
                <Link to="/profile" className="topbar-avatar" aria-label="Go to profile">
                    {initials}
                </Link>
            </header>

            {/* Desktop sidebar */}
            <aside className="navbar" aria-label="Primary navigation">
                <div className="navbar-inner">
                    <div className="navbar-brand">
                        <Link to="/dashboard">
                            <span className="brand-tile">
                                <Wallet size={20} />
                            </span>
                            <span className="brand-text">ExpenseTracker</span>
                        </Link>
                    </div>

                    <nav className="navbar-links">
                        {navItems.map((item) => (
                            <Link
                                key={item.path}
                                to={item.path}
                                className={`nav-link ${isActive(item.path) ? 'nav-link-active' : ''}`}
                            >
                                <span className="nav-link-icon">{item.icon}</span>
                                <span className="nav-link-text">{item.label}</span>
                            </Link>
                        ))}
                    </nav>

                    <Link to="/add" className="side-add">
                        <Plus size={18} /> Add Transaction
                    </Link>

                    <div className="navbar-footer">
                        <Link to="/profile" className="nav-user-section">
                            <span className="nav-user-badge">{initials}</span>
                            <span className="nav-user-meta">
                                <span className="nav-user-name">{user?.name}</span>
                                <span className="nav-user-email">{user?.email}</span>
                            </span>
                        </Link>
                        <button className="nav-logout" onClick={handleLogout}>
                            <LogOut size={18} className="nav-logout-icon" />
                            <span className="nav-logout-text">Logout</span>
                        </button>
                    </div>
                </div>
            </aside>

            {/* Mobile bottom tab bar: Overview / Analytics / + Add / Reports / Account */}
            <nav className="bottom-nav" aria-label="Main">
                <Link to="/dashboard" className={`bottom-nav-item ${bottomActive('overview') ? 'active' : ''}`}>
                    <LayoutDashboard size={24} /> Overview
                </Link>
                <Link to="/analytics" className={`bottom-nav-item ${bottomActive('analytics') ? 'active' : ''}`}>
                    <ChartPie size={24} /> Analytics
                </Link>
                <div className="add-wrap">
                    <Link to="/add" className="add-btn" aria-label="Add transaction">
                        <Plus size={26} />
                    </Link>
                    <span className={`add-lab ${bottomActive('add') ? 'active' : ''}`}>Add</span>
                </div>
                <Link to="/reports" className={`bottom-nav-item ${bottomActive('reports') ? 'active' : ''}`}>
                    <FileText size={24} /> Reports
                </Link>
                <Link to="/profile" className={`bottom-nav-item ${bottomActive('account') ? 'active' : ''}`}>
                    <UserCircle size={24} /> Account
                </Link>
            </nav>
        </>
    );
}

export default Navbar;
