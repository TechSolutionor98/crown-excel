import React from 'react';
import LogoClient from './LogoClient';
import { getApiBase } from '@/lib/api-helper';
import { adminFetch } from '@/lib/adminFetch';

export const metadata = { title: 'Logo Management - Admin' };
export const dynamic = 'force-dynamic';
export const revalidate = 0;

export default async function LogosPage() {
  const apiBase = getApiBase();
  let currentLogo = '/Images/footerlogo.png';
  
  try {
    const res = await adminFetch(`${apiBase}/api/logo`, { cache: 'no-store' });
    if (res.ok) {
      const data = await res.json();
      currentLogo = data.logo || '/Images/footerlogo.png';
    }
  } catch (err) {
    console.error('Failed to fetch current logo', err);
  }

  return (
    <div className="bg-white p-6 rounded shadow">
      <h2 className="text-xl font-semibold mb-4">Logo Management</h2>
      <p className="text-gray-600 mb-6">
        Manage your website logo. Changes will reflect across the entire website including the footer.
      </p>
      
      <LogoClient currentLogo={currentLogo} apiBase={apiBase} />
    </div>
  );
}
