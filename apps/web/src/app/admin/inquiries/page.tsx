import type { Metadata } from 'next';
import { Inquiries } from '@/components/admin/inquiries';

export const metadata: Metadata = { title: 'Questions' };

export default function InquiriesPage() {
  return <Inquiries />;
}
