import { useEffect, useState } from 'react';
import {
  searchApis, getCategories, publishApi, updateApi, deleteApi,
  getPlansByApi, createPlan, updatePlan, deletePlan,
  getApiEndpoints, createEndpoint, updateEndpoint, deleteEndpoint,
  importSwaggerUrl, importSwaggerFile, getSubscribersForApi,
} from '../services/api';
import Modal from '../components/common/Modal';
import SandboxModal from '../components/common/SandboxModal';
import Badge from '../components/common/Badge';
import { Plus, Pencil, Trash2, ChevronDown, ChevronUp, Zap, Globe, FlaskConical, Link, Upload, Code2, Users } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import { useBackendErrors } from '../hooks/useBackendErrors';

const emptyApi = { name: '', description: '', baseUrl: '', categoryId: '', visibility: 'PUBLIC' };
const emptyPlan = { name: '', description: '', price: 0, requestLimit: 100, durationDays: 30, isCustomPricing: false };
const emptyEditApi = { name: '', description: '', visibility: 'PUBLIC' };
const emptyEndpoint = { endpoint: '', method: 'GET', headersJson: '', paramsJson: '', sampleRequest: '', sampleResponse: '' };
const emptyPublishPlan = { name: '', description: '', price: '', requestLimit: 100, durationDays: 30, isCustomPricing: false };
const emptyPublishEndpoint = { endpoint: '', method: 'GET', headersJson: '', paramsJson: '', sampleRequest: '', sampleResponse: '' };
const METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'];
const PLAN_NAMES = ['Free', 'Premium', 'Enterprise'];
const PLAN_PRESETS = {
  Free: { price: 0, requestLimit: 100, durationDays: 30, description: 'Basic free tier access' },
  Premium: { price: 100, requestLimit: 1000, durationDays: 30, description: 'Enhanced access with higher limits' },
  Enterprise: { price: 500, requestLimit: -1, durationDays: 365, description: 'Unlimited access for enterprise needs' },
};

export default function MyApis() {
  const { user } = useAuth();
  const { fieldErrors, handleError } = useBackendErrors();
  const [apis, setApis] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showPublish, setShowPublish] = useState(false);
  const [form, setForm] = useState(emptyApi);
  const [submitting, setSubmitting] = useState(false);
  const [expandedApi, setExpandedApi] = useState(null);
  const [activeTab, setActiveTab] = useState({});
  const [plans, setPlans] = useState({});
  const [endpoints, setEndpoints] = useState({});
  const [subscribers, setSubscribers] = useState({});
  const [subscribersLoading, setSubscribersLoading] = useState({});
  const [planModal, setPlanModal] = useState(null);
  const [planForm, setPlanForm] = useState(emptyPlan);
  const [editApiModal, setEditApiModal] = useState(null);
  const [editApiForm, setEditApiForm] = useState(emptyEditApi);
  const [sandboxApi, setSandboxApi] = useState(null);
  const [endpointModal, setEndpointModal] = useState(null);
  const [endpointForm, setEndpointForm] = useState(emptyEndpoint);
  const [swaggerModal, setSwaggerModal] = useState(null);
  const [swaggerMode, setSwaggerMode] = useState('url');
  const [swaggerUrl, setSwaggerUrl] = useState('');
  const [swaggerFile, setSwaggerFile] = useState(null);
  const [publishPlans, setPublishPlans] = useState([]);
  const [publishEndpoints, setPublishEndpoints] = useState([]);
  const [publishPlanForm, setPublishPlanForm] = useState(emptyPublishPlan);
  const [publishEndpointForm, setPublishEndpointForm] = useState(emptyPublishEndpoint);
  const [publishTab, setPublishTab] = useState('details');

  const loadApis = async () => {
    setLoading(true);
    try {
      const res = await searchApis({ size: 50 });
      const allApis = res.data?.content || [];
      setApis(allApis.filter(api => api.ownerId === user?.id && api.status !== 'DELETED'));
    } catch { toast.error('Failed to load APIs'); }
    finally { setLoading(false); }
  };

  useEffect(() => {
    loadApis();
    getCategories().then(r => setCategories(r.data || [])).catch(() => {});
  }, []);

  const handlePublish = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await publishApi({ ...form, categoryId: Number(form.categoryId) });
      const newApiId = res.data?.id;

      if (newApiId) {
        for (const plan of publishPlans) {
          try {
            await createPlan(newApiId, { ...plan, price: Number(plan.price) || 0 });
          } catch (err) {
            console.error('Failed to create plan:', err);
          }
        }
        for (const ep of publishEndpoints) {
          try {
            await createEndpoint({ ...ep, apiId: newApiId });
          } catch (err) {
            console.error('Failed to create endpoint:', err);
          }
        }
      }

      toast.success('API published!');
      setShowPublish(false);
      setForm(emptyApi);
      setPublishPlans([]);
      setPublishEndpoints([]);
      setPublishPlanForm(emptyPublishPlan);
      setPublishEndpointForm(emptyPublishEndpoint);
      setPublishTab('details');
      loadApis();
    } catch (err) {
      handleError(err);
    } finally { setSubmitting(false); }
  };

  const addPublishPlan = () => {
    if (!publishPlanForm.name.trim()) return;
    setPublishPlans(p => [...p, { ...publishPlanForm, id: Date.now() + Math.random() }]);
    setPublishPlanForm(emptyPublishPlan);
  };

  const removePublishPlan = (id) => {
    setPublishPlans(p => p.filter(plan => plan.id !== id));
  };

  const addPublishEndpoint = () => {
    if (!publishEndpointForm.endpoint.trim()) return;
    setPublishEndpoints(e => [...e, { ...publishEndpointForm, id: Date.now() + Math.random() }]);
    setPublishEndpointForm(emptyPublishEndpoint);
  };

  const removePublishEndpoint = (id) => {
    setPublishEndpoints(e => e.filter(ep => ep.id !== id));
  };

  const loadEndpoints = async (apiId) => {
    try {
      const res = await getApiEndpoints(apiId);
      setEndpoints(p => ({ ...p, [apiId]: res.data || [] }));
    } catch { setEndpoints(p => ({ ...p, [apiId]: [] })); }
  };

  const toggleExpand = async (api) => {
    if (expandedApi === api.id) { setExpandedApi(null); return; }
    setExpandedApi(api.id);
    if (!activeTab[api.id]) setActiveTab(t => ({ ...t, [api.id]: 'plans' }));
    if (!plans[api.id]) {
      try {
        const res = await getPlansByApi(api.id);
        setPlans(p => ({ ...p, [api.id]: res.data || [] }));
      } catch { setPlans(p => ({ ...p, [api.id]: [] })); }
    }
    if (!endpoints[api.id]) loadEndpoints(api.id);
  };

  const openPlanModal = (apiId, plan = null) => {
    setPlanModal({ apiId, plan });
    setPlanForm(plan ? { ...plan } : { ...emptyPlan });
  };

  const handleEditApi = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await updateApi(editApiModal.id, editApiForm);
      toast.success('API updated!');
      setEditApiModal(null);
      loadApis();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update API');
    } finally { setSubmitting(false); }
  };

  const handleDeleteApi = async (apiId) => {
    if (!confirm('Delete this API? If there are active subscribers, the API will be marked as DEPRECATED instead of being deleted permanently.')) return;
    try {
      await deleteApi(apiId);
      toast.success('API deleted');
      loadApis();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete API');
    }
  };

  const handleSavePlan = async (e) => {
    e.preventDefault();
    const { apiId, plan } = planModal;
    setSubmitting(true);
    try {
      if (plan) {
        await updatePlan(apiId, plan.id, planForm);
        toast.success('Plan updated!');
      } else {
        await createPlan(apiId, planForm);
        toast.success('Plan created!');
      }
      const res = await getPlansByApi(apiId);
      setPlans(p => ({ ...p, [apiId]: res.data || [] }));
      setPlanModal(null);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save plan');
    } finally { setSubmitting(false); }
  };

  const handleDeletePlan = async (apiId, planId) => {
    if (!confirm('Delete this plan?')) return;
    try {
      await deletePlan(apiId, planId);
      toast.success('Plan deleted');
      const res = await getPlansByApi(apiId);
      setPlans(p => ({ ...p, [apiId]: res.data || [] }));
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete plan');
    }
  };

  const openEndpointModal = (apiId, ep = null) => {
    setEndpointModal({ apiId, ep });
    setEndpointForm(ep ? { ...ep } : { ...emptyEndpoint, apiId });
  };

  const handleSaveEndpoint = async (e) => {
    e.preventDefault();
    const { apiId, ep } = endpointModal;
    setSubmitting(true);
    try {
      if (ep) {
        await updateEndpoint(ep.id, endpointForm);
        toast.success('Endpoint updated!');
      } else {
        await createEndpoint({ ...endpointForm, apiId });
        toast.success('Endpoint added!');
      }
      await loadEndpoints(apiId);
      setEndpointModal(null);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save endpoint');
    } finally { setSubmitting(false); }
  };

  const handleDeleteEndpoint = async (apiId, epId) => {
    if (!confirm('Delete this endpoint?')) return;
    try {
      await deleteEndpoint(epId);
      toast.success('Endpoint deleted');
      await loadEndpoints(apiId);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete endpoint');
    }
  };

  const handleSwaggerImport = async (e) => {
    e.preventDefault();
    const { apiId } = swaggerModal;
    setSubmitting(true);
    try {
      if (swaggerMode === 'url') {
        await importSwaggerUrl(apiId, swaggerUrl);
      } else {
        await importSwaggerFile(apiId, swaggerFile);
      }
      toast.success('Swagger imported successfully!');
      await loadEndpoints(apiId);
      setSwaggerModal(null);
      setSwaggerUrl('');
      setSwaggerFile(null);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Import failed');
    } finally { setSubmitting(false); }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <p className="text-gray-500 text-sm">{apis.length} API{apis.length !== 1 ? 's' : ''} published</p>
        <button onClick={() => setShowPublish(true)}
          className="flex items-center gap-2 px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold rounded-xl transition-all shadow-lg shadow-indigo-200">
          <Plus size={16} /> Publish New API
        </button>
      </div>

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map(i => <div key={i} className="h-20 bg-white border border-gray-200 rounded-2xl animate-pulse shadow-sm" />)}
        </div>
      ) : apis.length === 0 ? (
        <div className="text-center py-20 bg-white border border-gray-200 rounded-2xl shadow-sm">
          <Zap size={40} className="mx-auto mb-3 text-gray-300" />
          <p className="text-gray-500 font-medium mb-4">No APIs published yet</p>
          <button onClick={() => setShowPublish(true)}
            className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold rounded-xl transition-all">
            Publish your first API
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {apis.map(api => (
            <div key={api.id} className="bg-white border border-gray-200 rounded-2xl overflow-hidden shadow-sm">
              <div className="p-5 flex items-center gap-4">
                <div className="w-10 h-10 rounded-xl bg-indigo-50 flex items-center justify-center flex-shrink-0 cursor-pointer"
                  onClick={() => toggleExpand(api)}>
                  <Zap size={18} className="text-indigo-600" />
                </div>
                <div className="flex-1 min-w-0 cursor-pointer" onClick={() => toggleExpand(api)}>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-gray-900 font-semibold text-sm">{api.name}</h3>
                    <Badge label={api.visibility} color={api.visibility === 'PUBLIC' ? 'green' : 'yellow'} />
                    {api.status === 'DEPRECATED' && <Badge label="Deprecated" color="red" />}
                  </div>
                  <p className="text-gray-400 text-xs mt-0.5 flex items-center gap-1">
                    <Globe size={11} /> {api.baseUrl}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button onClick={() => setSandboxApi(api)}
                    className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-700 rounded-xl transition-all">
                    <FlaskConical size={12} /> Test
                  </button>
                  <button onClick={() => { setEditApiModal(api); setEditApiForm({ name: api.name, description: api.description, visibility: api.visibility }); }}
                    className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl transition-all">
                    <Pencil size={12} /> Edit
                  </button>
                  <button onClick={() => handleDeleteApi(api.id)}
                    className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-600 rounded-xl transition-all">
                    <Trash2 size={12} /> Delete
                  </button>
                  {api.visibility === 'PRIVATE' && (
                    <button 
                      onClick={(e) => {
                        e.stopPropagation();
                        const link = `${window.location.origin}/catalog/api/${api.id}`;
                        navigator.clipboard.writeText(link)
                          .then(() => toast.success('Hidden link copied!'))
                          .catch(() => toast.error('Failed to copy'));
                      }}
                      className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs bg-gray-100 hover:bg-gray-200 border border-gray-200 text-gray-700 rounded-xl transition-all font-medium"
                    >
                      Copy Link
                    </button>
                  )}
                  <div className="cursor-pointer" onClick={() => toggleExpand(api)}>
                    {expandedApi === api.id ? <ChevronUp size={16} className="text-gray-400" /> : <ChevronDown size={16} className="text-gray-400" />}
                  </div>
                </div>
              </div>

              {expandedApi === api.id && (
                <div className="border-t border-gray-100">
                  {/* Tabs */}
                  <div className="flex border-b border-gray-100 bg-gray-50">
                    {['plans', 'endpoints', 'subscribers'].map(tab => (
                      <button key={tab} onClick={async () => {
                        setActiveTab(t => ({ ...t, [api.id]: tab }));
                        if (tab === 'subscribers' && !subscribers[api.id]) {
                          setSubscribersLoading(l => ({ ...l, [api.id]: true }));
                          try {
                            const res = await getSubscribersForApi(api.id);
                            setSubscribers(s => ({ ...s, [api.id]: res.data || [] }));
                          } catch { setSubscribers(s => ({ ...s, [api.id]: [] })); }
                          finally { setSubscribersLoading(l => ({ ...l, [api.id]: false })); }
                        }
                      }}
                        className={`px-5 py-3 text-xs font-medium capitalize transition-colors border-b-2 flex items-center gap-1.5 ${
                          activeTab[api.id] === tab
                            ? 'border-indigo-600 text-indigo-600'
                            : 'border-transparent text-gray-500 hover:text-gray-900'
                        }`}>
                        {tab === 'subscribers' && <Users size={12} />}
                        {tab}
                      </button>
                    ))}
                  </div>

                  <div className="p-5">
                    {/* Plans Tab */}
                    {activeTab[api.id] === 'plans' && (
                      <>
                        <div className="flex items-center justify-between mb-3">
                          <h4 className="text-gray-900 text-sm font-semibold">Plans</h4>
                          <button onClick={() => openPlanModal(api.id)}
                            className="flex items-center gap-1.5 text-xs px-3 py-1.5 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-indigo-700 rounded-xl transition-all">
                            <Plus size={12} /> Add Plan
                          </button>
                        </div>
                        {!plans[api.id] ? (
                          <p className="text-gray-400 text-xs">Loading...</p>
                        ) : plans[api.id].length === 0 ? (
                          <p className="text-gray-400 text-xs">No plans yet. Add one to allow subscriptions.</p>
                        ) : (
                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                            {plans[api.id].map(plan => (
                              <div key={plan.id} className="bg-gray-50 border border-gray-200 rounded-xl p-3">
                                <div className="flex items-center justify-between mb-1">
                                  <span className="text-gray-900 text-sm font-semibold">{plan.name}</span>
                                  <span className="text-indigo-600 text-sm font-bold">{plan.price === 0 ? 'Free' : `₹${plan.price}`}</span>
                                </div>
                                <p className="text-gray-500 text-xs mb-2">{plan.description}</p>
                                <div className="text-xs text-gray-400 space-y-0.5 mb-3">
                                  <div>{plan.requestLimit === -1 ? 'Unlimited' : plan.requestLimit?.toLocaleString()} requests · {plan.durationDays} days</div>
                                </div>
                                <div className="flex gap-2">
                                  <button onClick={() => openPlanModal(api.id, plan)}
                                    className="flex-1 flex items-center justify-center gap-1 py-1.5 text-xs bg-gray-200 hover:bg-gray-300 text-gray-700 rounded-lg transition-colors">
                                    <Pencil size={11} /> Edit
                                  </button>
                                  <button onClick={() => handleDeletePlan(api.id, plan.id)}
                                    className="flex-1 flex items-center justify-center gap-1 py-1.5 text-xs bg-rose-50 hover:bg-rose-100 text-rose-600 rounded-lg transition-colors">
                                    <Trash2 size={11} /> Delete
                                  </button>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </>
                    )}

                    {/* Endpoints Tab */}
                    {activeTab[api.id] === 'endpoints' && (
                      <>
                        <div className="flex items-center justify-between mb-3">
                          <h4 className="text-gray-900 text-sm font-semibold">Endpoints</h4>
                          <div className="flex gap-2">
                            <button onClick={() => { setSwaggerModal({ apiId: api.id }); setSwaggerMode('url'); }}
                              className="flex items-center gap-1.5 text-xs px-3 py-1.5 bg-blue-50 hover:bg-blue-100 border border-blue-200 text-blue-700 rounded-xl transition-all">
                              <Upload size={12} /> Import Swagger
                            </button>
                            <button onClick={() => openEndpointModal(api.id)}
                              className="flex items-center gap-1.5 text-xs px-3 py-1.5 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-indigo-700 rounded-xl transition-all">
                              <Plus size={12} /> Add Endpoint
                            </button>
                          </div>
                        </div>
                        {!endpoints[api.id] ? (
                          <p className="text-gray-400 text-xs">Loading...</p>
                        ) : endpoints[api.id].length === 0 ? (
                          <p className="text-gray-400 text-xs">No endpoints yet. Add manually or import a Swagger spec.</p>
                        ) : (
                          <div className="space-y-2">
                            {endpoints[api.id].map(ep => (
                              <div key={ep.id} className="flex items-center gap-3 bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5">
                                <span className={`text-xs font-mono font-bold px-2 py-0.5 rounded border ${
                                  ep.method === 'GET' ? 'text-emerald-700 bg-emerald-50 border-emerald-200' :
                                  ep.method === 'POST' ? 'text-blue-700 bg-blue-50 border-blue-200' :
                                  ep.method === 'PUT' ? 'text-amber-700 bg-amber-50 border-amber-200' :
                                  ep.method === 'DELETE' ? 'text-rose-700 bg-rose-50 border-rose-200' :
                                  'text-indigo-700 bg-indigo-50 border-indigo-200'
                                }`}>{ep.method}</span>
                                <code className="text-gray-700 text-xs font-mono flex-1 truncate">{ep.endpoint}</code>
                                <div className="flex gap-1.5">
                                  <button onClick={() => openEndpointModal(api.id, ep)}
                                    className="p-1.5 text-gray-400 hover:text-gray-700 hover:bg-gray-200 rounded-lg transition-colors">
                                    <Pencil size={12} />
                                  </button>
                                  <button onClick={() => handleDeleteEndpoint(api.id, ep.id)}
                                    className="p-1.5 text-gray-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors">
                                    <Trash2 size={12} />
                                  </button>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </>
                    )}

                    {/* Subscribers Tab */}
                    {activeTab[api.id] === 'subscribers' && (
                      <>
                        <div className="flex items-center justify-between mb-3">
                          <h4 className="text-gray-900 text-sm font-semibold flex items-center gap-2">
                            <Users size={14} /> Subscribers
                            {subscribers[api.id] && (
                              <span className="bg-indigo-100 text-indigo-700 px-1.5 py-0.5 rounded-full text-[10px] font-bold">
                                {subscribers[api.id].filter(s => s.status === 'ACTIVE').length} active
                              </span>
                            )}
                          </h4>
                        </div>
                        {subscribersLoading[api.id] ? (
                          <div className="h-20 bg-gray-50 rounded-xl animate-pulse" />
                        ) : !subscribers[api.id] || subscribers[api.id].length === 0 ? (
                          <p className="text-gray-400 text-xs">No subscribers yet.</p>
                        ) : (
                          <div className="space-y-2">
                            {subscribers[api.id].map(sub => (
                              <div key={sub.subscriptionId} className={`bg-gray-50 border rounded-xl p-3 ${
                                sub.status === 'ACTIVE' ? 'border-emerald-200' : 'border-gray-200'
                              }`}>
                                <div className="flex items-center justify-between mb-2">
                                  <div>
                                    <span className="text-gray-900 text-sm font-semibold">{sub.consumerName || `User #${sub.consumerId}`}</span>
                                    {sub.consumerEmail && <span className="text-gray-400 text-xs ml-2">{sub.consumerEmail}</span>}
                                  </div>
                                  <Badge label={sub.status} color={sub.status === 'ACTIVE' ? 'green' : sub.status === 'CANCELLED' ? 'red' : 'yellow'} />
                                </div>
                                <div className="flex items-center gap-4 text-xs text-gray-500">
                                  {sub.planName && <span>Plan: <span className="font-medium text-gray-700">{sub.planName}</span></span>}
                                  {sub.startDate && <span>Started: {sub.startDate}</span>}
                                  {sub.endDate && <span>Expires: {sub.endDate}</span>}
                                  {sub.cancelAtPeriodEnd && <span className="text-amber-600 font-medium">Cancels at period end</span>}
                                </div>
                                {sub.requestLimit != null && sub.requestLimit !== -1 && (
                                  <div className="mt-2">
                                    <div className="flex justify-between text-[10px] font-medium text-gray-500 mb-1">
                                      <span>{sub.currentUsage || 0} used</span>
                                      <span>{sub.remainingQuota || 0} remaining</span>
                                    </div>
                                    <div className="h-1.5 w-full bg-gray-200 rounded-full overflow-hidden">
                                      <div
                                        className={`h-full rounded-full transition-all ${
                                          (sub.remainingQuota || 0) === 0 ? 'bg-rose-500' : 'bg-indigo-500'
                                        }`}
                                        style={{ width: `${Math.min(100, ((sub.currentUsage || 0) / sub.requestLimit) * 100)}%` }}
                                      />
                                    </div>
                                  </div>
                                )}
                                {sub.requestLimit === -1 && (
                                  <p className="text-xs text-gray-400 mt-1">Unlimited requests · {sub.currentUsage || 0} used</p>
                                )}
                              </div>
                            ))}
                          </div>
                        )}
                      </>
                    )}
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      <SandboxModal open={!!sandboxApi} onClose={() => setSandboxApi(null)} api={sandboxApi} />

      {/* Endpoint Modal */}
      <Modal open={!!endpointModal} onClose={() => setEndpointModal(null)} title={endpointModal?.ep ? 'Edit Endpoint' : 'Add Endpoint'} size="lg">
        <form onSubmit={handleSaveEndpoint} className="space-y-4">
          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-2">
              <label className="block text-sm font-medium text-gray-700 mb-1.5">Path</label>
              <input type="text" required value={endpointForm.endpoint}
                onChange={e => setEndpointForm(p => ({ ...p, endpoint: e.target.value }))}
                placeholder="/users/{id}"
                className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5 text-gray-900 placeholder-gray-400 focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 text-sm font-mono" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">Method</label>
              <select value={endpointForm.method} onChange={e => setEndpointForm(p => ({ ...p, method: e.target.value }))}
                className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5 text-gray-900 focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 text-sm">
                {METHODS.map(m => <option key={m}>{m}</option>)}
              </select>
            </div>
          </div>
          {[['headersJson', 'Headers (JSON)', '{"Authorization": "Bearer ..."}'],
            ['paramsJson', 'Query Params (JSON)', '{"page": "0", "size": "10"}'],
            ['sampleRequest', 'Sample Request Body (JSON)', '{"name": "example"}'],
            ['sampleResponse', 'Sample Response (JSON)', '{"id": 1, "name": "example"}']].map(([field, label, ph]) => (
            <div key={field}>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">{label}</label>
              <textarea rows={2} value={endpointForm[field]}
                onChange={e => setEndpointForm(p => ({ ...p, [field]: e.target.value }))}
                placeholder={ph}
                className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5 text-gray-900 placeholder-gray-400 focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 text-xs font-mono resize-none" />
            </div>
          ))}
          <div className="flex gap-3 pt-2">
            <button type="button" onClick={() => setEndpointModal(null)}
              className="flex-1 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 text-sm font-medium rounded-xl">Cancel</button>
            <button type="submit" disabled={submitting}
              className="flex-1 py-2.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-sm font-semibold rounded-xl">
              {submitting ? 'Saving...' : 'Save Endpoint'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Swagger Import Modal */}
      <Modal open={!!swaggerModal} onClose={() => setSwaggerModal(null)} title="Import from Swagger / OpenAPI">
        <div className="flex gap-2 mb-5">
          {[['url', 'From URL', Link], ['file', 'Upload File', Upload]].map(([mode, label, Icon]) => (
            <button key={mode} onClick={() => setSwaggerMode(mode)}
              className={`flex-1 flex items-center justify-center gap-2 py-2 rounded-xl text-sm font-medium border transition-all ${
                swaggerMode === mode
                  ? 'bg-indigo-50 border-indigo-300 text-indigo-700'
                  : 'bg-white border-gray-200 text-gray-500 hover:text-gray-900'
              }`}>
              <Icon size={14} />{label}
            </button>
          ))}
        </div>
        <form onSubmit={handleSwaggerImport} className="space-y-4">
          {swaggerMode === 'url' ? (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">Swagger / OpenAPI URL</label>
              <input type="url" required value={swaggerUrl}
                onChange={e => setSwaggerUrl(e.target.value)}
                placeholder="https://petstore.swagger.io/v2/swagger.json"
                className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5 text-gray-900 placeholder-gray-400 focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 text-sm" />
            </div>
          ) : (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">Upload .json / .yaml / .yml</label>
              <input type="file" accept=".json,.yaml,.yml" required
                onChange={e => setSwaggerFile(e.target.files[0])}
                className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5 text-gray-700 text-sm file:mr-3 file:py-1 file:px-3 file:rounded-lg file:border-0 file:bg-indigo-600 file:text-white file:text-xs" />
            </div>
          )}
          <p className="text-gray-400 text-xs">Endpoints will be parsed and added to this API automatically.</p>
          <div className="flex gap-3">
            <button type="button" onClick={() => setSwaggerModal(null)}
              className="flex-1 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 text-sm font-medium rounded-xl">Cancel</button>
            <button type="submit" disabled={submitting}
              className="flex-1 py-2.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-sm font-semibold rounded-xl">
              {submitting ? 'Importing...' : 'Import'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Edit API Modal */}
      <Modal open={!!editApiModal} onClose={() => setEditApiModal(null)} title="Edit API">
        <form onSubmit={handleEditApi} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">API Name</label>
            <input type="text" required value={editApiForm.name}
              onChange={e => setEditApiForm(p => ({ ...p, name: e.target.value }))}
              className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5 text-gray-900 placeholder-gray-400 focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 text-sm" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">Description</label>
            <input type="text" value={editApiForm.description}
              onChange={e => setEditApiForm(p => ({ ...p, description: e.target.value }))}
              className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5 text-gray-900 placeholder-gray-400 focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 text-sm" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">Visibility</label>
            <select value={editApiForm.visibility} onChange={e => setEditApiForm(p => ({ ...p, visibility: e.target.value }))}
              className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5 text-gray-900 focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 text-sm">
              <option value="PUBLIC">Public</option>
              <option value="PRIVATE">Private</option>
            </select>
          </div>
          <div className="flex gap-3 pt-2">
            <button type="button" onClick={() => setEditApiModal(null)}
              className="flex-1 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 text-sm font-medium rounded-xl transition-colors">Cancel</button>
            <button type="submit" disabled={submitting}
              className="flex-1 py-2.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-sm font-semibold rounded-xl transition-all">
              {submitting ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Publish Modal */}
      <Modal open={showPublish} onClose={() => {
        setShowPublish(false);
        setForm(emptyApi);
        setPublishPlans([]);
        setPublishEndpoints([]);
        setPublishPlanForm(emptyPublishPlan);
        setPublishEndpointForm(emptyPublishEndpoint);
        setPublishTab('details');
      }} title="Publish New API" size="xl">
        <form onSubmit={handlePublish} className="space-y-4">
          {/* Tabs */}
          <div className="flex border-b border-gray-100 bg-gray-50 rounded-t-xl">
            {['details', 'plans', 'endpoints'].map(tab => (
              <button key={tab} type="button" onClick={() => setPublishTab(tab)}
                className={`flex-1 px-4 py-2.5 text-xs font-medium capitalize transition-colors border-b-2 ${
                  publishTab === tab
                    ? 'border-indigo-600 text-indigo-600'
                    : 'border-transparent text-gray-500 hover:text-gray-900'
                }`}>
                {tab}
                {(tab === 'plans' && publishPlans.length > 0) && (
                  <span className="ml-1.5 bg-indigo-100 text-indigo-700 px-1.5 py-0.5 rounded-full text-[10px]">{publishPlans.length}</span>
                )}
                {(tab === 'endpoints' && publishEndpoints.length > 0) && (
                  <span className="ml-1.5 bg-indigo-100 text-indigo-700 px-1.5 py-0.5 rounded-full text-[10px]">{publishEndpoints.length}</span>
                )}
              </button>
            ))}
          </div>

          {/* Details Tab */}
          {publishTab === 'details' && (
            <div className="space-y-4">
              {[['name', 'API Name', 'text', 'My Awesome API'],
                ['description', 'Description', 'text', 'Describe what your API does...'],
                ['baseUrl', 'Base URL', 'url', 'https://api.example.com']].map(([field, label, type, ph]) => (
                <div key={field}>
                  <label className="block text-sm font-medium text-gray-700 mb-1.5">{label}</label>
                  <input type={type} required={field !== 'description'} value={form[field]}
                    onChange={e => setForm(p => ({ ...p, [field]: e.target.value }))}
                    placeholder={ph}
                    className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5 text-gray-900 placeholder-gray-400 focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 text-sm" />
                  {fieldErrors[field] && <p className="text-sm text-red-600 mt-1">{fieldErrors[field]}</p>}
                </div>
              ))}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1.5">Category</label>
                  <select required value={form.categoryId} onChange={e => setForm(p => ({ ...p, categoryId: e.target.value }))}
                    className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5 text-gray-900 focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 text-sm">
                    <option value="">Select...</option>
                    {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1.5">Visibility</label>
                  <select value={form.visibility} onChange={e => setForm(p => ({ ...p, visibility: e.target.value }))}
                    className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5 text-gray-900 focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 text-sm">
                    <option value="PUBLIC">Public</option>
                    <option value="PRIVATE">Private</option>
                  </select>
                </div>
              </div>
            </div>
          )}

          {/* Plans Tab */}
          {publishTab === 'plans' && (
            <div className="space-y-4 max-h-[400px] overflow-y-auto">
              <div className="bg-gray-50 border border-gray-200 rounded-xl p-3 space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1">Plan Name *</label>
                    <select value={publishPlanForm.name}
                      onChange={e => {
                        const name = e.target.value;
                        const preset = PLAN_PRESETS[name] || {};
                        setPublishPlanForm(p => ({ ...p, name, ...preset }));
                      }}
                      className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-indigo-500">
                      <option value="">Select plan...</option>
                      {PLAN_NAMES.map(n => <option key={n} value={n}>{n}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1">Price (₹)</label>
                    <input type="number" min="0" step="0.01" value={publishPlanForm.price}
                      onChange={e => setPublishPlanForm(p => ({ ...p, price: e.target.value }))}
                      placeholder="0 = Free"
                      className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-indigo-500" />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">Description</label>
                  <input type="text" value={publishPlanForm.description}
                    onChange={e => setPublishPlanForm(p => ({ ...p, description: e.target.value }))}
                    placeholder="Describe this plan"
                    className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-indigo-500" />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1">Request Limit</label>
                    <input type="number" value={publishPlanForm.requestLimit}
                      onChange={e => setPublishPlanForm(p => ({ ...p, requestLimit: parseInt(e.target.value) || 0 }))}
                      placeholder="-1 = unlimited"
                      className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-indigo-500" />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1">Duration (days)</label>
                    <input type="number" min="1" value={publishPlanForm.durationDays}
                      onChange={e => setPublishPlanForm(p => ({ ...p, durationDays: parseInt(e.target.value) || 30 }))}
                      className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-indigo-500" />
                  </div>
                </div>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={publishPlanForm.isCustomPricing}
                    onChange={e => setPublishPlanForm(p => ({ ...p, isCustomPricing: e.target.checked }))}
                    className="w-4 h-4 rounded accent-violet-500" />
                  <span className="text-sm text-gray-700">Custom pricing (contact-based)</span>
                </label>
                <button type="button" onClick={addPublishPlan}
                  className="w-full flex items-center justify-center gap-1.5 py-2 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-indigo-700 text-sm font-medium rounded-lg transition-all">
                  <Plus size={14} /> Add Plan
                </button>
              </div>

              {publishPlans.length > 0 && (
                <div className="space-y-2">
                  <h4 className="text-xs font-semibold text-gray-700 uppercase tracking-wide">Added Plans ({publishPlans.length})</h4>
                  <div className="space-y-2">
                    {publishPlans.map(plan => (
                      <div key={plan.id} className="flex items-center justify-between bg-white border border-gray-200 rounded-xl px-3 py-2">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-medium text-gray-900 truncate">{plan.name}</span>
                            <span className="text-xs text-indigo-600 font-semibold">{plan.price === 0 || plan.price === '' ? 'Free' : `₹${plan.price}`}</span>
                          </div>
                          <p className="text-xs text-gray-500 truncate">{plan.requestLimit === -1 ? 'Unlimited' : plan.requestLimit} requests · {plan.durationDays} days</p>
                        </div>
                        <button type="button" onClick={() => removePublishPlan(plan.id)}
                          className="p-1.5 text-gray-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors ml-2">
                          <Trash2 size={14} />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Endpoints Tab */}
          {publishTab === 'endpoints' && (
            <div className="space-y-4 max-h-[400px] overflow-y-auto">
              <div className="bg-gray-50 border border-gray-200 rounded-xl p-3 space-y-3">
                <div className="grid grid-cols-3 gap-3">
                  <div className="col-span-2">
                    <label className="block text-xs font-medium text-gray-700 mb-1">Path *</label>
                    <input type="text" value={publishEndpointForm.endpoint}
                      onChange={e => setPublishEndpointForm(p => ({ ...p, endpoint: e.target.value }))}
                      placeholder="/users/{id}"
                      className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-sm font-mono focus:outline-none focus:border-indigo-500" />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1">Method</label>
                    <select value={publishEndpointForm.method} onChange={e => setPublishEndpointForm(p => ({ ...p, method: e.target.value }))}
                      className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-indigo-500">
                      {METHODS.map(m => <option key={m}>{m}</option>)}
                    </select>
                  </div>
                </div>
                {[['headersJson', 'Headers (JSON)'], ['paramsJson', 'Query Params (JSON)'], ['sampleRequest', 'Sample Request Body'], ['sampleResponse', 'Sample Response']].map(([field, label]) => (
                  <div key={field}>
                    <label className="block text-xs font-medium text-gray-700 mb-1">{label}</label>
                    <textarea rows={2} value={publishEndpointForm[field]}
                      onChange={e => setPublishEndpointForm(p => ({ ...p, [field]: e.target.value }))}
                      className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-xs font-mono resize-none focus:outline-none focus:border-indigo-500" />
                  </div>
                ))}
                <button type="button" onClick={addPublishEndpoint}
                  className="w-full flex items-center justify-center gap-1.5 py-2 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-indigo-700 text-sm font-medium rounded-lg transition-all">
                  <Plus size={14} /> Add Endpoint
                </button>
              </div>

              {publishEndpoints.length > 0 && (
                <div className="space-y-2">
                  <h4 className="text-xs font-semibold text-gray-700 uppercase tracking-wide">Added Endpoints ({publishEndpoints.length})</h4>
                  <div className="space-y-2">
                    {publishEndpoints.map(ep => (
                      <div key={ep.id} className="flex items-center gap-3 bg-white border border-gray-200 rounded-xl px-3 py-2">
                        <span className={`text-xs font-mono font-bold px-2 py-0.5 rounded border ${
                          ep.method === 'GET' ? 'text-emerald-700 bg-emerald-50 border-emerald-200' :
                          ep.method === 'POST' ? 'text-blue-700 bg-blue-50 border-blue-200' :
                          ep.method === 'PUT' ? 'text-amber-700 bg-amber-50 border-amber-200' :
                          ep.method === 'DELETE' ? 'text-rose-700 bg-rose-50 border-rose-200' :
                          'text-indigo-700 bg-indigo-50 border-indigo-200'
                        }`}>{ep.method}</span>
                        <code className="text-gray-700 text-xs font-mono flex-1 truncate">{ep.endpoint}</code>
                        <button type="button" onClick={() => removePublishEndpoint(ep.id)}
                          className="p-1.5 text-gray-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors">
                          <Trash2 size={14} />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="flex gap-3 pt-2 border-t border-gray-100">
            <button type="button" onClick={() => {
              setShowPublish(false);
              setForm(emptyApi);
              setPublishPlans([]);
              setPublishEndpoints([]);
              setPublishPlanForm(emptyPublishPlan);
              setPublishEndpointForm(emptyPublishEndpoint);
              setPublishTab('details');
            }}
              className="flex-1 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 text-sm font-medium rounded-xl transition-colors">
              Cancel
            </button>
            <button type="submit" disabled={submitting || !form.name.trim() || !form.baseUrl.trim() || !form.categoryId}
              className="flex-1 py-2.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-sm font-semibold rounded-xl transition-all">
              {submitting ? 'Publishing...' : `Publish API ${publishPlans.length > 0 || publishEndpoints.length > 0 ? `(${publishPlans.length} plans, ${publishEndpoints.length} endpoints)` : ''}`}
            </button>
          </div>
        </form>
      </Modal>

      {/* Plan Modal */}
      <Modal open={!!planModal} onClose={() => setPlanModal(null)} title={planModal?.plan ? 'Edit Plan' : 'Add Plan'}>
        <form onSubmit={handleSavePlan} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">Plan Name</label>
            <select required value={planForm.name}
              onChange={e => {
                const name = e.target.value;
                const preset = PLAN_PRESETS[name] || {};
                if (!planModal?.plan) {
                  setPlanForm(p => ({ ...p, name, ...preset }));
                } else {
                  setPlanForm(p => ({ ...p, name }));
                }
              }}
              className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5 text-gray-900 focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 text-sm">
              <option value="">Select plan...</option>
              {PLAN_NAMES.map(n => <option key={n} value={n}>{n}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">Description</label>
            <input type="text" value={planForm.description}
              onChange={e => setPlanForm(p => ({ ...p, description: e.target.value }))}
              placeholder="Describe this plan"
              className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5 text-gray-900 placeholder-gray-400 focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 text-sm" />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">Price (₹)</label>
              <input type="number" min="0" step="0.01" value={planForm.price}
                onChange={e => setPlanForm(p => ({ ...p, price: parseFloat(e.target.value) }))}
                className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5 text-gray-900 focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 text-sm" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">Req Limit</label>
              <input type="number" value={planForm.requestLimit}
                onChange={e => setPlanForm(p => ({ ...p, requestLimit: parseInt(e.target.value) }))}
                placeholder="-1 = unlimited"
                className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5 text-gray-900 focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 text-sm" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">Duration (days)</label>
              <input type="number" min="1" value={planForm.durationDays}
                onChange={e => setPlanForm(p => ({ ...p, durationDays: parseInt(e.target.value) }))}
                className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5 text-gray-900 focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 text-sm" />
            </div>
          </div>
          <label className="flex items-center gap-2 cursor-pointer">
            <input type="checkbox" checked={planForm.isCustomPricing}
              onChange={e => setPlanForm(p => ({ ...p, isCustomPricing: e.target.checked }))}
              className="w-4 h-4 rounded accent-violet-500" />
            <span className="text-sm text-gray-700">Custom pricing (contact-based)</span>
          </label>
          <div className="flex gap-3 pt-2">
            <button type="button" onClick={() => setPlanModal(null)}
              className="flex-1 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 text-sm font-medium rounded-xl transition-colors">
              Cancel
            </button>
            <button type="submit" disabled={submitting}
              className="flex-1 py-2.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-sm font-semibold rounded-xl transition-all">
              {submitting ? 'Saving...' : 'Save Plan'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
