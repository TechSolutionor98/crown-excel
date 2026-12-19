import React from 'react';
import SeoEditorClient from './SeoEditorClient';
import { ObjectId } from 'mongodb';
import { getApiBase } from '@/lib/api-helper';
import { adminFetch } from '@/lib/adminFetch';
import { getDb } from '@/lib/mongodb';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function generateMetadata({ params }) {
  return { title: 'Edit SEO - Admin' };
}

export default async function SeoEditPage({ params }) {
  const { routeId } = await params;
  const apiBase = getApiBase();
  
  let seoData = null;
  let routeData = null;
  let isNew = true;

  try {
    // Read route metadata directly so SEO view access does not require Pages & Routes access.
    if (ObjectId.isValid(routeId)) {
      const route = await (await getDb()).collection('cms_routes').findOne({
        _id: new ObjectId(routeId),
        websiteId: 'default',
      });
      if (route) {
        routeData = { ...route, _id: route._id.toString() };
      }
    }

    // Fetch SEO data
    const seoRes = await adminFetch(`${apiBase}/api/cms/seo?routeId=${routeId}&websiteId=default`, { cache: 'no-store' });
    if (seoRes.ok) {
      const seoJson = await seoRes.json();
      seoData = seoJson.seo || null;
      isNew = seoJson.isNew || false;
    }
  } catch (err) {
    console.error('Failed to fetch SEO data', err);
  }

  return (
    <div>
      <h1 className='text-[30px] font-bold'>EDIT SEO</h1>
      <p className="text-sm text-gray-600 mb-1">
        {routeData ? (
          <>Managing SEO for: <code className="font-mono bg-gray-100 px-2 py-0.5 rounded text-[#084032]">{routeData.path}</code></>
        ) : (
          'Loading page information...'
        )}
      </p>
      <div className="mt-5">
        <SeoEditorClient
          initialSeo={seoData}
          routeId={routeId}
          routePath={routeData?.path || ''}
          apiBase={apiBase}
          isNew={isNew}
        />
      </div>
    </div>
  );
}
