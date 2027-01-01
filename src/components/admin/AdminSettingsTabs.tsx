import {Bell, Check, Copy, Plus, Trash2} from 'lucide-react';
import {useState} from 'react';
import {AdminOverviewData, MiningPlanConfig, UserSession, SupportTicket} from '../../types/app';
import {apiFetch} from '../../utils/apiClient';

export type SettingsSubTab = 'SUPPORT' | 'PLANS' | 'NETWORKS' | 'COINS' | 'REFS' | 'ALERTS';

interface AdminSettingsTabsProps {
  panel?: 'main' | 'egypt';
  adminToken: string;
  overview: AdminOverviewData;
  syncAll: (notice?: string) => Promise<void>;
  setActionNotice: (msg: string | null) => void;
  tgHandle: string;
  setTgHandle: (v: string) => void;
  tgUrl: string;
  setTgUrl: (v: string) => void;
  supEmail: string;
  setSupEmail: (v: string) => void;
  supNote: string;
  setSupNote: (v: string) => void;
  activeSection?: SettingsSubTab;
}

export default function AdminSettingsTabs({
  panel = 'main',
  adminToken,
  overview,
  syncAll,
  setActionNotice,
  tgHandle,
  setTgHandle,
  tgUrl,
  setTgUrl,
  supEmail,
  setSupEmail,
  supNote,
  setSupNote,
  activeSection,
}: AdminSettingsTabsProps) {
  const isEgypt = panel === 'egypt';
  const [internalSub, setInternalSub] = useState<SettingsSubTab>('SUPPORT');
  const sub = activeSection ?? internalSub;

  // Plans
  const [planTitle, setPlanTitle] = useState('');
  const [planCategory, setPlanCategory] = useState<MiningPlanConfig['category']>('contract');
  const [planDays, setPlanDays] = useState('15');
  const [planRate, setPlanRate] = useState('1.8');
  const [planMin, setPlanMin] = useState('250');
  const [planHash, setPlanHash] = useState('100 TH/s');
  const [editingPlanId, setEditingPlanId] = useState<string | null>(null);

  // Networks
  const [netId, setNetId] = useState('');
  const [netLabel, setNetLabel] = useState('');
  const [netAddr, setNetAddr] = useState('');
  const [netFee, setNetFee] = useState('1');

  // Coins
  const [coinBase, setCoinBase] = useState('');
  const [coinName, setCoinName] = useState('');
  const [coinPriceInput, setCoinPriceInput] = useState<Record<string, string>>({});

  // Referrals
  const [newCode, setNewCode] = useState('');
  const [newLabel, setNewLabel] = useState('');
  const [newMaxUses, setNewMaxUses] = useState('100');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Alerts & Tickets
  const [notifTarget, setNotifTarget] = useState('ALL');
  const [notifTitle, setNotifTitle] = useState('');
  const [notifMsg, setNotifMsg] = useState('');
  const [ticketReplies, setTicketReplies] = useState<Record<string, string>>({});

  const allTickets: Array<{user: UserSession; ticket: SupportTicket}> = overview.users.flatMap(
    (u) => u.tickets.map((t) => ({user: u, ticket: t})),
  );

  const handleSaveSupport = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/admin/support', {
        method: 'PATCH',
        token: adminToken,
        body: {telegramHandle: tgHandle, telegramUrl: tgUrl, supportEmail: supEmail, supportNote: supNote},
      });
      await syncAll('Customer Support Telegram saved.');
    } catch (err) {
      setActionNotice(err instanceof Error ? err.message : 'Support update failed.');
    }
  };

  const handleSavePlan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!planTitle.trim()) return;
    try {
      const body = {
        title: planTitle.trim(),
        category: planCategory,
        durationDays: Number(planDays),
        dailyRatePct: Number(planRate),
        minUsdt: Number(planMin),
        hashrateLabel: planHash,
      };
      if (editingPlanId) {
        await apiFetch(`/api/admin/plans/${editingPlanId}`, {method: 'PATCH', token: adminToken, body});
        setEditingPlanId(null);
      } else {
        await apiFetch('/api/admin/plans', {method: 'POST', token: adminToken, body});
      }
      setPlanTitle('');
      await syncAll('Mining plan saved.');
    } catch (err) {
      setActionNotice(err instanceof Error ? err.message : 'Plan save failed.');
    }
  };

  const handleDeletePlan = async (id: string) => {
    try {
      await apiFetch(`/api/admin/plans/${id}`, {method: 'DELETE', token: adminToken});
      await syncAll('Mining plan deleted.');
    } catch (err) {
      setActionNotice(err instanceof Error ? err.message : 'Delete failed.');
    }
  };

  const handleCreateNetwork = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!netId.trim() || !netAddr.trim()) return;
    try {
      await apiFetch('/api/admin/networks', {
        method: 'POST',
        token: adminToken,
        body: {id: netId.trim().toUpperCase(), label: netLabel.trim() || netId.trim(), address: netAddr.trim(), fee: Number(netFee) || 0},
      });
      setNetId('');
      setNetLabel('');
      setNetAddr('');
      await syncAll('Deposit network added.');
    } catch (err) {
      setActionNotice(err instanceof Error ? err.message : 'Add network failed.');
    }
  };

  const handleDeleteNetwork = async (id: string) => {
    try {
      await apiFetch(`/api/admin/networks/${id}`, {method: 'DELETE', token: adminToken});
      await syncAll('Deposit network deleted.');
    } catch (err) {
      setActionNotice(err instanceof Error ? err.message : 'Delete failed.');
    }
  };

  const handleAddCoin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!coinBase.trim()) return;
    try {
      await apiFetch('/api/admin/coins', {
        method: 'POST',
        token: adminToken,
        body: {base: coinBase.trim().toUpperCase(), name: coinName.trim() || coinBase.trim().toUpperCase()},
      });
      setCoinBase('');
      setCoinName('');
      await syncAll('Coin added.');
    } catch (err) {
      setActionNotice(err instanceof Error ? err.message : 'Add coin failed.');
    }
  };

  const handleToggleCoin = async (symbol: string, active: boolean) => {
    try {
      await apiFetch(`/api/admin/coins/${symbol}`, {method: 'PATCH', token: adminToken, body: {active}});
      await syncAll(`Coin ${active ? 'activated' : 'hidden'}.`);
    } catch (err) {
      setActionNotice(err instanceof Error ? err.message : 'Update failed.');
    }
  };

  const handleSetCoinPrice = async (symbol: string) => {
    const raw = (coinPriceInput[symbol] ?? '').trim();
    try {
      await apiFetch(`/api/admin/coins/${symbol}`, {
        method: 'PATCH',
        token: adminToken,
        body: {overridePrice: raw ? Number(raw) : null},
      });
      await syncAll(`${symbol} price rule updated.`);
    } catch (err) {
      setActionNotice(err instanceof Error ? err.message : 'Price update failed.');
    }
  };

  const handleDeleteCoin = async (symbol: string) => {
    try {
      await apiFetch(`/api/admin/coins/${symbol}`, {method: 'DELETE', token: adminToken});
      await syncAll('Coin deleted.');
    } catch (err) {
      setActionNotice(err instanceof Error ? err.message : 'Delete failed.');
    }
  };

  const handleCreateRef = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/admin/referrals', {
        method: 'POST',
        token: adminToken,
        body: {code: newCode.trim().toUpperCase(), label: newLabel.trim() || 'Partner Code', maxUses: Number(newMaxUses) || 100},
      });
      setNewCode('');
      setNewLabel('');
      await syncAll('Referral code created.');
    } catch (err) {
      setActionNotice(err instanceof Error ? err.message : 'Failed.');
    }
  };

  const handleToggleRef = async (id: string, active: boolean) => {
    try {
      await apiFetch(`/api/admin/referrals/${id}`, {method: 'PATCH', token: adminToken, body: {active}});
      await syncAll('Referral updated.');
    } catch (err) {
      setActionNotice(err instanceof Error ? err.message : 'Update failed.');
    }
  };

  const handleDeleteRef = async (id: string) => {
    try {
      await apiFetch(`/api/admin/referrals/${id}`, {method: 'DELETE', token: adminToken});
      await syncAll('Referral deleted.');
    } catch (err) {
      setActionNotice(err instanceof Error ? err.message : 'Delete failed.');
    }
  };

  const handleSendNotif = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!notifTitle.trim() || !notifMsg.trim()) return;
    try {
      await apiFetch('/api/admin/notifications', {
        method: 'POST',
        token: adminToken,
        body: {userId: notifTarget, title: notifTitle, message: notifMsg},
      });
      setNotifTitle('');
      setNotifMsg('');
      await syncAll('Notification sent.');
    } catch (err) {
      setActionNotice(err instanceof Error ? err.message : 'Send failed.');
    }
  };

  const handleReplyTicket = async (userId: string, ticketId: string) => {
    const reply = ticketReplies[ticketId]?.trim();
    if (!reply) return;
    try {
      await apiFetch(`/api/admin/tickets/${userId}/${ticketId}`, {
        method: 'PATCH',
        token: adminToken,
        body: {reply, status: 'REPLIED'},
      });
      await syncAll('Ticket reply sent.');
    } catch (err) {
      setActionNotice(err instanceof Error ? err.message : 'Reply failed.');
    }
  };

  const handleDeleteTicket = async (userId: string, ticketId: string) => {
    try {
      await apiFetch(`/api/admin/tickets/${userId}/${ticketId}`, {method: 'DELETE', token: adminToken});
      await syncAll('Ticket deleted.');
    } catch (err) {
      setActionNotice(err instanceof Error ? err.message : 'Delete failed.');
    }
  };

  const subTabs: Array<{id: SettingsSubTab; label: string}> = [
    {id: 'SUPPORT', label: 'Telegram Support'},
    {id: 'NETWORKS', label: 'Deposit Wallets'},
    {id: 'COINS', label: `Coins (${overview.coinConfigs.length})`},
    {id: 'PLANS', label: `Mining Plans (${overview.miningPlans.length})`},
    {id: 'REFS', label: `Referrals (${overview.referralCodes.length})`},
    {id: 'ALERTS', label: `Alerts & Tickets (${allTickets.length})`},
  ];

  return (
    <div className="space-y-4">
      {!activeSection && (
        <div className="flex flex-wrap gap-1.5 border-b border-[#1E2E4A] pb-3">
          {subTabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setInternalSub(t.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                sub === t.id
                  ? 'bg-[#22D3EE] text-[#04101D]'
                  : 'bg-[#0D1628] border border-[#1E2E4A] text-[#8EA4C4] hover:text-[#E6EEF8]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      )}

      {sub === 'SUPPORT' && (
        <form onSubmit={handleSaveSupport} className="ac-card rounded-2xl p-5 max-w-2xl space-y-3">
          <h3 className="text-sm font-bold text-[#22D3EE]">Customer Support Telegram &amp; Contact</h3>
          <div className="grid sm:grid-cols-2 gap-3">
            <label className="space-y-1 text-xs">
              <span className="text-[#9FB3D1]">Telegram Handle</span>
              <input
                type="text"
                value={tgHandle}
                onChange={(e) => setTgHandle(e.target.value)}
                placeholder="@YourSupportHandle"
                className="w-full px-3 py-2 rounded-xl bg-[#0D1628] border border-[#22324F] font-mono text-[#E6EEF8]"
              />
            </label>
            <label className="space-y-1 text-xs">
              <span className="text-[#9FB3D1]">Support Email</span>
              <input
                type="email"
                value={supEmail}
                onChange={(e) => setSupEmail(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-[#0D1628] border border-[#22324F] text-[#E6EEF8]"
              />
            </label>
          </div>
          <label className="block space-y-1 text-xs">
            <span className="text-[#9FB3D1]">Telegram Link URL (optional)</span>
            <input
              type="url"
              value={tgUrl}
              onChange={(e) => setTgUrl(e.target.value)}
              placeholder="https://t.me/YourSupportHandle"
              className="w-full px-3 py-2 rounded-xl bg-[#0D1628] border border-[#22324F] font-mono text-[#E6EEF8]"
            />
          </label>
          <label className="block space-y-1 text-xs">
            <span className="text-[#9FB3D1]">Support Desk Note</span>
            <input
              type="text"
              value={supNote}
              onChange={(e) => setSupNote(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-[#0D1628] border border-[#22324F] text-[#E6EEF8]"
            />
          </label>
          <button
            type="submit"
            className="px-5 py-2.5 rounded-xl bg-[#22D3EE] hover:bg-[#06B6D4] text-[#04101D] text-xs font-bold cursor-pointer"
          >
            Save Telegram Support
          </button>
        </form>
      )}

      {sub === 'NETWORKS' && (
        <div className="grid lg:grid-cols-2 gap-4 items-start">
          <form onSubmit={handleCreateNetwork} className="ac-card rounded-2xl p-4 space-y-3">
            <h3 className="text-sm font-bold text-[#E6EEF8]">Add Deposit Wallet Address</h3>
            <div className="grid grid-cols-3 gap-2">
              <input
                type="text"
                placeholder="ID (BEP20)"
                value={netId}
                onChange={(e) => setNetId(e.target.value)}
                className="px-2.5 py-2 rounded-xl bg-[#0D1628] border border-[#22324F] text-xs font-mono text-[#E6EEF8]"
              />
              <input
                type="text"
                placeholder="Label"
                value={netLabel}
                onChange={(e) => setNetLabel(e.target.value)}
                className="px-2.5 py-2 rounded-xl bg-[#0D1628] border border-[#22324F] text-xs text-[#E6EEF8]"
              />
              <input
                type="number"
                step="any"
                placeholder="Fee"
                value={netFee}
                onChange={(e) => setNetFee(e.target.value)}
                className="px-2.5 py-2 rounded-xl bg-[#0D1628] border border-[#22324F] text-xs font-mono text-[#E6EEF8]"
              />
            </div>
            <input
              type="text"
              placeholder="Deposit wallet address"
              value={netAddr}
              onChange={(e) => setNetAddr(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-[#0D1628] border border-[#22324F] text-xs font-mono text-[#E6EEF8]"
            />
            <button type="submit" className="w-full py-2 rounded-xl bg-[#22D3EE] text-[#04101D] text-xs font-bold cursor-pointer">
              Add Network Address
            </button>
          </form>

          <section className="ac-card rounded-2xl divide-y divide-[#182640]">
            {overview.depositNetworks.map((n) => (
              <div key={n.id} className="p-3.5 flex items-center justify-between gap-2 text-xs">
                <div className="min-w-0">
                  <div className="font-bold text-[#E6EEF8]">
                    {n.id} ({n.label}) · Fee {n.fee}
                  </div>
                  <div className="text-[11px] font-mono text-[#7A90B0] truncate">{n.address}</div>
                </div>
                <button
                  type="button"
                  onClick={() => handleDeleteNetwork(n.id)}
                  className="px-2.5 py-1 rounded-lg bg-[#F43F5E]/15 text-[#FB7185] text-[11px] font-bold cursor-pointer shrink-0"
                >
                  Delete
                </button>
              </div>
            ))}
          </section>
        </div>
      )}

      {sub === 'COINS' && (
        <div className="space-y-4">
          <form onSubmit={handleAddCoin} className="ac-card rounded-2xl p-4 flex flex-wrap gap-2 items-center">
            <input
              type="text"
              placeholder="Symbol (e.g. TON)"
              value={coinBase}
              onChange={(e) => setCoinBase(e.target.value.toUpperCase())}
              className="px-3 py-2 rounded-xl bg-[#0D1628] border border-[#22324F] text-xs font-mono text-[#E6EEF8]"
            />
            <input
              type="text"
              placeholder="Coin Name"
              value={coinName}
              onChange={(e) => setCoinName(e.target.value)}
              className="px-3 py-2 rounded-xl bg-[#0D1628] border border-[#22324F] text-xs text-[#E6EEF8] flex-1 min-w-[160px]"
            />
            <button type="submit" className="px-4 py-2 rounded-xl bg-[#22D3EE] text-[#04101D] text-xs font-bold cursor-pointer">
              Add Coin
            </button>
          </form>

          <div className="grid md:grid-cols-2 gap-3">
            {overview.coinConfigs.map((c) => (
              <div key={c.symbol} className="ac-card rounded-xl p-3 space-y-2 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-[#E6EEF8]">
                    {c.base}/USDT · {c.name}
                  </span>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleToggleCoin(c.symbol, !c.active)}
                      className={`px-2 py-0.5 rounded text-[10px] font-bold cursor-pointer ${
                        c.active ? 'bg-[#10B981]/15 text-[#34D399]' : 'bg-[#64748B]/20 text-[#94A3B8]'
                      }`}
                    >
                      {c.active ? 'Active' : 'Hidden'}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteCoin(c.symbol)}
                      className="px-2 py-0.5 rounded bg-[#F43F5E]/15 text-[#FB7185] text-[10px] font-bold cursor-pointer"
                    >
                      Delete
                    </button>
                  </div>
                </div>
                <div className="flex gap-2">
                  <input
                    type="number"
                    step="any"
                    placeholder={c.overridePrice ? `Override: $${c.overridePrice}` : 'Live price (override optional)'}
                    value={coinPriceInput[c.symbol] ?? ''}
                    onChange={(e) => setCoinPriceInput((prev) => ({...prev, [c.symbol]: e.target.value}))}
                    className="flex-1 px-2.5 py-1.5 rounded-lg bg-[#0D1628] border border-[#22324F] text-[11px] font-mono text-[#E6EEF8]"
                  />
                  <button
                    type="button"
                    onClick={() => handleSetCoinPrice(c.symbol)}
                    className="px-3 py-1.5 rounded-lg bg-[#162238] border border-[#22324F] text-[#22D3EE] text-[11px] font-bold cursor-pointer"
                  >
                    Set Price
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {sub === 'PLANS' && (
        <div className="grid lg:grid-cols-2 gap-4 items-start">
          <form onSubmit={handleSavePlan} className="ac-card rounded-2xl p-4 space-y-3">
            <h3 className="text-sm font-bold text-[#E6EEF8]">
              {editingPlanId ? 'Edit Mining Plan' : 'Add Mining Plan'}
            </h3>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                placeholder="Plan title"
                value={planTitle}
                onChange={(e) => setPlanTitle(e.target.value)}
                className="px-3 py-2 rounded-xl bg-[#0D1628] border border-[#22324F] text-xs text-[#E6EEF8]"
              />
              <select
                value={planCategory}
                onChange={(e) => setPlanCategory(e.target.value as MiningPlanConfig['category'])}
                className="px-3 py-2 rounded-xl bg-[#0D1628] border border-[#22324F] text-xs text-[#E6EEF8]"
              >
                <option value="contract">Contract</option>
                <option value="mine">Mine</option>
                <option value="staking">Staking</option>
              </select>
            </div>
            <div className="grid grid-cols-4 gap-2">
              <input
                type="number"
                placeholder="Days"
                value={planDays}
                onChange={(e) => setPlanDays(e.target.value)}
                className="px-2.5 py-2 rounded-xl bg-[#0D1628] border border-[#22324F] text-xs font-mono text-[#E6EEF8]"
              />
              <input
                type="number"
                step="0.1"
                placeholder="Daily %"
                value={planRate}
                onChange={(e) => setPlanRate(e.target.value)}
                className="px-2.5 py-2 rounded-xl bg-[#0D1628] border border-[#22324F] text-xs font-mono text-[#E6EEF8]"
              />
              <input
                type="number"
                placeholder="Min $"
                value={planMin}
                onChange={(e) => setPlanMin(e.target.value)}
                className="px-2.5 py-2 rounded-xl bg-[#0D1628] border border-[#22324F] text-xs font-mono text-[#E6EEF8]"
              />
              <input
                type="text"
                placeholder="Hash"
                value={planHash}
                onChange={(e) => setPlanHash(e.target.value)}
                className="px-2.5 py-2 rounded-xl bg-[#0D1628] border border-[#22324F] text-xs font-mono text-[#E6EEF8]"
              />
            </div>
            <button type="submit" className="w-full py-2 rounded-xl bg-[#22D3EE] text-[#04101D] text-xs font-bold cursor-pointer">
              {editingPlanId ? 'Update Plan' : 'Add Mining Plan'}
            </button>
          </form>

          <section className="ac-card rounded-2xl divide-y divide-[#182640]">
            {overview.miningPlans.map((p) => (
              <div key={p.id} className="p-3.5 flex items-center justify-between gap-2 text-xs">
                <div>
                  <div className="font-bold text-[#E6EEF8]">{p.title}</div>
                  <div className="text-[11px] font-mono text-[#8EA4C4]">
                    +{p.dailyRatePct}%/d · {p.durationDays}d · Min ${p.minUsdt} · {p.hashrateLabel}
                  </div>
                </div>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingPlanId(p.id);
                      setPlanTitle(p.title);
                      setPlanCategory(p.category);
                      setPlanDays(String(p.durationDays));
                      setPlanRate(String(p.dailyRatePct));
                      setPlanMin(String(p.minUsdt));
                      setPlanHash(p.hashrateLabel);
                    }}
                    className="px-2.5 py-1 rounded bg-[#22D3EE]/15 text-[#22D3EE] text-[10px] font-bold cursor-pointer"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeletePlan(p.id)}
                    className="px-2.5 py-1 rounded bg-[#F43F5E]/15 text-[#FB7185] text-[10px] font-bold cursor-pointer"
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </section>
        </div>
      )}

      {sub === 'REFS' && (
        <div className="grid lg:grid-cols-2 gap-4 items-start">
          <form onSubmit={handleCreateRef} className="ac-card rounded-2xl p-4 space-y-3">
            <h3 className="text-sm font-bold text-[#E6EEF8]">
              {isEgypt ? 'Create Egypt Referral Code' : 'Create USA Referral Code'}
            </h3>
            <p className="text-[11px] text-[#7A90B0]">
              {isEgypt
                ? 'Members who register with this code on the Egypt portal appear only in this Egypt Admin Panel.'
                : 'Members who register with this code on the USA portal appear in the Main USA Admin Panel.'}
            </p>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                value={newCode}
                onChange={(e) => setNewCode(e.target.value.toUpperCase())}
                placeholder={isEgypt ? 'e.g. EGY-VIP1 (blank=auto)' : 'e.g. USA-VIP1 (blank=auto)'}
                className="px-3 py-2 rounded-xl bg-[#0D1628] border border-[#22324F] text-xs font-mono uppercase text-[#E6EEF8]"
              />
              <input
                type="number"
                value={newMaxUses}
                onChange={(e) => setNewMaxUses(e.target.value)}
                placeholder="Max uses"
                className="px-3 py-2 rounded-xl bg-[#0D1628] border border-[#22324F] text-xs font-mono text-[#E6EEF8]"
              />
            </div>
            <input
              type="text"
              value={newLabel}
              onChange={(e) => setNewLabel(e.target.value)}
              placeholder={isEgypt ? 'Label (e.g. Egypt Team Batch)' : 'Label (e.g. USA VIP Batch)'}
              className="w-full px-3 py-2 rounded-xl bg-[#0D1628] border border-[#22324F] text-xs text-[#E6EEF8]"
            />
            <button
              type="submit"
              className={`w-full py-2 rounded-xl text-[#04101D] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                isEgypt ? 'bg-[#F59E0B] hover:bg-[#D97706]' : 'bg-[#22D3EE] hover:bg-[#06B6D4]'
              }`}
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{isEgypt ? 'Generate Egypt Code' : 'Generate USA Code'}</span>
            </button>
          </form>

          <section className="ac-card rounded-2xl divide-y divide-[#182640]">
            {overview.referralCodes.map((ref) => (
              <div key={ref.id} className="p-3.5 flex items-center justify-between gap-2 text-xs">
                <div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`font-mono font-bold ${
                        ref.region === 'Egypt' ? 'text-[#FCD34D]' : 'text-[#22D3EE]'
                      }`}
                    >
                      {ref.code}
                    </span>
                    <span
                      className={`px-1.5 py-0.5 rounded text-[9px] font-bold uppercase ${
                        ref.region === 'Egypt'
                          ? 'bg-[#F59E0B]/15 text-[#FCD34D]'
                          : 'bg-[#22D3EE]/15 text-[#22D3EE]'
                      }`}
                    >
                      {ref.region === 'Egypt' ? 'EGYPT' : 'USA'}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(ref.code).catch(() => {});
                        setCopiedId(ref.id);
                        setTimeout(() => setCopiedId(null), 1400);
                      }}
                      aria-label={`Copy ${ref.code}`}
                      className="text-[#8EA4C4] hover:text-white cursor-pointer"
                    >
                      {copiedId === ref.id ? <Check className="w-3.5 h-3.5 text-[#10B981]" /> : <Copy className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                  <div className="text-[11px] text-[#7A90B0]">
                    {ref.label} · Used {ref.usedCount}/{ref.maxUses}
                  </div>
                </div>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleToggleRef(ref.id, !ref.active)}
                    className={`px-2 py-1 rounded text-[10px] font-bold cursor-pointer ${
                      ref.active ? 'bg-[#10B981]/15 text-[#34D399]' : 'bg-[#64748B]/20 text-[#94A3B8]'
                    }`}
                  >
                    {ref.active ? 'Active' : 'Off'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteRef(ref.id)}
                    className="px-2 py-1 rounded bg-[#F43F5E]/15 text-[#FB7185] text-[10px] font-bold cursor-pointer"
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </section>
        </div>
      )}

      {sub === 'ALERTS' && (
        <div className="grid lg:grid-cols-2 gap-4 items-start">
          <form onSubmit={handleSendNotif} className="ac-card rounded-2xl p-4 space-y-3">
            <div className="text-sm font-bold text-[#E6EEF8] inline-flex items-center gap-1.5">
              <Bell className="w-4 h-4 text-[#22D3EE]" />
              <span>Send Notification</span>
            </div>
            <select
              value={notifTarget}
              onChange={(e) => setNotifTarget(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-[#0D1628] border border-[#22324F] text-xs text-[#E6EEF8]"
            >
              <option value="ALL">All Users</option>
              {overview.users.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.displayName} ({u.email})
                </option>
              ))}
            </select>
            <input
              type="text"
              placeholder="Title"
              value={notifTitle}
              onChange={(e) => setNotifTitle(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-[#0D1628] border border-[#22324F] text-xs text-[#E6EEF8]"
            />
            <input
              type="text"
              placeholder="Message"
              value={notifMsg}
              onChange={(e) => setNotifMsg(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-[#0D1628] border border-[#22324F] text-xs text-[#E6EEF8]"
            />
            <button type="submit" className="w-full py-2 rounded-xl bg-[#22D3EE] text-[#04101D] text-xs font-bold cursor-pointer">
              Send Notification
            </button>
          </form>

          <section className="ac-card rounded-2xl divide-y divide-[#182640]">
            <div className="px-4 py-3 text-sm font-bold text-[#E6EEF8]">
              Support Tickets ({allTickets.length})
            </div>
            {allTickets.length === 0 ? (
              <div className="py-8 text-center text-xs text-[#687FA0]">No support tickets.</div>
            ) : (
              allTickets.map(({user, ticket}) => (
                <div key={ticket.id} className="p-3.5 space-y-2 text-xs">
                  <div className="flex justify-between gap-2">
                    <span className="font-bold text-[#E6EEF8]">
                      {user.displayName}: {ticket.subject}
                    </span>
                    <span className="text-[10px] font-bold text-[#22D3EE]">{ticket.status}</span>
                  </div>
                  <p className="text-[11px] text-[#8EA4C4]">{ticket.message}</p>
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      placeholder="Write admin reply..."
                      value={ticketReplies[ticket.id] ?? ticket.reply ?? ''}
                      onChange={(e) => setTicketReplies((prev) => ({...prev, [ticket.id]: e.target.value}))}
                      className="flex-1 px-2.5 py-1.5 rounded-lg bg-[#0D1628] border border-[#22324F] text-[11px] text-[#E6EEF8]"
                    />
                    <button
                      type="button"
                      onClick={() => handleReplyTicket(user.id, ticket.id)}
                      className="px-3 py-1.5 rounded-lg bg-[#22D3EE] text-[#04101D] text-[11px] font-bold cursor-pointer"
                    >
                      Reply
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteTicket(user.id, ticket.id)}
                      aria-label={`Delete ticket ${ticket.subject}`}
                      className="px-2 py-1.5 rounded-lg bg-[#F43F5E]/15 text-[#FB7185] cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </section>
        </div>
      )}
    </div>
  );
}
