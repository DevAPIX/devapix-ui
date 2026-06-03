import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { getApiById, getPlansByApi } from '../services/api';
import { useAuth } from '../context/AuthContext';
import Badge from '../components/common/Badge';
import SubscribeModal from '../components/common/SubscribeModal';
import { Globe, Zap, ArrowLeft, Shield, CreditCard } from 'lucide-react';
import toast from 'react-hot-toast';

export default function ApiDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  
  const [api, setApi] = useState(null);
  const [plans, setPlans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showSubscribeModal, setShowSubscribeModal] = useState(false);

  useEffect(() => {
    const fetchDetails = async () => {
      try {
        const [apiRes, plansRes] = await Promise.all([
          getApiById(id),
          getPlansByApi(id)
        ]);
        setApi(apiRes.data);
        setPlans(plansRes.data || []);
      } catch (err) {
        toast.error('Failed to load API details. It may not exist.');
        navigate('/catalog');
      } finally {
        setLoading(false);
      }
    };
    fetchDetails();
  }, [id, navigate]);

  if (loading) {
    return (
      <div className="flex justify-center items-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600"></div>
      </div>
    );
  }

  if (!api) return null;

  const isOwner = user && api.ownerId === user.id;

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <button 
        onClick={() => navigate('/catalog')}
        className="flex items-center gap-2 text-gray-500 hover:text-gray-900 transition-colors text-sm font-medium"
      >
        <ArrowLeft size={16} /> Back to Catalog
      </button>

      <div className="bg-white border border-gray-200 rounded-2xl p-8 shadow-sm">
        <div className="flex items-start justify-between mb-6">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-2xl bg-indigo-50 flex items-center justify-center flex-shrink-0">
              <Zap size={32} className="text-indigo-600" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-gray-900 mb-1">{api.name}</h1>
              <div className="flex items-center gap-3">
                <Badge label={api.visibility} color={api.visibility === 'PUBLIC' ? 'green' : 'yellow'} />
                {api.status === 'DEPRECATED' && <Badge label="Deprecated" color="red" />}
                {api.visibility === 'PRIVATE' && (
                  <span className="flex items-center gap-1 text-xs text-amber-600 font-medium">
                    <Shield size={14} /> Unlisted (Access via this direct link only)
                  </span>
                )}
                {isOwner && <Badge label="Your API" color="violet" />}
              </div>
              {api.publisherName && (
                <p className="text-gray-500 text-sm mt-2">Published by <span className="font-medium text-gray-700">{api.publisherName}</span></p>
              )}
            </div>
          </div>
        </div>

        <div className="prose prose-sm max-w-none text-gray-600 mb-8">
          <p>{api.description}</p>
        </div>

        <div className="flex items-center gap-2 text-gray-700 bg-gray-50 p-4 rounded-xl border border-gray-100 font-mono text-sm">
          <Globe size={18} className="text-gray-400" />
          {api.baseUrl}
        </div>
      </div>

      <div>
        <h2 className="text-xl font-bold text-gray-900 mb-4">Available Plans</h2>
        {isOwner ? (
          <div className="bg-blue-50 border border-blue-200 text-blue-700 p-4 rounded-xl text-sm">
            You cannot subscribe to your own API.
          </div>
        ) : api.status === 'DEPRECATED' ? (
          <div className="bg-rose-50 border border-rose-200 text-rose-700 p-4 rounded-xl text-sm">
            This API has been deprecated by the owner. New subscriptions are no longer available.
          </div>
        ) : plans.length === 0 ? (
          <div className="bg-gray-50 border border-gray-200 text-gray-500 p-8 rounded-xl text-center">
            No plans available for this API yet.
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {plans.map(plan => {
                const free = parseFloat(plan.price) === 0;
                return (
                  <div key={plan.id} className="bg-white border border-gray-200 hover:border-indigo-300 hover:shadow-md rounded-2xl p-6 transition-all flex flex-col">
                    <div className="flex items-start justify-between mb-4">
                      <div>
                        <h3 className="text-lg font-bold text-gray-900">{plan.name}</h3>
                        <p className="text-gray-500 text-sm mt-1">{plan.description}</p>
                      </div>
                      {plan.isCustomPricing
                        ? <Badge label="Custom" color="yellow" />
                        : <span className="text-2xl text-indigo-600 font-black">{free ? 'Free' : `₹${plan.price}`}</span>
                      }
                    </div>
                    
                    <div className="space-y-3 mb-6 flex-1">
                      <div className="flex justify-between items-center py-2 border-b border-gray-100">
                        <span className="text-gray-500 text-sm">Request Limit</span>
                        <span className="text-gray-900 font-semibold">{plan.requestLimit === -1 ? 'Unlimited' : plan.requestLimit?.toLocaleString()}</span>
                      </div>
                      <div className="flex justify-between items-center py-2 border-b border-gray-100">
                        <span className="text-gray-500 text-sm">Duration</span>
                        <span className="text-gray-900 font-semibold">{plan.durationDays} days</span>
                      </div>
                    </div>

                    {!free && !plan.isCustomPricing && (
                      <div className="flex items-center gap-1.5 text-xs text-gray-400 mb-3">
                        <CreditCard size={12} />
                        <span>Payment via Razorpay</span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Single Subscribe Button */}
            <button 
              onClick={() => setShowSubscribeModal(true)}
              className="mt-6 w-full py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded-xl transition-all shadow-sm text-sm"
            >
              Choose Plan & Subscribe
            </button>
          </>
        )}
      </div>

      {/* Subscribe Modal */}
      <SubscribeModal
        api={api}
        isOpen={showSubscribeModal}
        onClose={() => setShowSubscribeModal(false)}
        onSuccess={() => {
          setShowSubscribeModal(false);
          navigate('/subscriptions');
        }}
      />
    </div>
  );
}
