'use client';

import dynamic from 'next/dynamic';

// lottie-web references document when its module is evaluated.
const Lottie = dynamic(() => import('lottie-react'), { ssr: false });

export default Lottie;
