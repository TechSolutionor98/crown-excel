import { NextResponse } from 'next/server';
import { getDb } from '@/lib/mongodb';
import { logActivity } from '@/lib/activity-logger';
import { hasAdminPageAccess } from '@/lib/adminSession';

async function getSubmissions() {
  const db = await getDb();
  return db.collection('contact_submissions').find().sort({ _id: -1 }).toArray();
}

async function saveSubmission({ name, email, phone, subject, service, comments, productName, productBarcode }) {
  const db = await getDb();
  const doc = {
    name,
    email,
    phone,
    subject,
    service,
    productName: productName || null,
    productBarcode: productBarcode || null,
    comments,
    createdAt: new Date().toISOString()
  };
  const res = await db.collection('contact_submissions').insertOne(doc);
  return { id: res.insertedId.toString(), ...doc };
}

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': process.env.NEXT_PUBLIC_BASE_URL || 'http://localhost:2999',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};  

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

export async function GET() {
  try {
    if (!(await hasAdminPageAccess('/admin/contact-submissions', 'view'))) return NextResponse.json({ error: 'View access to Inquiry Form is required.' }, { status: 403, headers: CORS_HEADERS });
    const subs = await getSubmissions();
    return NextResponse.json(subs.map(s => ({
      id: s._id?.toString?.() || s.id,
      name: s.name,
      email: s.email,
      phone: s.phone,
      subject: s.subject,
      service: s.service,
      productName: s.productName,
      productBarcode: s.productBarcode,
      comments: s.comments,
      createdAt: s.createdAt
    })), { headers: CORS_HEADERS });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: 'Failed to read contact submissions' }, { status: 500, headers: CORS_HEADERS });
  }
}

export async function POST(request) {
  try {
    const body = await request.json();
    const { name, email, phone, subject, service, comments, productName, productBarcode } = body || {};
    if (!name || !email || !phone || !subject || !service || !comments) {
      return NextResponse.json({ error: 'All fields are required' }, { status: 400, headers: CORS_HEADERS });
    }

    // Verify that OTP was verified for this email
    const db = await getDb();
    const otpRecord = await db.collection('otps').findOne({ email, verified: true });
    if (!otpRecord) {
      return NextResponse.json({ error: 'Email not verified. Please verify OTP first.' }, { status: 403, headers: CORS_HEADERS });
    }

    const entry = await saveSubmission({ name, email, phone, subject, service, comments, productName, productBarcode });

    await logActivity(request, 'contact_submission', name, { email, subject, service, productName, productBarcode });

    // Clean up used OTP
    await db.collection('otps').deleteMany({ email });

    return NextResponse.json({ ok: true, entry }, { status: 201, headers: CORS_HEADERS });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: 'Failed to save contact submission' }, { status: 500, headers: CORS_HEADERS });
  }
}
