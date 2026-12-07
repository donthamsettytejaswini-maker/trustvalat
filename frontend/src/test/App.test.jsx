import React from 'react';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, it, expect } from 'vitest';
import { LandingPage } from '../pages/public/LandingPage';
import { LoginPage } from '../pages/public/LoginPage';
import { ToastProvider } from '../context/ToastContext';
import { AuthProvider } from '../context/AuthContext';

describe('ValidShield Frontend UI', () => {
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
});
