import { lazy, Suspense, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bot, ArrowRight, Settings2, Radio, Braces, BarChart3, ThumbsUp, ClipboardList } from 'lucide-react';
import { AIConfigDrawer } from '../components/Settings/AI/AIConfigDrawer';
import { SystemSettingsDrawer } from '../components/Settings/System/SystemSettingsDrawer';
import { TelemetrySettingsDrawer } from '../components/Settings/Telemetry/TelemetrySettingsDrawer';

const ProductFeedbackDrawer = lazy(() => import('../components/Settings/Feedback/ProductFeedbackDrawer'));

const MOCK_USER_ROLE = 'customer_support';
const SYSTEM_SETTINGS_ROLES = ['customer_support', 'technical_support'];

const SettingPage = () => {
  const navigate = useNavigate();
  const [isAIDrawerOpen,          setIsAIDrawerOpen]          = useState(false);
  const [isSystemDrawerOpen,      setIsSystemDrawerOpen]      = useState(false);
  const [isTelemetryDrawerOpen,   setIsTelemetryDrawerOpen]   = useState(false);
  const [isFeedbackDrawerOpen,    setIsFeedbackDrawerOpen]    = useState(false);

  const canAccessSystemSettings = SYSTEM_SETTINGS_ROLES.includes(MOCK_USER_ROLE);

  return (
    <div className="min-h-full">
      <header className="mb-10">
        <h1 className="text-3xl font-bold text-gray-900 tracking-tight">Settings Hub</h1>
        <p className="text-gray-500 mt-1">Manage your platform intelligence and data rules.</p>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* AI Card */}
        <div
          onClick={() => setIsAIDrawerOpen(true)}
          className="group bg-white p-6 rounded-2xl border border-gray-200 shadow-sm hover:shadow-xl transition-all cursor-pointer"
        >
          <div className="w-12 h-12 bg-purple-50 text-purple-600 rounded-xl flex items-center justify-center mb-4">
            <Bot size={24} />
          </div>
          <h3 className="text-xl font-bold mb-2">AI Configuration</h3>
          <p className="text-gray-500 text-sm mb-6">Fine-tune model parameters and personas.</p>
          <div className="text-purple-600 font-semibold flex items-center gap-2">
            Configure <ArrowRight size={16} />
          </div>
        </div>

        {/* System Settings Card — role-gated */}
        {canAccessSystemSettings && (
          <div
            onClick={() => setIsSystemDrawerOpen(true)}
            className="group bg-white p-6 rounded-2xl border border-gray-200 shadow-sm hover:shadow-xl transition-all cursor-pointer"
          >
            <div className="w-12 h-12 bg-teal-50 text-teal-600 rounded-xl flex items-center justify-center mb-4">
              <Settings2 size={24} />
            </div>
            <h3 className="text-xl font-bold mb-2">System Settings</h3>
            <p className="text-gray-500 text-sm mb-6">Manage global and district-level configuration.</p>
            <div className="text-teal-600 font-semibold flex items-center gap-2">
              Configure <ArrowRight size={16} />
            </div>
          </div>
        )}

        {/* Product Feedback Card — same support-role gate as System Settings */}
        {canAccessSystemSettings && (
          <div
            onClick={() => setIsFeedbackDrawerOpen(true)}
            onMouseEnter={() => import('../components/Settings/Feedback/ProductFeedbackDrawer')}
            className="group bg-white p-6 rounded-2xl border border-gray-200 shadow-sm hover:shadow-xl transition-all cursor-pointer"
          >
            <div className="w-12 h-12 bg-rose-50 text-rose-600 rounded-xl flex items-center justify-center mb-4">
              <ThumbsUp size={24} />
            </div>
            <h3 className="text-xl font-bold mb-2">Product Feedback</h3>
            <p className="text-gray-500 text-sm mb-6">Helpful ratings, reasons, and comments across Insights, KPI details, Schoolie AI, and Reports.</p>
            <div className="text-rose-600 font-semibold flex items-center gap-2">
              View Feedback <ArrowRight size={16} />
            </div>
          </div>
        )}

        {/* Telemetry Settings Card */}
        <div
          onClick={() => setIsTelemetryDrawerOpen(true)}
          className="group bg-white p-6 rounded-2xl border border-gray-200 shadow-sm hover:shadow-xl transition-all cursor-pointer"
        >
          <div className="w-12 h-12 bg-indigo-50 text-indigo-600 rounded-xl flex items-center justify-center mb-4">
            <Radio size={24} />
          </div>
          <h3 className="text-xl font-bold mb-2">Telemetry Settings</h3>
          <p className="text-gray-500 text-sm mb-6">Configure error, usage, and performance tracking globally or by district.</p>
          <div className="text-indigo-600 font-semibold flex items-center gap-2">
            Configure <ArrowRight size={16} />
          </div>
        </div>

        {/* Insights Settings Card */}
        <div
          onClick={() => navigate('/settings/insights')}
          className="group bg-white p-6 rounded-2xl border border-gray-200 shadow-sm hover:shadow-xl transition-all cursor-pointer"
        >
          <div className="w-12 h-12 bg-sky-50 text-sky-600 rounded-xl flex items-center justify-center mb-4">
            <BarChart3 size={24} />
          </div>
          <h3 className="text-xl font-bold mb-2">Insights Settings</h3>
          <p className="text-gray-500 text-sm mb-6">Configure how Insights displays data across the system.</p>
          <div className="text-sky-600 font-semibold flex items-center gap-2">
            Configure <ArrowRight size={16} />
          </div>
        </div>

        {/* Demo – JSON Payload Template Card */}
        <div
          onClick={() => navigate('/settings/json-payload-demo')}
          className="group bg-white p-6 rounded-2xl border border-gray-200 shadow-sm hover:shadow-xl transition-all cursor-pointer"
        >
          <div className="w-12 h-12 bg-amber-50 text-amber-600 rounded-xl flex items-center justify-center mb-4">
            <Braces size={24} />
          </div>
          <h3 className="text-xl font-bold mb-2">Demo – JSON Payload Template</h3>
          <p className="text-gray-500 text-sm mb-6">Preview how MV and PBI report configurations display to users.</p>
          <div className="text-amber-600 font-semibold flex items-center gap-2">
            View Demo <ArrowRight size={16} />
          </div>
        </div>

        {/* Demo – Onboarding Card (demo-only entry point; in production Onboarding is a main-menu item) */}
        <div
          onClick={() => navigate('/settings/onboarding-demo')}
          className="group bg-white p-6 rounded-2xl border border-gray-200 shadow-sm hover:shadow-xl transition-all cursor-pointer"
        >
          <div className="w-12 h-12 bg-emerald-50 text-emerald-600 rounded-xl flex items-center justify-center mb-4">
            <ClipboardList size={24} />
          </div>
          <h3 className="text-xl font-bold mb-2">Demo – Onboarding</h3>
          <p className="text-gray-500 text-sm mb-6">District onboarding: configuration, checklist, fulfillment, Data Exchange tracking, and reporting.</p>
          <div className="text-emerald-600 font-semibold flex items-center gap-2">
            View Demo <ArrowRight size={16} />
          </div>
        </div>
      </div>

      {isAIDrawerOpen && (
        <AIConfigDrawer
          isOpen={isAIDrawerOpen}
          onClose={() => setIsAIDrawerOpen(false)}
        />
      )}

      {isSystemDrawerOpen && (
        <SystemSettingsDrawer
          isOpen={isSystemDrawerOpen}
          onClose={() => setIsSystemDrawerOpen(false)}
        />
      )}

      {isTelemetryDrawerOpen && (
        <TelemetrySettingsDrawer
          isOpen={isTelemetryDrawerOpen}
          onClose={() => setIsTelemetryDrawerOpen(false)}
        />
      )}

      {isFeedbackDrawerOpen && (
        <Suspense fallback={null}>
          <ProductFeedbackDrawer
            isOpen={isFeedbackDrawerOpen}
            onClose={() => setIsFeedbackDrawerOpen(false)}
          />
        </Suspense>
      )}
    </div>
  );
};

export default SettingPage;
