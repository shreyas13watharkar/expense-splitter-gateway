import { useEffect, useState } from 'react';
import { ArrowRight, FolderPlus, Plus, Users, Wallet, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { apiClient } from '../api/apiClient';
import { useAuth } from '../context/AuthContext';

function DashboardPage() {
  const { user } = useAuth();
  const [groups, setGroups] = useState([]);
  const [activeRules, setActiveRules] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [groupName, setGroupName] = useState('');
  const [description, setDescription] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [saving, setSaving] = useState(false);

  async function loadGroups() {
    try {
      const response = await apiClient.get('/api/groups');
      setGroups(response.data.groups || []);
    } catch (error) {
      setErrorMessage(error.response?.data?.message || 'Unable to load your groups.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadGroups();

    apiClient.get('/gateway/rules')
      .then((response) => {
        const rules = response.data.rules || [];
        setActiveRules(rules.filter((rule) => rule.is_active).length);
      })
      .catch(() => setActiveRules(null));
  }, []);

  async function handleCreateGroup(event) {
    event.preventDefault();
    setErrorMessage('');
    setSaving(true);

    try {
      await apiClient.post('/api/groups', {
        name: groupName,
        description: description || null
      });
      setGroupName('');
      setDescription('');
      setShowModal(false);
      await loadGroups();
    } catch (error) {
      setErrorMessage(error.response?.data?.message || 'Unable to create the group.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-medium text-indigo-600">Your workspace</p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-slate-900">Welcome back, {user?.name}</h1>
          <p className="mt-2 text-sm text-slate-500">Keep shared expenses organized and settle up with ease.</p>
        </div>
        <button onClick={() => { setErrorMessage(''); setShowModal(true); }} className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 focus:outline-none focus:ring-4 focus:ring-indigo-500/20">
          <Plus size={18} /> New Group
        </button>
      </div>

      {errorMessage && !showModal && (
        <div role="alert" className="mt-6 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{errorMessage}</div>
      )}

      <section aria-label="Overview" className="mt-8 grid gap-4 sm:grid-cols-3">
        <StatCard label="Total groups" value={groups.length} icon={Users} iconClass="bg-indigo-50 text-indigo-600" />
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-sm font-medium text-slate-500">Gateway status</p>
              <p className="mt-2 text-xl font-semibold text-slate-900">{activeRules === null ? 'Checking…' : 'Online'}</p>
            </div>
            <span className={`mt-1 h-10 w-10 rounded-xl ${activeRules === null ? 'bg-slate-100' : 'bg-emerald-50'}`} />
          </div>
          <p className="mt-2 text-xs text-slate-500">{activeRules === null ? 'Connection status unavailable' : `${activeRules} active rate limit rules`}</p>
        </div>
        <StatCard label="Your UPI ID" value={user?.upi_id || 'Not added'} icon={Wallet} iconClass="bg-emerald-50 text-emerald-600" compact />
      </section>

      <section className="mt-10">
        <div className="mb-5 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-slate-900">Your groups</h2>
            <p className="mt-1 text-sm text-slate-500">Shared spaces for the people you split with.</p>
          </div>
          {groups.length > 0 && <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">{groups.length} {groups.length === 1 ? 'group' : 'groups'}</span>}
        </div>

        {loading ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((item) => <div key={item} className="h-52 animate-pulse rounded-2xl border border-slate-200 bg-white" />)}
          </div>
        ) : groups.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center shadow-sm">
            <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600"><FolderPlus size={26} /></span>
            <h3 className="mt-4 text-base font-semibold text-slate-900">Your first group starts here</h3>
            <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-slate-500">Create a group for a trip, home, or any shared plan. Everyone’s expenses stay together.</p>
            <button onClick={() => setShowModal(true)} className="mt-5 inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700">
              <Plus size={17} /> Create your first group
            </button>
          </div>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {groups.map((group) => <GroupCard key={group.id} group={group} />)}
          </div>
        )}
      </section>

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 px-4 py-8 backdrop-blur-sm" onMouseDown={(event) => { if (event.target === event.currentTarget) setShowModal(false); }}>
          <div role="dialog" aria-modal="true" aria-labelledby="new-group-title" className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl sm:p-7">
            <div className="mb-6 flex items-start justify-between">
              <div>
                <h2 id="new-group-title" className="text-xl font-bold text-slate-900">Create a group</h2>
                <p className="mt-1 text-sm text-slate-500">Start a shared space for your expenses.</p>
              </div>
              <button aria-label="Close dialog" onClick={() => setShowModal(false)} className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"><X size={18} /></button>
            </div>

            {errorMessage && <div role="alert" className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-sm text-rose-700">{errorMessage}</div>}

            <form onSubmit={handleCreateGroup} className="space-y-4">
              <div>
                <label htmlFor="groupName" className="mb-1.5 block text-sm font-medium text-slate-700">Group name</label>
                <input id="groupName" autoFocus required maxLength="120" value={groupName} onChange={(event) => setGroupName(event.target.value)} placeholder="Weekend in Goa" className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none transition placeholder:text-slate-400 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10" />
              </div>
              <div>
                <label htmlFor="description" className="mb-1.5 block text-sm font-medium text-slate-700">Description <span className="font-normal text-slate-400">(optional)</span></label>
                <textarea id="description" rows="3" maxLength="255" value={description} onChange={(event) => setDescription(event.target.value)} placeholder="Add a little context for your group" className="w-full resize-none rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none transition placeholder:text-slate-400 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10" />
              </div>
              <div className="flex justify-end gap-3 pt-2">
                <button type="button" onClick={() => setShowModal(false)} className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-50">Cancel</button>
                <button type="submit" disabled={saving} className="rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60">{saving ? 'Creating…' : 'Create group'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </main>
  );
}

function StatCard({ label, value, icon: Icon, iconClass, compact = false }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-medium text-slate-500">{label}</p>
          <p className={`mt-2 truncate font-semibold text-slate-900 ${compact ? 'text-base' : 'text-2xl'}`}>{value}</p>
        </div>
        <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${iconClass}`}><Icon size={19} /></span>
      </div>
    </div>
  );
}

function GroupCard({ group }) {
  return (
    <article className="group rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition duration-200 hover:border-indigo-200 hover:shadow-md">
      <div className="flex items-start justify-between gap-3">
        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600"><Users size={20} /></div>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-600"><Users size={13} />{group.member_count || 0}</span>
      </div>
      <h3 className="mt-5 truncate text-lg font-bold text-slate-900">{group.name}</h3>
      <p className="mt-1 min-h-10 text-sm leading-5 text-slate-500">{group.description || 'A shared space for your group expenses.'}</p>
      <div className="mt-5 border-t border-slate-100 pt-4">
        <Link to={`/groups/${group.id}`} className="inline-flex items-center gap-1.5 text-sm font-semibold text-indigo-600 transition group-hover:text-indigo-700">
          View group <ArrowRight size={15} className="transition group-hover:translate-x-0.5" />
        </Link>
      </div>
    </article>
  );
}

export default DashboardPage;
