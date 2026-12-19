import { NextResponse } from 'next/server';
import { getDb } from '@/lib/mongodb';
import { logActivity } from '@/lib/activity-logger';
import { hasAdminPageAccess } from '@/lib/adminSession';
import { ADMIN_PAGES, legacyPageAccess, normalizePageAccess } from '@/lib/adminAccess';
import { BUILT_IN_ROLES } from '@/lib/adminRoles';

function jsonResponse(data, status = 200) {
  return NextResponse.json(data, { status });
}

function slugify(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 48);
}

function builtInRole(role) {
  return {
    ...role,
    builtIn: true,
    pageAccess: Object.fromEntries(
      ADMIN_PAGES
        .map(page => [page.path, legacyPageAccess([role.key], page.path)])
        .filter(([, access]) => access !== 'none'),
    ),
  };
}

async function getRoles() {
  const db = await getDb();
  const custom = await db.collection('cms_roles').find({}).sort({ name: 1 }).toArray();
  return [
    ...BUILT_IN_ROLES.map(builtInRole),
    ...custom.map(role => ({
      ...role,
      _id: role._id.toString(),
      key: role.key,
      builtIn: false,
      pageAccess: normalizePageAccess(role.pageAccess) || {},
    })),
  ];
}

export async function GET() {
  try {
    if (!(await hasAdminPageAccess('/admin/users', 'view'))) {
      return jsonResponse({ error: 'You do not have permission to view roles.' }, 403);
    }
    return jsonResponse({ roles: await getRoles() });
  } catch (error) {
    console.error('GET /api/cms/roles error:', error);
    return jsonResponse({ error: 'Failed to fetch roles.' }, 500);
  }
}

export async function POST(request) {
  try {
    if (!(await hasAdminPageAccess('/admin/users', 'edit'))) {
      return jsonResponse({ error: 'You do not have permission to manage roles.' }, 403);
    }

    const body = await request.json();
    const name = String(body.name || '').trim();
    const description = String(body.description || '').trim();
    if (!name) return jsonResponse({ error: 'Role name is required.' }, 400);

    const key = slugify(name);
    if (!key) return jsonResponse({ error: 'Use letters or numbers in the role name.' }, 400);
    if (BUILT_IN_ROLES.some(role => role.key === key)) {
      return jsonResponse({ error: 'That role name is already reserved.' }, 409);
    }

    const db = await getDb();
    const collection = db.collection('cms_roles');
    const existing = await collection.findOne({ $or: [{ key }, { name: { $regex: `^${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, $options: 'i' } }] });
    if (existing) return jsonResponse({ error: 'A role with this name already exists.' }, 409);

    const doc = {
      key,
      name,
      description,
      pageAccess: normalizePageAccess(body.pageAccess) || {},
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    const result = await collection.insertOne(doc);
    await logActivity(request, 'create_role', name, { id: result.insertedId.toString(), key });

    return jsonResponse({
      ok: true,
      role: { ...doc, _id: result.insertedId.toString(), builtIn: false },
    }, 201);
  } catch (error) {
    console.error('POST /api/cms/roles error:', error);
    return jsonResponse({ error: 'Failed to create role.' }, 500);
  }
}

export async function PATCH(request) {
  try {
    if (!(await hasAdminPageAccess('/admin/users', 'edit'))) {
      return jsonResponse({ error: 'You do not have permission to manage roles.' }, 403);
    }

    const body = await request.json();
    const key = String(body.key || '').trim();
    if (!key || BUILT_IN_ROLES.some(role => role.key === key)) {
      return jsonResponse({ error: 'Only custom roles can be updated.' }, 400);
    }

    const update = { updatedAt: new Date().toISOString() };
    if (body.name !== undefined) {
      const name = String(body.name).trim();
      if (!name) return jsonResponse({ error: 'Role name is required.' }, 400);
      update.name = name;
    }
    if (body.description !== undefined) update.description = String(body.description).trim();
    if (body.pageAccess !== undefined) update.pageAccess = normalizePageAccess(body.pageAccess) || {};

    const db = await getDb();
    const result = await db.collection('cms_roles').updateOne({ key }, { $set: update });
    if (!result.matchedCount) return jsonResponse({ error: 'Role not found.' }, 404);
    await logActivity(request, 'update_role', key, { key });
    return jsonResponse({ ok: true });
  } catch (error) {
    console.error('PATCH /api/cms/roles error:', error);
    return jsonResponse({ error: 'Failed to update role.' }, 500);
  }
}

export async function DELETE(request) {
  try {
    if (!(await hasAdminPageAccess('/admin/users', 'edit'))) {
      return jsonResponse({ error: 'You do not have permission to manage roles.' }, 403);
    }

    const key = new URL(request.url).searchParams.get('key');
    if (!key || BUILT_IN_ROLES.some(role => role.key === key)) {
      return jsonResponse({ error: 'Only custom roles can be deleted.' }, 400);
    }

    const db = await getDb();
    const assigned = await db.collection('cms_users').countDocuments({ $or: [{ role: key }, { roles: key }] });
    if (assigned > 0) {
      return jsonResponse({ error: 'This role is assigned to users. Reassign them before deleting it.' }, 409);
    }

    const result = await db.collection('cms_roles').deleteOne({ key });
    if (!result.deletedCount) return jsonResponse({ error: 'Role not found.' }, 404);
    await logActivity(request, 'delete_role', key, { key });
    return jsonResponse({ ok: true });
  } catch (error) {
    console.error('DELETE /api/cms/roles error:', error);
    return jsonResponse({ error: 'Failed to delete role.' }, 500);
  }
}
