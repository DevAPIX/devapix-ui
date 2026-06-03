import { useEffect, useState } from 'react';
import axiosApi, { getApiEndpoints, getMySubscriptions } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import Modal from './Modal';
import { Play, Loader2, CheckCircle, XCircle, Clock, Code2, Key, ChevronDown, ChevronUp, AlertTriangle } from 'lucide-react';
import toast from 'react-hot-toast';

const METHOD_COLORS = {
  GET: 'text-emerald-700 bg-emerald-50 border-emerald-200',
  POST: 'text-blue-700 bg-blue-50 border-blue-200',
  PUT: 'text-amber-700 bg-amber-50 border-amber-200',
  PATCH: 'text-indigo-700 bg-indigo-50 border-indigo-200',
  DELETE: 'text-rose-700 bg-rose-50 border-rose-200',
};

function tryPrettyJson(str) {
  if (!str) return '';
  if (typeof str === 'object') return JSON.stringify(str, null, 2);
  try { return JSON.stringify(JSON.parse(str), null, 2); }
  catch { return String(str); }
}

function statusColor(code) {
  if (!code) return 'text-gray-400';
  if (code >= 200 && code < 300) return 'text-emerald-600';
  if (code >= 300 && code < 400) return 'text-amber-500';
  if (code >= 400 && code < 500) return 'text-rose-500';
  return 'text-rose-700';
}

function statusBg(code) {
  if (!code) return 'bg-gray-50 border-gray-200';
  if (code >= 200 && code < 300) return 'bg-emerald-50 border-emerald-200';
  if (code >= 300 && code < 400) return 'bg-amber-50 border-amber-200';
  return 'bg-rose-50 border-rose-200';
}

export default function SandboxModal({ open, onClose, api }) {
  const { user } = useAuth();
  const [endpoints, setEndpoints] = useState([]);
  const [selectedEndpoint, setSelectedEndpoint] = useState('');
  const [apiKey, setApiKey] = useState('');
  const [mySubs, setMySubs] = useState([]);
  const [loading, setLoading] = useState(false);
  const [executing, setExecuting] = useState(false);
  const [result, setResult] = useState(null);
  const [reqBody, setReqBody] = useState('');
  const [reqHeaders, setReqHeaders] = useState('');
  const [showReqPanel, setShowReqPanel] = useState(false);
  const [rawResult, setRawResult] = useState(null);

  const isOwner = api && user && api.ownerId === user.id;

  useEffect(() => {
    if (!open || !api) return;
    setResult(null);
    setRawResult(null);
    setSelectedEndpoint('');
    setApiKey('');
    setReqBody('');
    setReqHeaders('');
    setShowReqPanel(false);
    setLoading(true);

    const tasks = [
      getApiEndpoints(api.id).then(r => setEndpoints(r.data || [])).catch(() => setEndpoints([])),
    ];
    if (!isOwner) {
      tasks.push(
        getMySubscriptions()
          .then(r => {
            const active = (r.data || []).filter(s => s.status === 'ACTIVE' && s.apiId === api.id);
            setMySubs(active);
            if (active.length > 0) setApiKey(active[0].apiKey || '');
          })
          .catch(() => {})
      );
    }
    Promise.allSettled(tasks).finally(() => setLoading(false));
  }, [open, api]);

  const selectedEp = endpoints.find(e => String(e.id) === String(selectedEndpoint));

  useEffect(() => {
    if (selectedEp?.sampleRequest) {
      setReqBody(tryPrettyJson(selectedEp.sampleRequest));
    } else {
      setReqBody('');
    }
    if (selectedEp?.headersJson) {
      setReqHeaders(tryPrettyJson(selectedEp.headersJson));
    } else {
      setReqHeaders('');
    }
    setResult(null);
    setRawResult(null);
  }, [selectedEndpoint]);

  const handleExecute = async () => {
    if (!selectedEndpoint) { toast.error('Select an endpoint first'); return; }
    if (!isOwner && !apiKey.trim()) { toast.error('API key is required to test this API'); return; }
    setExecuting(true);
    setResult(null);
    setRawResult(null);

    try {
      let parsedBody = undefined;
      if (reqBody.trim()) {
        try { parsedBody = JSON.parse(reqBody); }
        catch { toast.error('Request body is not valid JSON'); setExecuting(false); return; }
      }

      let extraHeaders = {};
      if (reqHeaders.trim()) {
        try { extraHeaders = JSON.parse(reqHeaders); }
        catch { toast.error('Headers are not valid JSON'); setExecuting(false); return; }
      }

      const key = isOwner ? null : apiKey.trim();
      const headers = {
        ...(key ? { 'X-Api-Key': key } : {}),
        ...extraHeaders,
      };

      const res = await axiosApi.post(
        `/sandbox/execute`,
        parsedBody || null,
        {
          params: { apiId: api.id, endpointId: parseInt(selectedEndpoint) },
          headers,
          validateStatus: () => true,
        }
      );

      const data = res.data;
      setRawResult(data);

      if (data && (data.statusCode || data.responseBody !== undefined || data.errorMessage)) {
        setResult(data);
      } else {
        setResult({
          statusCode: res.status,
          responseBody: typeof data === 'string' ? data : JSON.stringify(data, null, 2),
          latencyMs: null,
          errorMessage: null,
        });
      }
    } catch (err) {
      const d = err.response?.data;
      const status = err.response?.status || 0;
      setResult({
        statusCode: status,
        responseBody: d ? (typeof d === 'string' ? d : JSON.stringify(d, null, 2)) : null,
        errorMessage: err.message || 'Request failed',
        latencyMs: null,
      });
    } finally {
      setExecuting(false);
    }
  };

  const needsBody = selectedEp && ['POST', 'PUT', 'PATCH'].includes(selectedEp.method);

  return (
    <Modal open={open} onClose={onClose} title={`Sandbox — ${api?.name}`} size="xl">
      <div className="space-y-4">

        {/* Owner badge */}
        {isOwner && (
          <div className="flex items-center gap-2 px-3 py-2 bg-indigo-50 border border-indigo-200 rounded-xl text-indigo-700 text-xs font-medium">
            <CheckCircle size={13} />
            You are the API owner — testing without an API key
          </div>
        )}

        {/* API Key selector */}
        {!isOwner && (
          <div>
            <label className="flex items-center gap-1.5 text-sm font-medium text-gray-700 mb-1.5">
              <Key size={13} /> API Key <span className="text-rose-500">*</span>
            </label>
            {mySubs.length > 0 ? (
              <select value={apiKey} onChange={e => setApiKey(e.target.value)}
                className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5 text-gray-900 text-sm focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20">
                {mySubs.map(s => (
                  <option key={s.apiKey} value={s.apiKey}>
                    {s.apiKey?.slice(0, 38)}… ({s.planName || 'Plan'})
                  </option>
                ))}
              </select>
            ) : (
              <div>
                <input value={apiKey} onChange={e => setApiKey(e.target.value)}
                  placeholder="Paste your API key"
                  className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5 text-gray-900 placeholder-gray-400 text-sm focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20" />
                <p className="text-amber-600 text-xs mt-1 flex items-center gap-1">
                  <AlertTriangle size={11} /> No active subscription found. Subscribe first or paste a key.
                </p>
              </div>
            )}
          </div>
        )}

        {/* Endpoint selector */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1.5">Endpoint</label>
          {loading ? (
            <div className="h-10 bg-gray-100 rounded-xl animate-pulse" />
          ) : endpoints.length === 0 ? (
            <div className="flex items-center gap-2 px-3 py-3 bg-amber-50 border border-amber-200 rounded-xl text-amber-700 text-xs">
              <AlertTriangle size={13} /> No endpoints defined for this API. Add endpoints via My APIs → Endpoints.
            </div>
          ) : (
            <select value={selectedEndpoint}
              onChange={e => setSelectedEndpoint(e.target.value)}
              className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5 text-gray-900 text-sm focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20">
              <option value="">Select an endpoint…</option>
              {endpoints.map(ep => (
                <option key={ep.id} value={ep.id}>[{ep.method}] {ep.endpoint}</option>
              ))}
            </select>
          )}
        </div>

        {/* Selected endpoint summary */}
        {selectedEp && (
          <div className="bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 flex items-center gap-3">
            <span className={`px-2 py-0.5 rounded border font-mono font-bold text-xs flex-shrink-0 ${METHOD_COLORS[selectedEp.method] || METHOD_COLORS.GET}`}>
              {selectedEp.method}
            </span>
            <code className="text-gray-700 font-mono text-xs flex-1 truncate">{api?.baseUrl}{selectedEp.endpoint}</code>
          </div>
        )}

        {/* Request panel (collapsible) */}
        {selectedEp && (
          <div className="border border-gray-200 rounded-xl overflow-hidden">
            <button
              type="button"
              onClick={() => setShowReqPanel(v => !v)}
              className="w-full flex items-center justify-between px-4 py-2.5 bg-gray-50 text-sm font-medium text-gray-700 hover:bg-gray-100 transition-colors"
            >
              <span>Request Details {needsBody ? '(Body / Headers)' : '(Headers)'}</span>
              {showReqPanel ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
            </button>
            {showReqPanel && (
              <div className="p-4 space-y-3 bg-white">
                {needsBody && (
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">Request Body (JSON)</label>
                    <textarea rows={4} value={reqBody} onChange={e => setReqBody(e.target.value)}
                      placeholder='{"key": "value"}'
                      className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-gray-900 placeholder-gray-400 text-xs font-mono focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 resize-none" />
                  </div>
                )}
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">Extra Headers (JSON)</label>
                  <textarea rows={2} value={reqHeaders} onChange={e => setReqHeaders(e.target.value)}
                    placeholder='{"Content-Type": "application/json"}'
                    className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-gray-900 placeholder-gray-400 text-xs font-mono focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 resize-none" />
                </div>
                {selectedEp.sampleResponse && (
                  <div>
                    <p className="text-xs font-medium text-gray-500 mb-1">Expected Response Sample:</p>
                    <pre className="text-xs font-mono text-gray-600 bg-gray-50 border border-gray-100 rounded-lg p-2 overflow-x-auto max-h-28">
                      {tryPrettyJson(selectedEp.sampleResponse)}
                    </pre>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Execute button */}
        <button onClick={handleExecute}
          disabled={executing || !selectedEndpoint || loading}
          className="w-full flex items-center justify-center gap-2 py-3 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white font-semibold rounded-xl transition-all shadow-lg shadow-indigo-200">
          {executing ? <Loader2 size={16} className="animate-spin" /> : <Play size={16} />}
          {executing ? 'Executing…' : 'Execute Request'}
        </button>

        {/* Result panel */}
        {result && (
          <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden shadow-sm">
            {/* Status bar */}
            <div className={`flex items-center justify-between px-4 py-3 border-b ${statusBg(result.statusCode)}`}>
              <div className="flex items-center gap-2">
                {result.statusCode >= 200 && result.statusCode < 300
                  ? <CheckCircle size={15} className="text-emerald-600" />
                  : <XCircle size={15} className="text-rose-500" />
                }
                <span className={`font-bold text-sm font-mono ${statusColor(result.statusCode)}`}>
                  {result.statusCode || '—'}
                </span>
                <span className="text-gray-500 text-xs">
                  {result.statusCode >= 200 && result.statusCode < 300 ? 'Success' :
                   result.statusCode >= 400 && result.statusCode < 500 ? 'Client Error' :
                   result.statusCode >= 500 ? 'Server Error' : 'HTTP Status'}
                </span>
              </div>
              <div className="flex items-center gap-3 text-xs text-gray-400">
                {result.latencyMs != null && (
                  <span className="flex items-center gap-1"><Clock size={11} /> {result.latencyMs}ms</span>
                )}
                {result.responseSize > 0 && (
                  <span className="flex items-center gap-1"><Code2 size={11} /> {result.responseSize}B</span>
                )}
              </div>
            </div>

            {/* Error message */}
            {result.errorMessage && (
              <div className="px-4 py-3 bg-rose-50 border-b border-rose-100 flex items-start gap-2">
                <AlertTriangle size={13} className="text-rose-500 mt-0.5 flex-shrink-0" />
                <p className="text-rose-700 text-xs font-medium">{result.errorMessage}</p>
              </div>
            )}

            {/* Response body */}
            {result.responseBody ? (
              <div className="p-4">
                <p className="text-gray-400 text-xs font-medium mb-2 uppercase tracking-wide">Response Body</p>
                <pre className="text-gray-800 font-mono text-xs overflow-auto max-h-72 whitespace-pre-wrap bg-gray-50 rounded-xl p-3 border border-gray-100 leading-relaxed">
                  {tryPrettyJson(result.responseBody)}
                </pre>
              </div>
            ) : !result.errorMessage && (
              <div className="px-4 py-4 text-center text-gray-400 text-xs">No response body returned.</div>
            )}
          </div>
        )}

      </div>
    </Modal>
  );
}
