export const BUILT_IN_ROLES = [
  { key: 'super_admin', name: 'Super Admin', description: 'Full access to every admin page.' },
  { key: 'admin', name: 'Admin', description: 'Manage content and operations.' },
  { key: 'client', name: 'Client', description: 'Access assigned business content.' },
  { key: 'seo', name: 'SEO Specialist', description: 'Manage search engine content.' },
  { key: 'blog', name: 'Blog Manager', description: 'Manage blog content and comments.' },
  { key: 'editor', name: 'Content Editor', description: 'Edit website content and media.' },
  { key: 'viewer', name: 'Viewer', description: 'View permitted pages only.' },
];

export function getRoleName(roleKey, roles = BUILT_IN_ROLES) {
  return roles.find(role => role.key === roleKey)?.name || roleKey || 'Unassigned';
}
