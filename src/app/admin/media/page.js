import React from 'react';
import MediaLibraryClient from './MediaLibraryClient';
import { getApiBase } from '@/lib/api-helper';
import { adminFetch } from '@/lib/adminFetch';

export const metadata = { title: 'Media Library - Admin' };
export const dynamic = 'force-dynamic';
export const revalidate = 0;

export default async function MediaPage() {
  const apiBase = getApiBase();
  let mediaData = { media: [], total: 0, folders: [] };

  try {
    const res = await adminFetch(`${apiBase}/api/cms/media?websiteId=default&limit=24`, { cache: 'no-store' });
    if (res.ok) {
      mediaData = await res.json();
    }
  } catch (err) {
    console.error('Failed to fetch media', err);
  }

  return (
    <div>
      <h1 className='text-[30px] font-bold'>MEDIA LIBRARY</h1>
      <p className="text-sm text-gray-600">
        Upload, manage, and organize your images and media files.
      </p>
      <div className="mt-5">
        <MediaLibraryClient
          initialMedia={mediaData.media}
          initialTotal={mediaData.total}
          initialFolders={mediaData.folders}
          apiBase={apiBase}
        />
      </div>
    </div>
  );
}
