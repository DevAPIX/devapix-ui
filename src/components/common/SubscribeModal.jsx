import { useState, useEffect } from 'react';
import { getPlansByApi, subscribe, createPaymentOrder, verifyPayment } from '../../services/api';
import { X, CreditCard, Check, Loader2, AlertCircle, Zap, Crown, Rocket } from 'lucide-react';
import toast from 'react-hot-toast';

const PLAN_ICONS = {
  free: Zap,
  premium: Crown,
  enterprise: Rocket,
};

function getPlanIcon(name) {
  const key = (name || '').toLowerCase();
  for (const [k, Icon] of Object.entries(PLAN_ICONS)) {
    if (key.includes(k)) return Icon;
  }
  return Zap;
}

export default function SubscribeModal({ api, isOpen, onClose, onSuccess }) {
  const [plans, setPlans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedPlan, setSelectedPlan] = useState(null);
  const [step, setStep] = useState('select'); // select, payment, processing, success
  const [paymentData, setPaymentData] = useState(null);

  useEffect(() => {
    if (isOpen && api) {
      setStep('select');
      setSelectedPlan(null);
      setPaymentData(null);
      loadPlans();
    }
  }, [isOpen, api]);

  const loadPlans = async () => {
    setLoading(true);
    try {
      const res = await getPlansByApi(api.id);
      const allPlans = (res.data || [])
        .filter(p => p.isActive !== false && !p.isCustomPricing)
        .sort((a, b) => (parseFloat(a.price) || 0) - (parseFloat(b.price) || 0));
      setPlans(allPlans);
      if (allPlans.length > 0) setSelectedPlan(allPlans[0]);
    } catch (err) {
      toast.error('Failed to load plans');
      console.error('Error loading plans:', err);
    } finally {
      setLoading(false);
    }
  };

  const isFree = (plan) => !plan || parseFloat(plan.price) === 0;

  const handleSubscribeClick = async () => {
    if (!selectedPlan) return;

    if (isFree(selectedPlan)) {
      // Free plan: subscribe directly, no payment needed
      setStep('processing');
      try {
        await subscribe({ apiId: api.id, planId: selectedPlan.id });
        toast.success('Subscribed successfully!');
        setStep('success');
        setTimeout(() => {
          onSuccess?.();
          onClose();
        }, 1500);
      } catch (err) {
        toast.error(err.response?.data?.message || 'Subscription failed');
        setStep('select');
      }
    } else {
      // Paid plan: create payment order and open Razorpay
      setStep('payment');
      try {
        // First subscribe to create the subscription record
        const subRes = await subscribe({ apiId: api.id, planId: selectedPlan.id });
        const subscriptionId = subRes.data?.id;

        const orderRes = await createPaymentOrder({
          subscriptionId: subscriptionId,
          apiId: api.id,
          planId: selectedPlan.id,
          paymentType: 'SUBSCRIBE'
        });
        setPaymentData({ ...orderRes.data, subscriptionId });

        // Load Razorpay checkout
        loadRazorpayCheckout(orderRes.data);
      } catch (err) {
        toast.error(err.response?.data?.message || 'Failed to initiate payment');
        setStep('select');
      }
    }
  };

  const loadRazorpayCheckout = (orderData) => {
    if (window.Razorpay) {
      openRazorpayCheckout(orderData);
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => openRazorpayCheckout(orderData);
    script.onerror = () => {
      toast.error('Failed to load Razorpay. Please try again.');
      setStep('select');
    };
    document.body.appendChild(script);
  };

  const openRazorpayCheckout = (orderData) => {
    const options = {
      key: orderData.keyId,
      amount: orderData.amount * 100,
      currency: orderData.currency || 'INR',
      name: 'DevAPIX',
      description: `Subscribe - ${selectedPlan?.name || 'API Plan'}`,
      ...(orderData.testMode ? {} : { order_id: orderData.orderId }),
      handler: async function (response) {
        await handlePaymentSuccess(response, orderData);
      },
      prefill: { name: '', email: '', contact: '' },
      notes: {
        api_id: api.id,
        plan_id: selectedPlan.id,
        payment_id: orderData.paymentId
      },
      theme: { color: '#6366f1' },
      modal: {
        ondismiss: function () {
          setStep('select');
        }
      }
    };
    const rzp = new window.Razorpay(options);
    rzp.open();
  };

  const handlePaymentSuccess = async (razorpayResponse, orderData) => {
    setStep('processing');
    try {
      await verifyPayment({
        razorpayOrderId: razorpayResponse.razorpay_order_id || orderData.orderId,
        razorpayPaymentId: razorpayResponse.razorpay_payment_id,
        razorpaySignature: razorpayResponse.razorpay_signature || 'test_signature'
      });

      toast.success('Payment successful! Subscription activated.');
      setStep('success');
      setTimeout(() => {
        onSuccess?.();
        onClose();
      }, 1500);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Payment verification failed');
      setStep('select');
    }
  };

  const handleMockPayment = async () => {
    setStep('processing');
    try {
      await verifyPayment({
        razorpayOrderId: paymentData.orderId,
        razorpayPaymentId: 'pay_test_' + Date.now(),
        razorpaySignature: 'test_signature'
      });

      toast.success('Test payment successful! Subscription activated.');
      setStep('success');
      setTimeout(() => {
        onSuccess?.();
        onClose();
      }, 1500);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Payment failed');
      setStep('select');
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
          <h3 className="text-lg font-semibold text-gray-900">
            {step === 'success' ? 'Success!' : `Subscribe to ${api?.name}`}
          </h3>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 transition-colors">
            <X size={20} />
          </button>
        </div>

        {/* Content */}
        <div className="p-6">
          {loading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="animate-spin text-indigo-500" size={28} />
            </div>
          ) : step === 'select' ? (
            <>
              <p className="text-sm text-gray-500 mb-4">
                Choose a plan to subscribe to this API.
              </p>

              {plans.length === 0 ? (
                <div className="text-center py-8">
                  <div className="w-16 h-16 bg-amber-100 rounded-full flex items-center justify-center mx-auto mb-4">
                    <AlertCircle size={32} className="text-amber-500" />
                  </div>
                  <p className="text-gray-900 font-medium mb-2">No Plans Available</p>
                  <p className="text-sm text-gray-500">
                    This API doesn't have any active plans yet.
                  </p>
                </div>
              ) : (
                <>
                  {/* Plan Dropdown */}
                  <div className="mb-4">
                    <label className="block text-sm font-medium text-gray-700 mb-2">Select Plan</label>
                    <select
                      value={selectedPlan?.id || ''}
                      onChange={(e) => {
                        const plan = plans.find(p => p.id === parseInt(e.target.value));
                        setSelectedPlan(plan);
                      }}
                      className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 bg-white text-sm"
                    >
                      <option value="">-- Choose a plan --</option>
                      {plans.map((plan) => (
                        <option key={plan.id} value={plan.id}>
                          {plan.name} {isFree(plan) ? '(Free)' : `(₹${plan.price})`}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Selected Plan Details Card */}
                  {selectedPlan && (() => {
                    const Icon = getPlanIcon(selectedPlan.name);
                    const free = isFree(selectedPlan);
                    return (
                      <div className={`rounded-xl p-4 mb-4 border ${free ? 'bg-emerald-50 border-emerald-200' : 'bg-indigo-50 border-indigo-200'}`}>
                        <div className="flex items-center gap-2 mb-3">
                          <Icon size={18} className={free ? 'text-emerald-600' : 'text-indigo-600'} />
                          <h4 className={`font-semibold ${free ? 'text-emerald-900' : 'text-indigo-900'}`}>{selectedPlan.name}</h4>
                        </div>
                        {selectedPlan.description && (
                          <p className="text-xs text-gray-500 mb-3">{selectedPlan.description}</p>
                        )}
                        <div className="space-y-2 text-sm">
                          <div className="flex justify-between">
                            <span className="text-gray-600">Price:</span>
                            <span className={`font-bold ${free ? 'text-emerald-600' : 'text-indigo-600'}`}>
                              {free ? 'Free' : `₹${selectedPlan.price}`}
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-gray-600">Requests:</span>
                            <span className="font-medium text-gray-900">
                              {selectedPlan.requestLimit === -1 ? 'Unlimited' : selectedPlan.requestLimit?.toLocaleString()}
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-gray-600">Duration:</span>
                            <span className="font-medium text-gray-900">{selectedPlan.durationDays || 30} days</span>
                          </div>
                        </div>
                      </div>
                    );
                  })()}

                  {/* Subscribe / Pay Button */}
                  <button
                    onClick={handleSubscribeClick}
                    disabled={!selectedPlan}
                    className={`w-full py-3 rounded-xl font-medium transition-colors disabled:bg-gray-300 disabled:cursor-not-allowed text-white ${
                      selectedPlan && isFree(selectedPlan)
                        ? 'bg-emerald-500 hover:bg-emerald-600'
                        : 'bg-indigo-500 hover:bg-indigo-600'
                    }`}
                  >
                    {!selectedPlan
                      ? 'Select a Plan'
                      : isFree(selectedPlan)
                        ? 'Subscribe for Free'
                        : `Pay ₹${selectedPlan.price} with Razorpay`
                    }
                  </button>
                </>
              )}
            </>
          ) : step === 'payment' ? (
            <div className="text-center py-8">
              <CreditCard size={48} className="mx-auto text-indigo-500 mb-4" />
              <p className="text-lg font-medium text-gray-900 mb-2">Complete Payment</p>
              <p className="text-sm text-gray-500 mb-2">
                Plan: <span className="font-semibold">{selectedPlan?.name}</span>
              </p>
              <p className="text-sm text-gray-500 mb-6">
                Amount: <span className="font-semibold text-indigo-600 text-lg">₹{paymentData?.amount}</span>
              </p>
              <p className="text-xs text-gray-400 mb-3">
                Razorpay checkout will open in a popup
              </p>
              <button
                onClick={handleMockPayment}
                className="w-full py-3 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl font-medium transition-colors"
              >
                Simulate Payment (Test Mode)
              </button>
            </div>
          ) : step === 'processing' ? (
            <div className="text-center py-8">
              <Loader2 className="animate-spin mx-auto text-indigo-500 mb-4" size={40} />
              <p className="text-lg font-medium text-gray-900">Processing...</p>
              <p className="text-sm text-gray-500">Please wait while we set up your subscription</p>
            </div>
          ) : step === 'success' ? (
            <div className="text-center py-8">
              <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <Check size={32} className="text-green-500" />
              </div>
              <p className="text-lg font-medium text-gray-900 mb-2">Subscription Active!</p>
              <p className="text-sm text-gray-500">You can now use this API with your new API key.</p>
            </div>
          ) : null}
        </div>

        {/* Footer */}
        {step === 'select' && (
          <div className="px-6 py-4 border-t border-gray-100 bg-gray-50">
            <button
              onClick={onClose}
              className="w-full py-2.5 border border-gray-300 text-gray-700 rounded-xl font-medium hover:bg-gray-100 transition-colors"
            >
              Cancel
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
