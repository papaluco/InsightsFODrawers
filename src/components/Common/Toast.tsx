import React from 'react';
import { Toaster, toast as hotToast } from 'react-hot-toast';
import { useStore } from '../../store/useStore';
import { CheckCircle2, XCircle, AlertCircle, Info } from 'lucide-react';

interface ToastProps {
  message: string;
  type?: 'success' | 'error' | 'warning' | 'info';
}

export const Toast: React.FC<ToastProps> = ({ message, type = 'info' }) => {
  // const darkMode = useStore(state => state.darkMode);

  const icons = {
    success: <CheckCircle2 className="w-5 h-5 text-white" />,
    error: <XCircle className="w-5 h-5 text-white" />,
    warning: <AlertCircle className="w-5 h-5 text-white" />,
    info: <Info className="w-5 h-5 text-white" />
  };

  const bgClass =
    type === 'success' ? 'bg-green-600 text-white' :
    type === 'error' ? 'bg-red-600 text-white' :
    type === 'warning' ? 'bg-yellow-500 text-white' :
    type === 'info' ? 'bg-blue-600 text-white' :
    'bg-white text-gray-900';

  return (
    <div role="alert" className={`shadow-lg rounded-lg py-3 px-4 flex items-center space-x-3 ${bgClass}`}>
      {icons[type]}
      <p className={`text-sm`}>{message}</p>
    </div>
  );
};

export const ToastContainer: React.FC = () => {
  const darkMode = useStore(state => state.darkMode);

  return (
    <Toaster
      position="top-center"
      toastOptions={{
        duration: 5000,
        className: darkMode ? 'dark' : '',
        style: {
          background: 'transparent',
          boxShadow: 'none',
          padding: 0
        }
      }}
    />
  );
};

export const toast = {
  success: (message: string) => hotToast.custom(<Toast message={message} type="success" />),
  error: (message: string) => hotToast.custom(<Toast message={message} type="error" />),
  warning: (message: string) => hotToast.custom(<Toast message={message} type="warning" />),
  info: (message: string) => hotToast.custom(<Toast message={message} type="info" />)
};