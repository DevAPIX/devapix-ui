import { useState, useEffect } from 'react';
import { getPlansByApi, renewSubscription, createPaymentOrder, verifyPayment } from '../../services/api';
import { X, CreditCard, Check, Loader2, AlertCircle } from 'lucide-react';
import toast from 'react-hot-toast';

// Razorpay Key - loaded from backend config (test mode)
// User's credentials: rzp_test_Swq7UEebNy1fGA / aQLISambRwIeqYSE6m6kR6ii

export default function RenewModal({ subscription, isOpen, onClose, onSuccess }) {
  const [plans, setPlans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedPlan, setSelectedPlan] = useState(null);
  const [step, setStep] = useState('select'); // select, payment, processing, success
  const [paymentData, setPaymentData] = useState(null);

  useEffect(() => {
    if (isOpen && subscription) {
      loadPlans();
    }
  }, [isOpen, subscription]);

  const loadPlans = async () => {
    setLoading(true);
    try {
      const res = await getPlansByApi(subscription.apiId);
      console.log('All plans from API:', res.data);
      
      const availablePlans = res.data
        .filter(p => {
          const price = parseFloat(p.price) || 0;
          const isFree = price === 0 || p.name.toLowerCase().includes('free');
          if (isFree && subscription.hasUsedFreePlan) return false;
          return true;
        })
        .sort((a, b) => (parseFloat(a.price) || 0) - (parseFloat(b.price) || 0));
      
      console.log('Filtered plans:', availablePlans);
      setPlans(availablePlans);
      setSelectedPlan(availablePlans[0] || null);
    } catch (err) {
      toast.error('Failed to load plans');
      console.error('Error loading plans:', err);
    } finally {
      setLoading(false);
    }
  };

  const handlePlanSelectAndPay = async (plan) => {
    setSelectedPlan(plan);
    const price = parseFloat(plan.price) || 0;
    const isFree = price === 0 || plan.name.toLowerCase().includes('free');

    if (isFree) {
      setStep('processing');
      try {
        await renewSubscription(subscription.id, plan.id);
        toast.success('Subscription renewed to Free plan!');
        setStep('success');
        setTimeout(() => {
          onSuccess();
          onClose();
        }, 1500);
      } catch (err) {
        toast.error(err.response?.data?.message || 'Failed to renew');
        setStep('select');
      }
      return;
    }
    
    // Go directly to payment for paid plans
    setStep('payment');
    try {
      const orderRes = await createPaymentOrder({
        subscriptionId: subscription.id,
        apiId: subscription.apiId,
        planId: plan.id,
        paymentType: 'RENEW'
      });
      setPaymentData(orderRes.data);
      
      // Load Razorpay script for real checkout
      loadRazorpayCheckout(orderRes.data);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to create payment order');
      setStep('select');
    }
  };

  const loadRazorpayCheckout = (orderData) => {
    // Load Razorpay script dynamically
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
      key: orderData.keyId || RAZORPAY_KEY_ID,
      amount: orderData.amount * 100, // Razorpay expects amount in paise
      currency: orderData.currency || 'INR',
      name: 'DevAPIX',
      description: `Renew Subscription - ${selectedPlan?.name || 'API Plan'}`,
      ...(orderData.testMode ? {} : { order_id: orderData.orderId }),
      handler: async function (response) {
        // Handle successful payment
        await handlePaymentSuccess(response, orderData);
      },
      prefill: {
        name: '',
        email: '',
        contact: ''
      },
      notes: {
        subscription_id: subscription.id,
        plan_id: selectedPlan.id,
        payment_id: orderData.paymentId
      },
      theme: {
        color: '#6366f1'
      },
      modal: {
        ondismiss: function() {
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
      // Verify payment
      await verifyPayment({
        razorpayOrderId: razorpayResponse.razorpay_order_id || orderData.orderId,
        razorpayPaymentId: razorpayResponse.razorpay_payment_id,
        razorpaySignature: razorpayResponse.razorpay_signature || 'test_signature'
      });

      // Renew subscription
      await renewSubscription(subscription.id, selectedPlan.id);
      
      toast.success('Payment successful! Subscription renewed.');
      setStep('success');
      setTimeout(() => {
        onSuccess();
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
      // Simulate payment success in test mode
      await verifyPayment({
        razorpayOrderId: paymentData.orderId,
        razorpayPaymentId: 'pay_test_' + Date.now(),
        razorpaySignature: 'test_signature'
      });

      // Renew subscription
      await renewSubscription(subscription.id, selectedPlan.id);
      
      toast.success('Test payment successful! Subscription renewed.');
      setStep('success');
      setTimeout(() => {
        onSuccess();
        onClose();
      }, 1500);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Renewal failed');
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
            {step === 'success' ? 'Success!' : 'Renew Subscription'}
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
                Select a plan to renew your subscription.
              </p>

              {plans.length === 0 ? (
                <div className="text-center py-8">
                  <div className="w-16 h-16 bg-amber-100 rounded-full flex items-center justify-center mx-auto mb-4">
                    <AlertCircle size={32} className="text-amber-500" />
                  </div>
                  <p className="text-gray-900 font-medium mb-2">No Plans Available</p>
                  <p className="text-sm text-gray-500 mb-4">
                    There are no eligible plans available for renewal. (You may have already used the Free plan, and no Paid plans exist for this API).
                  </p>
                </div>
              ) : (
                <>
                  {/* Plan Dropdown - Only Names */}
                  <div className="mb-4">
                    <label className="block text-sm font-medium text-gray-700 mb-2">Select Plan</label>
                    <select
                      value={selectedPlan?.id || ''}
                      onChange={(e) => {
                        const plan = plans.find(p => p.id === parseInt(e.target.value));
                        setSelectedPlan(plan);
                      }}
                      className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 bg-white"
                    >
                      <option value="">-- Choose a plan --</option>
                      {plans.map((plan) => (
                        <option key={plan.id} value={plan.id}>
                          {plan.name} {parseFloat(plan.price) === 0 ? '(Free)' : `(₹${plan.price})`}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Selected Plan Details */}
                  {selectedPlan && (
                    <div className="bg-indigo-50 border border-indigo-200 rounded-xl p-4 mb-4">
                      <h4 className="font-semibold text-indigo-900 mb-3">{selectedPlan.name}</h4>
                      <div className="space-y-2 text-sm">
                        <div className="flex justify-between">
                          <span className="text-gray-600">Price:</span>
                          <span className="font-bold text-indigo-600">
                            {parseFloat(selectedPlan.price) === 0 ? 'Free' : `₹${selectedPlan.price}`}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-gray-600">Requests:</span>
                          <span className="font-medium text-gray-900">
                            {selectedPlan.requestLimit === -1 ? 'Unlimited' : selectedPlan.requestLimit.toLocaleString()}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-gray-600">Duration:</span>
                          <span className="font-medium text-gray-900">{selectedPlan.durationDays || 30} days</span>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Current Plan Note */}
                  {plans.some(p => p.id === subscription.planId) && (
                    <div className="mb-4 flex items-center gap-2 text-amber-600 text-xs bg-amber-50 px-3 py-2 rounded-lg">
                      <AlertCircle size={14} />
                      <span>Renewing will reset your quota and extend the duration.</span>
                    </div>
                  )}

                  {/* Pay Button */}
                  <button
                    onClick={() => selectedPlan && handlePlanSelectAndPay(selectedPlan)}
                    disabled={!selectedPlan}
                    className="w-full py-3 bg-indigo-500 hover:bg-indigo-600 disabled:bg-gray-300 disabled:cursor-not-allowed text-white rounded-xl font-medium transition-colors"
                  >
                    {!selectedPlan ? 'Select a Plan' : parseFloat(selectedPlan.price) === 0 ? 'Renew for Free' : `Pay ₹${selectedPlan.price} with Razorpay`}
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
              
              {/* Real Razorpay Checkout */}
              <p className="text-xs text-gray-400 mb-3">
                Razorpay checkout will open in a popup
              </p>
              
              {/* Mock Payment Fallback */}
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
              <p className="text-sm text-gray-500">Please wait while we renew your subscription</p>
            </div>
          ) : step === 'success' ? (
            <div className="text-center py-8">
              <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <Check size={32} className="text-green-500" />
              </div>
              <p className="text-lg font-medium text-gray-900 mb-2">Subscription Renewed!</p>
              <p className="text-sm text-gray-500">Your quota has been refilled successfully.</p>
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
