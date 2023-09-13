'use client'
import { useEffect } from 'react';
import { useRouter } from 'next/router';

export default function Custom404() {
  const router = useRouter();

  useEffect(() => {
    if (router.asPath.startsWith('/admin')) {
      router.replace('/admin');
    } else {
      router.replace('/dashboard');
    }
  }, [router]);

  return null;
};
