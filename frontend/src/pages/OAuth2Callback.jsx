import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/auth';
import Spinner from '../components/Spinner';
import api from '../api/api';
import './OAuth2Callback.css';

function OAuth2Callback() {
    const { login } = useAuth();
    const navigate = useNavigate();

    useEffect(() => {
        let isMounted = true;
        const completeSignIn = async () => {
            try {
                const response = await api.post('/api/auth/refresh');
                await login(response.data);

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
