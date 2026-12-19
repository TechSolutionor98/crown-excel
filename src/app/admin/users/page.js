import React from 'react';
import UsersClient from './UsersClient';
import { getApiBase } from '@/lib/api-helper';
import { getDb } from '@/lib/mongodb';
import { hasAdminPageAccess } from '@/lib/adminSession';

export const metadata = { title: 'Users - Admin' };
export const dynamic = 'force-dynamic';
export const revalidate = 0;

export default async function UsersPage() {
  const apiBase = getApiBase();
  const canManageUsers = await hasAdminPageAccess('/admin/users', 'edit');
  let users = [];
  let websites = [];

  try {
    if (await hasAdminPageAccess('/admin/users', 'view')) {
      const rows = await (await getDb()).collection('cms_users')
        .find({})
        .sort({ createdAt: -1 })
        .project({ passwordHash: 0 })
        .toArray();
      users = rows.map(user => ({
        ...user,
        _id: user._id.toString(),
        roles: Array.isArray(user.roles) && user.roles.length ? user.roles : [user.role || 'editor'],
        assignedWebsites: (user.assignedWebsites || []).map(id => id.toString()),
      }));
    }
  } catch (err) {
    console.error('Failed to fetch data', err);
  }

  return (
    <div>
      <h1 className='text-[30px] font-bold tracking-tight'>User management</h1>
      <p className="text-sm text-gray-600">
        Create users, define roles, and control page access from one place.
      </p>
      <div className="mt-5">
        <UsersClient initialUsers={users} websites={websites} apiBase={apiBase} canManageUsers={canManageUsers} />
      </div>
    </div>
  );
}
