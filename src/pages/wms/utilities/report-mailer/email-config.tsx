import { useEffect } from 'react';
import { useRouter } from 'next/router';

export default function LegacyReportMailerEmailConfigRoute() {
  const router = useRouter();
  useEffect(() => { router.replace('/wms/utilities/email-config'); }, [router]);
  return null;
}
