import React from 'react';
import dynamic from 'next/dynamic';

const UpsCopyPdf = dynamic(() => import("../../../components/pdf/UpsCopyPdf"), { ssr: false });

function MyPage() {
  return (
    <div>
      <UpsCopyPdf />
    </div>
  );
}

export default MyPage;
