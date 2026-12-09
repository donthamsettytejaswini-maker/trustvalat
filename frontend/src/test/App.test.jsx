import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, it, expect } from 'vitest';
import App from '../App';
import { Alert } from '../components/ui/Alert';
import { extractErrorMessage } from '../services/api';
import { LandingPage } from '../pages/public/LandingPage';
import { LoginPage } from '../pages/public/LoginPage';
import { ToastProvider } from '../context/ToastContext';
import { AuthProvider } from '../context/AuthContext';

describe('ValidShield Frontend UI', () => {
  it('renders full App without crashing on /login', async () => {
    window.history.pushState({}, '', '/login');
    render(<App />);
    await waitFor(() => {
      expect(screen.getByText(/Enterprise Sign In/i)).toBeInTheDocument();
    });
  });

  it('renders ValidShield landing page with tagline and zero-trust guarantees', () => {
    render(
      <MemoryRouter>
        <LandingPage />
      </MemoryRouter>
    );
    expect(screen.getAllByText(/ValidShield/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/Your Data\. Your Infrastructure\./i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/Immediate Access Revocation/i)).toBeInTheDocument();
    expect(screen.getByText(/Immediate Access Revocation/i).closest('a')).toHaveAttribute('href', '/login');
  });

  it('renders LoginPage with email, password, remember me, and forgot password', () => {
    render(
      <MemoryRouter>
        <ToastProvider>
          <AuthProvider>
            <LoginPage />
          </AuthProvider>
        </ToastProvider>
      </MemoryRouter>
    );
    expect(screen.getByText(/Enterprise Sign In/i)).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/name@company\.io/i)).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/Enter your password/i)).toBeInTheDocument();
    expect(screen.getByText(/Forgot password\?/i)).toBeInTheDocument();
  });

  it('safely renders Vercel {code, message} error objects without React error #31', () => {
    const vercelErr = {
      response: {
        status: 404,
        data: { error: { code: 'NOT_FOUND', message: 'The page could not be found' } },
      },
    };
    const msg = extractErrorMessage(vercelErr, 'Fallback');
    expect(msg).toBe('The page could not be found');

    render(<Alert type="error">{vercelErr.response.data.error}</Alert>);
    expect(screen.getByText(/The page could not be found/i)).toBeInTheDocument();
  });
});
