import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import Spinner from '../components/Spinner';
import './OAuth2Callback.css';

function OAuth2Callback() {
    const { login } = useAuth();
    const navigate = useNavigate();

    useEffect(() => {
        let isMounted = true;
        const completeSignIn = async () => {
            const params = new URLSearchParams(window.location.search);
            const token = params.get('token');
            if (!token) {
                navigate('/login');
                return;
            }
            try {
                const base64Url = token.split('.')[1];
                const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
                const jsonPayload = decodeURIComponent(
                    atob(base64)
                        .split('')
                        .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
                        .join('')
                );
                const decoded = JSON.parse(jsonPayload);

                await login({
                    token: token,
                    email: decoded.sub,
                    name: decoded.name,
                    role: decoded.role,
                    userId: decoded.userId
                });

                if (isMounted) navigate('/dashboard');
            } catch {
                if (isMounted) navigate('/login');
            }
        };
        completeSignIn();
        return () => { isMounted = false; };
    }, [login, navigate]);

    return (
        <div className="oauth-callback">
            <div className="oauth-card">
                <Spinner label="Completing sign in..." />
            </div>
        </div>
    );
}

export default OAuth2Callback;
