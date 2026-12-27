'use client';

import Link from 'next/link';
import { motion } from 'framer-motion';
import { Home } from 'lucide-react';
import GoogleAuthButton from '../components/auth/GoogleAuthButton';
import Lottie from '../components/Lottie';
import adminAnimation from '../assets/Admin.json';

const AdminLogin = () => {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-gradient-to-br from-blue-50 to-gray-100 py-12 px-4 sm:px-6 lg:px-8">
      <motion.div
        className="max-w-md w-full space-y-8 bg-white p-8 rounded-xl shadow-lg relative overflow-hidden"
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.3 }}
      >
        <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-blue-400 to-blue-600" />

        <div className="text-center">
          <div className="mx-auto h-32 w-32 flex items-center justify-center transform transition-transform hover:scale-110">
            <Lottie
              animationData={adminAnimation}
              loop={true}
              style={{ width: '100%', height: '100%' }}
            />
          </div>
          <h2 className="mt-6 text-3xl font-extrabold text-gray-900">Loan Officer Portal</h2>
          <p className="mt-2 text-sm text-gray-600">
            Access your dashboard to manage loan applications
          </p>
        </div>

        <motion.div
          className="mt-8 space-y-6"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
        >
          <GoogleAuthButton adminOnly />
        </motion.div>

        <div className="mt-4 text-center">
          <Link
            href="/"
            className="text-sm text-gray-600 hover:text-blue-600 transition-colors duration-200 flex items-center justify-center gap-1"
          >
            <Home className="h-4 w-4" />
            <span>Back to Homepage</span>
          </Link>
        </div>
      </motion.div>
    </div>
  );
};

export default AdminLogin;
