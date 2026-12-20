import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BedDouble,
  Camera,
  Check,
  CheckCircle2,
  CloudOff,
  Fuel,
  MessageCircle,
  Milestone,
  Pencil,
  Plus,
  Receipt,
  Trash2,
  Utensils,
  Wallet,
  X,
} from 'lucide-react';
import { useTrip } from '../store/TripContext';
import type { Expense, ExpenseCategory, SplitType } from '../types';
import { computeBalances, getUserShareInExpense, simplifyDebts, splitEqually } from '../utils/expenses';
import { formatCurrency, formatTimeShort } from '../utils/geo';
import { MemberAvatar, resizeImageToAvatar } from './AvatarPickerModal';
import { VEHICLE_META, VehicleIcon } from './VehicleBadge';

const CATEGORY_META: Record<
  ExpenseCategory,
  { label: string; icon: React.FC<{ className?: string }>; bg: string; fg: string }
> = {
  fuel: {
    label: 'Fuel',
    icon: Fuel,
    bg: 'bg-orange-500/14',
    fg: 'text-orange-600 dark:text-orange-400',
  },
  food: {
    label: 'Food',
    icon: Utensils,
    bg: 'bg-emerald-500/14',
    fg: 'text-emerald-600 dark:text-emerald-400',
  },
  hotel: {
    label: 'Hotel',
    icon: BedDouble,
    bg: 'bg-indigo-500/14',
    fg: 'text-indigo-600 dark:text-indigo-400',
  },
  toll: {
    label: 'Toll',
    icon: Milestone,
    bg: 'bg-blue-500/14',
    fg: 'text-blue-600 dark:text-blue-400',
  },
  other: {
    label: 'Other',
    icon: Receipt,
    bg: 'bg-slate-500/14',
    fg: 'text-slate-600 dark:text-slate-300',
  },
};

export const ExpensesScreen: React.FC = () => {
  const {
    trip,
    currentUser,
    isOffline,
    addExpense,
    updateExpense,
    deleteExpense,
    toggleSettlementPaid,
    pushToast,
  } = useTrip();

  const [view, setView] = useState<'feed' | 'settle'>('feed');
  const [sheetOpen, setSheetOpen] = useState(false);
  const [editingExpenseId, setEditingExpenseId] = useState<string | null>(null);
  const [receiptPhoto, setReceiptPhoto] = useState<string | undefined>(undefined);
  const [previewReceipt, setPreviewReceipt] = useState<string | null>(null);
  const receiptInputRef = useRef<HTMLInputElement | null>(null);

  // Add Expense form state
  const [amountInput, setAmountInput] = useState('');
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<ExpenseCategory>('fuel');
  const [paidById, setPaidById] = useState(currentUser.id);
  const [splitType, setSplitType] = useState<SplitType>('equal');
  const [selectedMemberIds, setSelectedMemberIds] = useState<string[]>(() => trip.members.map((m) => m.id));
  const [selectedVehicleIds, setSelectedVehicleIds] = useState<string[]>(() =>
    trip.vehicles[0] ? [trip.vehicles[0].id] : []
  );
  const [customAmounts, setCustomAmounts] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState('');

  const memberById = useMemo(() => {
    const map: Record<string, (typeof trip.members)[number]> = {};
    for (const m of trip.members) map[m.id] = m;
    return map;
  }, [trip.members]);

  const totalSpend = useMemo(
    () => trip.expenses.reduce((sum, e) => sum + e.amount, 0),
    [trip.expenses]
  );

  const balances = useMemo(
    () => computeBalances(trip.members, trip.expenses, trip.settledPayments),
    [trip.members, trip.expenses, trip.settledPayments]
  );

  const myBalance = balances[currentUser.id]?.net ?? 0;

  const simplifiedDebts = useMemo(
    () => simplifyDebts(trip.members, trip.expenses, trip.settledPayments),
    [trip.members, trip.expenses, trip.settledPayments]
  );

  const openAddSheet = () => {
    setEditingExpenseId(null);
    setAmountInput('');
    setTitle('');
    setCategory('fuel');
    setPaidById(currentUser.id);
    setSplitType('equal');
    setSelectedMemberIds(trip.members.map((m) => m.id));
    setSelectedVehicleIds(currentUser.vehicleId ? [currentUser.vehicleId] : []);
    setCustomAmounts({});
    setReceiptPhoto(undefined);
    setFormError('');
    setSheetOpen(true);
  };

  const openEditSheet = (exp: Expense) => {
    setEditingExpenseId(exp.id);
    setAmountInput(String(exp.amount));
    setTitle(exp.title);
    setCategory(exp.category);
    setPaidById(exp.paidById);
    setSplitType(exp.splitType);
    setSelectedMemberIds(exp.splits.map((s) => s.memberId));
    setSelectedVehicleIds(exp.vehicleIds ?? (currentUser.vehicleId ? [currentUser.vehicleId] : []));
    const customMap: Record<string, string> = {};
    for (const s of exp.splits) customMap[s.memberId] = String(s.amount);
    setCustomAmounts(customMap);
    setReceiptPhoto(exp.receiptPhoto);
    setFormError('');
    setSheetOpen(true);
  };

  const handleReceiptChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await resizeImageToAvatar(file);
      setReceiptPhoto(dataUrl);
      pushToast('Receipt photo attached!', 'success');
    } catch {
      pushToast('Could not read receipt image', 'warning');
    }
    e.target.value = '';
  };

  const shareSettleSummaryWhatsApp = () => {
    const lines = [
      `RidePack Expense Summary — ${trip.tripName || 'Trip'}`,
      `Total Spend: ${formatCurrency(totalSpend)} (${trip.members.length} travelers)`,
      '',
      simplifiedDebts.length === 0
        ? 'Everyone is settled up!'
        : 'Simplified Payments:',
      ...simplifiedDebts.map((d) => {
        const f = memberById[d.fromMemberId]?.name ?? 'Member';
        const t = memberById[d.toMemberId]?.name ?? 'Member';
        return `• ${f} pays ${t} ${formatCurrency(d.amount)}`;
      }),
    ];
    const url = `https://wa.me/?text=${encodeURIComponent(lines.join('\n'))}`;
    window.open(url, '_blank', 'noopener,noreferrer');
    pushToast('Opening WhatsApp summary', 'info');
  };

  const toggleMember = (id: string) => {
    setSelectedMemberIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const toggleVehicle = (id: string) => {
    setSelectedVehicleIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const parsedAmount = parseFloat(amountInput) || 0;

  const customTotal = useMemo(
    () => Object.values(customAmounts).reduce((sum, val) => sum + (parseFloat(val) || 0), 0),
    [customAmounts]
  );

  const handleSubmitExpense = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (parsedAmount <= 0) {
      setFormError('Enter an amount greater than ₹0.');
      return;
    }
    if (!title.trim()) {
      setFormError('Add a short description (e.g., Highway Petrol Bunk).');
      return;
    }

    let splits: { memberId: string; amount: number }[] = [];
    let vehicleIds: string[] | undefined;

    if (splitType === 'equal') {
      if (selectedMemberIds.length === 0) {
        setFormError('Select at least one person to split with.');
        return;
      }
      splits = splitEqually(selectedMemberIds, parsedAmount);
    } else if (splitType === 'vehicle') {
      if (selectedVehicleIds.length === 0) {
        setFormError('Select at least one vehicle.');
        return;
      }
      const ridersInSelected = trip.members
        .filter((m) => selectedVehicleIds.includes(m.vehicleId))
        .map((m) => m.id);
      if (ridersInSelected.length === 0) {
        setFormError('No travelers assigned to selected vehicle(s).');
        return;
      }
      splits = splitEqually(ridersInSelected, parsedAmount);
      vehicleIds = selectedVehicleIds;
    } else {
      // Custom
      if (Math.abs(customTotal - parsedAmount) > 1) {
        setFormError(
          `Custom split sums to ${formatCurrency(customTotal)}, should equal ${formatCurrency(parsedAmount)}.`
        );
        return;
      }
      splits = trip.members
        .map((m) => ({ memberId: m.id, amount: Math.round((parseFloat(customAmounts[m.id] || '0') || 0) * 100) / 100 }))
        .filter((s) => s.amount > 0);
    }

    const payload = {
      title: title.trim(),
      amount: parsedAmount,
      category,
      paidById,
      splitType,
      splits,
      vehicleIds,
      receiptPhoto,
    };
    if (editingExpenseId) {
      updateExpense(editingExpenseId, payload);
    } else {
      addExpense(payload);
    }
    setSheetOpen(false);
    setEditingExpenseId(null);
  };

  return (
    <div className="relative h-full flex flex-col rp-surface">
      {/* Header & Top Balance Summary Card */}
      <header className="px-4 pt-safe pb-3 shrink-0 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            {view === 'settle' && (
              <button
                onClick={() => setView('feed')}
                className="w-10 h-10 rounded-xl rp-card flex items-center justify-center cursor-pointer"
                aria-label="Back to expenses"
              >
                <ArrowLeft className="w-4.5 h-4.5" />
              </button>
            )}
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-orange-600 dark:text-orange-400">
                {trip.members.length} Travelers • Splitwise Style
              </div>
              <h1 className="text-xl font-extrabold tracking-tight">
                {view === 'feed' ? 'Group Expenses' : 'Settle Up'}
              </h1>
            </div>
          </div>

          {isOffline && (
            <span className="inline-flex items-center gap-1 text-[11px] font-bold bg-amber-500/20 text-amber-700 dark:text-amber-300 border border-amber-500/35 px-2.5 py-1.5 rounded-full">
              <CloudOff className="w-3.5 h-3.5" /> Local Mode
            </span>
          )}
        </div>

        {/* High-Contrast Balance Summary Card */}
        <div className="rounded-[24px] bg-slate-900 dark:bg-gradient-to-br dark:from-slate-800 dark:to-slate-900 text-white p-4 shadow-xl border border-slate-700/60">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Total Trip Spend
              </div>
              <div className="font-mono-num text-[28px] font-extrabold leading-tight mt-0.5">
                {formatCurrency(totalSpend)}
              </div>
              <div className="text-[11px] text-slate-400 mt-0.5">
                Avg {formatCurrency(trip.members.length ? totalSpend / trip.members.length : 0)} / person
              </div>
            </div>

            <div className="text-right">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Your Status
              </div>
              {Math.abs(myBalance) < 1 ? (
                <div className="text-[15px] font-extrabold text-emerald-400 mt-1">All settled up</div>
              ) : myBalance > 0 ? (
                <div className="mt-1">
                  <div className="text-[11px] font-semibold text-emerald-300">You are owed</div>
                  <div className="font-mono-num text-[20px] font-extrabold text-emerald-400 leading-tight">
                    {formatCurrency(myBalance)}
                  </div>
                </div>
              ) : (
                <div className="mt-1">
                  <div className="text-[11px] font-semibold text-amber-300">You owe</div>
                  <div className="font-mono-num text-[20px] font-extrabold text-amber-400 leading-tight">
                    {formatCurrency(Math.abs(myBalance))}
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="mt-3.5 pt-3 border-t border-white/10 flex items-center justify-between gap-2">
            <span className="text-[11px] text-slate-300">
              {simplifiedDebts.length === 0
                ? 'Everyone is squared up!'
                : `${simplifiedDebts.length} payment${simplifiedDebts.length > 1 ? 's' : ''} settle the whole group`}
            </span>
            <button
              onClick={() => setView(view === 'feed' ? 'settle' : 'feed')}
              className="min-h-[40px] px-3.5 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer transition shrink-0"
            >
              <Wallet className="w-3.5 h-3.5" />
              {view === 'feed' ? 'Settle Up' : 'View Feed'}
            </button>
          </div>
        </div>
      </header>

      {/* Scrollable Body */}
      <main className="flex-1 overflow-y-auto thin-scroll px-4 pb-24 space-y-2.5">
        {view === 'feed' ? (
          <>
            <div className="flex items-center justify-between pt-1">
              <span className="text-[11px] font-bold uppercase tracking-wider rp-muted">
                Activity Feed ({trip.expenses.length})
              </span>
              <span className="text-[11px] rp-muted">Latest first</span>
            </div>

            {trip.expenses.length === 0 ? (
              <div className="rp-card rounded-3xl p-8 text-center">
                <Receipt className="w-10 h-10 mx-auto rp-muted mb-2" />
                <div className="font-bold text-sm">No expenses logged yet</div>
                <p className="text-xs rp-muted mt-1">
                  Tap <strong>+</strong> to split fuel, food, tolls, or stays across the pack.
                </p>
              </div>
            ) : (
              trip.expenses.map((exp) => {
                const cat = CATEGORY_META[exp.category];
                const CatIcon = cat.icon;
                const payer = memberById[exp.paidById];
                const myShare = getUserShareInExpense(exp, currentUser.id);
                const iPaid = exp.paidById === currentUser.id;
                const netOnThis = iPaid ? exp.amount - myShare : -myShare;

                return (
                  <article key={exp.id} className="rp-card rounded-2xl p-3 flex items-center gap-3 shadow-sm">
                    <div className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${cat.bg} ${cat.fg}`}>
                      <CatIcon className="w-5 h-5" />
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5">
                        <h3 className="text-[14px] font-bold truncate">{exp.title}</h3>
                        {exp.pendingSync && (
                          <span className="text-[9px] font-bold uppercase px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-700 dark:text-amber-300 shrink-0">
                            Queued
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] rp-muted mt-0.5 flex items-center gap-1.5 flex-wrap">
                        <span>
                          <strong className="rp-secondary">{iPaid ? 'You' : payer?.name ?? 'Member'}</strong> paid{' '}
                          <span className="font-mono-num font-semibold rp-secondary">
                            {formatCurrency(exp.amount)}
                          </span>
                        </span>
                        <span>•</span>
                        <span className="capitalize font-semibold">
                          {exp.splitType === 'vehicle'
                            ? `By Vehicle (${exp.vehicleIds?.length ?? 1})`
                            : exp.splitType}
                        </span>
                        <span>•</span>
                        <span>{formatTimeShort(exp.createdAt)}</span>
                        {exp.receiptPhoto && (
                          <button
                            type="button"
                            onClick={() => setPreviewReceipt(exp.receiptPhoto ?? null)}
                            className="inline-flex items-center gap-0.5 text-[10px] font-bold text-blue-600 dark:text-blue-400 underline cursor-pointer"
                          >
                            <Camera className="w-3 h-3" /> Receipt
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="text-right shrink-0 flex items-center gap-1">
                      <div>
                        <div className="text-[10px] font-semibold rp-muted">
                          {Math.abs(netOnThis) < 0.5 ? 'No share' : iPaid ? 'You lent' : 'Your share'}
                        </div>
                        <div
                          className={`font-mono-num text-[13px] font-extrabold ${
                            Math.abs(netOnThis) < 0.5
                              ? 'rp-muted'
                              : iPaid
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-amber-600 dark:text-amber-400'
                          }`}
                        >
                          {Math.abs(netOnThis) < 0.5 ? '—' : formatCurrency(Math.abs(netOnThis))}
                        </div>
                      </div>

                      <button
                        onClick={() => openEditSheet(exp)}
                        className="p-2 rounded-xl rp-muted hover:text-orange-500 hover:bg-orange-500/10 transition cursor-pointer"
                        aria-label={`Edit ${exp.title}`}
                        title="Edit expense"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>

                      <button
                        onClick={() => deleteExpense(exp.id)}
                        className="p-2 rounded-xl rp-muted hover:text-red-500 hover:bg-red-500/10 transition cursor-pointer"
                        aria-label={`Delete ${exp.title}`}
                        title="Remove expense"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </article>
                );
              })
            )}
          </>
        ) : (
          /* Settle Up View */
          <div className="space-y-3 pt-1">
            <div className="flex items-center justify-between gap-2">
              <div className="text-[11px] font-bold uppercase tracking-wider rp-muted">
                Simplified Transfers (Fewest Payments)
              </div>
              <button
                onClick={shareSettleSummaryWhatsApp}
                className="min-h-[36px] px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold flex items-center gap-1.5 cursor-pointer transition shrink-0"
              >
                <MessageCircle className="w-3.5 h-3.5" /> Share Summary
              </button>
            </div>

            {simplifiedDebts.length === 0 ? (
              <div className="rp-card rounded-3xl p-8 text-center">
                <CheckCircle2 className="w-12 h-12 mx-auto text-emerald-500 mb-2" />
                <div className="font-extrabold text-base">Everyone is settled up!</div>
                <p className="text-xs rp-muted mt-1">No pending balances across the group.</p>
              </div>
            ) : (
              simplifiedDebts.map((debt) => {
                const from = memberById[debt.fromMemberId];
                const to = memberById[debt.toMemberId];
                if (!from || !to) return null;
                return (
                  <div
                    key={debt.id}
                    className="rp-card rounded-2xl p-3.5 flex items-center justify-between gap-2.5 shadow-sm"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <MemberAvatar member={from} sizeClass="w-9 h-9" />
                      <ArrowRight className="w-4 h-4 rp-muted shrink-0" />
                      <MemberAvatar member={to} sizeClass="w-9 h-9" />
                      <div className="min-w-0 ml-1">
                        <div className="text-[13px] font-bold truncate">
                          {from.isCurrentUser ? 'You' : from.name} pays {to.isCurrentUser ? 'You' : to.name}
                        </div>
                        <div className="font-mono-num text-[15px] font-extrabold text-orange-600 dark:text-orange-400">
                          {formatCurrency(debt.amount)}
                        </div>
                      </div>
                    </div>

                    <button
                      onClick={() => toggleSettlementPaid(debt.fromMemberId, debt.toMemberId, debt.amount)}
                      className="min-h-[44px] px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1 cursor-pointer shrink-0 transition"
                    >
                      <Check className="w-4 h-4" /> Mark Paid
                    </button>
                  </div>
                );
              })
            )}

            {/* Already Paid Settlements */}
            {trip.settledPayments.length > 0 && (
              <div className="space-y-2 pt-2">
                <div className="text-[11px] font-bold uppercase tracking-wider rp-muted">
                  Completed Payments ({trip.settledPayments.length})
                </div>
                {trip.settledPayments.map((p) => {
                  const from = memberById[p.fromMemberId];
                  const to = memberById[p.toMemberId];
                  return (
                    <div
                      key={p.id}
                      className="rounded-2xl bg-emerald-500/10 border border-emerald-500/25 p-3 flex items-center justify-between gap-2"
                    >
                      <div className="text-xs font-semibold text-emerald-800 dark:text-emerald-200 flex items-center gap-2">
                        <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                        <span>
                          {from?.name} paid {to?.name}{' '}
                          <strong className="font-mono-num">{formatCurrency(p.amount)}</strong>
                        </span>
                        {p.pendingSync && (
                          <span className="text-[9px] uppercase font-bold px-1.5 py-0.5 rounded bg-amber-500/25 text-amber-800 dark:text-amber-200">
                            Queued
                          </span>
                        )}
                      </div>
                      <button
                        onClick={() => toggleSettlementPaid(p.fromMemberId, p.toMemberId, p.amount)}
                        className="text-[11px] font-bold underline text-emerald-700 dark:text-emerald-300 cursor-pointer shrink-0"
                      >
                        Undo
                      </button>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Per-Member Net Breakdown */}
            <div className="space-y-2 pt-2">
              <div className="text-[11px] font-bold uppercase tracking-wider rp-muted">
                Net Balances by Traveler
              </div>
              <div className="rp-card rounded-2xl divide-y rp-border overflow-hidden">
                {trip.members.map((m) => {
                  const bal = balances[m.id]?.net ?? 0;
                  return (
                    <div key={m.id} className="px-3.5 py-2.5 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <MemberAvatar member={m} sizeClass="w-8 h-8" textClass="text-[11px]" />
                        <span className="text-sm font-semibold truncate">
                          {m.name} {m.isCurrentUser ? '(You)' : ''}
                        </span>
                      </div>
                      <span
                        className={`font-mono-num text-sm font-extrabold ${
                          Math.abs(bal) < 1
                            ? 'rp-muted'
                            : bal > 0
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-amber-600 dark:text-amber-400'
                        }`}
                      >
                        {Math.abs(bal) < 1 ? 'Settled' : `${bal > 0 ? '+' : '−'}${formatCurrency(Math.abs(bal))}`}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Bottom-Right Thumb-Zone FAB (+ Add Expense) */}
      <button
        onClick={openAddSheet}
        className="absolute bottom-4 right-4 z-[350] h-14 px-5 rounded-full bg-orange-500 hover:bg-orange-600 text-white shadow-2xl shadow-orange-500/35 flex items-center gap-2 font-extrabold text-sm cursor-pointer active:scale-95 transition"
        aria-label="Add expense"
      >
        <Plus className="w-5 h-5 stroke-[2.8]" /> Add Expense
      </button>

      {/* Add Expense Focused Sheet Modal */}
      {sheetOpen && (
        <div className="fixed inset-0 z-[900] bg-slate-950/65 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <form
            onSubmit={handleSubmitExpense}
            className="animate-fade-up rp-card w-full max-w-[440px] rounded-t-[28px] sm:rounded-[28px] p-5 shadow-2xl max-h-[90vh] flex flex-col"
          >
            <div className="flex items-center justify-between mb-3 shrink-0">
              <div>
                <h2 className="text-lg font-extrabold leading-tight">Add Shared Expense</h2>
                <p className="text-[11px] rp-muted">
                  {isOffline ? 'Will be saved locally & synced when online' : 'Splits instantly across your pack'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSheetOpen(false)}
                className="w-11 h-11 rounded-full rp-subtle flex items-center justify-center cursor-pointer"
                aria-label="Close add expense"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto thin-scroll space-y-3.5 pr-1">
              {/* Amount & Description */}
              <div className="grid grid-cols-1 gap-2.5">
                <div>
                  <label className="text-[11px] font-bold uppercase tracking-wider rp-muted mb-1 block">
                    Amount (₹)
                  </label>
                  <input
                    type="number"
                    inputMode="decimal"
                    min="1"
                    step="any"
                    value={amountInput}
                    onChange={(e) => setAmountInput(e.target.value)}
                    placeholder="1250"
                    className="w-full min-h-[54px] px-4 rounded-2xl rp-subtle border rp-border font-mono-num text-2xl font-extrabold focus:outline-none focus:ring-2 focus:ring-orange-500"
                    autoFocus
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold uppercase tracking-wider rp-muted mb-1 block">
                    Description
                  </label>
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g., Highway Petrol Bunk"
                    className="w-full min-h-[48px] px-3.5 rounded-2xl rp-subtle border rp-border text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-orange-500"
                  />
                </div>
              </div>

              {/* Category Chips */}
              <div>
                <label className="text-[11px] font-bold uppercase tracking-wider rp-muted mb-1.5 block">
                  Category
                </label>
                <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
                  {(Object.keys(CATEGORY_META) as ExpenseCategory[]).map((catKey) => {
                    const meta = CATEGORY_META[catKey];
                    const Icon = meta.icon;
                    const active = category === catKey;
                    return (
                      <button
                        type="button"
                        key={catKey}
                        onClick={() => setCategory(catKey)}
                        className={`shrink-0 min-h-[42px] px-3 rounded-xl text-xs font-bold flex items-center gap-1.5 border cursor-pointer transition ${
                          active
                            ? 'bg-orange-500 text-white border-orange-500'
                            : 'rp-subtle rp-secondary rp-border'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" /> {meta.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Paid By Selector */}
              <div>
                <label className="text-[11px] font-bold uppercase tracking-wider rp-muted mb-1 block">
                  Paid By
                </label>
                <select
                  value={paidById}
                  onChange={(e) => setPaidById(e.target.value)}
                  className="w-full min-h-[48px] px-3.5 rounded-2xl rp-subtle border rp-border text-sm font-bold focus:outline-none focus:ring-2 focus:ring-orange-500"
                >
                  {trip.members.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} {m.isCurrentUser ? '(You)' : ''}
                    </option>
                  ))}
                </select>
              </div>

              {/* Split Type Tabs */}
              <div>
                <label className="text-[11px] font-bold uppercase tracking-wider rp-muted mb-1.5 block">
                  Split Between
                </label>
                <div className="grid grid-cols-3 gap-1.5 rp-subtle p-1 rounded-2xl">
                  {([
                    { id: 'equal', label: 'Equal' },
                    { id: 'custom', label: 'Custom' },
                    { id: 'vehicle', label: 'By Vehicle' },
                  ] as { id: SplitType; label: string }[]).map((tab) => (
                    <button
                      type="button"
                      key={tab.id}
                      onClick={() => setSplitType(tab.id)}
                      className={`min-h-[42px] rounded-xl text-xs font-bold transition cursor-pointer ${
                        splitType === tab.id
                          ? 'rp-card shadow-sm text-orange-600 dark:text-orange-400'
                          : 'rp-muted'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                {/* Split Mode Body */}
                <div className="mt-2.5 space-y-1.5">
                  {splitType === 'equal' && (
                    <div className="grid grid-cols-2 gap-1.5">
                      {trip.members.map((m) => {
                        const checked = selectedMemberIds.includes(m.id);
                        return (
                          <button
                            type="button"
                            key={m.id}
                            onClick={() => toggleMember(m.id)}
                            className={`min-h-[44px] px-2.5 rounded-xl border flex items-center justify-between gap-2 text-xs font-bold cursor-pointer transition ${
                              checked
                                ? 'border-orange-500 bg-orange-500/10 text-orange-700 dark:text-orange-300'
                                : 'rp-border rp-subtle rp-muted'
                            }`}
                          >
                            <span className="truncate">{m.name}</span>
                            {checked && <Check className="w-3.5 h-3.5 shrink-0" />}
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {splitType === 'vehicle' && (
                    <div className="space-y-1.5">
                      <p className="text-[11px] rp-muted">
                        Great for fuel or tolls — splits only among travelers riding inside selected vehicle(s).
                      </p>
                      {trip.vehicles.map((v) => {
                        const checked = selectedVehicleIds.includes(v.id);
                        const meta = VEHICLE_META[v.type];
                        const riders = trip.members.filter((m) => m.vehicleId === v.id);
                        return (
                          <button
                            type="button"
                            key={v.id}
                            onClick={() => toggleVehicle(v.id)}
                            className={`w-full min-h-[50px] px-3 rounded-xl border flex items-center justify-between gap-2 text-left cursor-pointer transition ${
                              checked ? 'border-orange-500 bg-orange-500/10' : 'rp-border rp-subtle'
                            }`}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span className={meta.textColor}>
                                <VehicleIcon type={v.type} className="w-4.5 h-4.5" />
                              </span>
                              <div className="min-w-0">
                                <div className="text-xs font-bold truncate">{v.name}</div>
                                <div className="text-[10px] rp-muted truncate">
                                  {riders.map((r) => r.name).join(', ')}
                                </div>
                              </div>
                            </div>
                            {checked && <Check className="w-4 h-4 text-orange-500 shrink-0" />}
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {splitType === 'custom' && (
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-[11px] font-semibold">
                        <span className="rp-muted">Assign exact shares:</span>
                        <span
                          className={`font-mono-num ${
                            Math.abs(customTotal - parsedAmount) < 1
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-amber-600 dark:text-amber-400'
                          }`}
                        >
                          {formatCurrency(customTotal)} / {formatCurrency(parsedAmount)}
                        </span>
                      </div>
                      <div className="space-y-1.5 max-h-[180px] overflow-y-auto thin-scroll pr-1">
                        {trip.members.map((m) => (
                          <div key={m.id} className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold truncate">{m.name}</span>
                            <input
                              type="number"
                              inputMode="decimal"
                              min="0"
                              placeholder="0"
                              value={customAmounts[m.id] ?? ''}
                              onChange={(e) =>
                                setCustomAmounts((prev) => ({ ...prev, [m.id]: e.target.value }))
                              }
                              className="w-28 min-h-[40px] px-3 rounded-xl rp-subtle border rp-border font-mono-num text-sm font-bold text-right"
                            />
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Optional Receipt Photo */}
              <div className="flex items-center justify-between gap-2 rp-subtle rounded-2xl p-2.5 border rp-border">
                <input
                  ref={receiptInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleReceiptChange}
                  className="hidden"
                />
                <div className="flex items-center gap-2 min-w-0">
                  {receiptPhoto ? (
                    <img src={receiptPhoto} alt="Receipt" className="w-10 h-10 rounded-xl object-cover border rp-border shrink-0" />
                  ) : (
                    <Camera className="w-5 h-5 rp-muted shrink-0 ml-1" />
                  )}
                  <span className="text-xs font-semibold truncate">
                    {receiptPhoto ? 'Receipt attached' : 'Attach receipt photo (optional)'}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {receiptPhoto && (
                    <button
                      type="button"
                      onClick={() => setReceiptPhoto(undefined)}
                      className="text-[11px] font-bold text-red-500 px-2 py-1 cursor-pointer"
                    >
                      Remove
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => receiptInputRef.current?.click()}
                    className="min-h-[36px] px-3 rounded-xl rp-card border rp-border text-xs font-bold cursor-pointer"
                  >
                    {receiptPhoto ? 'Change' : 'Upload'}
                  </button>
                </div>
              </div>

              {formError && (
                <div className="rounded-xl bg-red-500/12 border border-red-500/30 px-3 py-2 text-xs font-semibold text-red-600 dark:text-red-400">
                  {formError}
                </div>
              )}
            </div>

            <button
              type="submit"
              className="mt-4 shrink-0 min-h-[54px] w-full rounded-2xl bg-orange-500 hover:bg-orange-600 text-white text-[15px] font-extrabold shadow-lg shadow-orange-500/25 cursor-pointer active:scale-[0.98] transition"
            >
              {editingExpenseId ? 'Update Expense' : 'Save Expense'} {parsedAmount > 0 ? `• ${formatCurrency(parsedAmount)}` : ''}
            </button>
          </form>
        </div>
      )}

      {previewReceipt && (
        <div
          className="fixed inset-0 z-[960] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setPreviewReceipt(null)}
        >
          <div className="max-w-[360px] w-full space-y-2 text-center">
            <img src={previewReceipt} alt="Receipt preview" className="w-full rounded-2xl shadow-2xl border border-white/20" />
            <button
              onClick={() => setPreviewReceipt(null)}
              className="min-h-[42px] px-5 rounded-full bg-white text-slate-900 text-xs font-bold cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
