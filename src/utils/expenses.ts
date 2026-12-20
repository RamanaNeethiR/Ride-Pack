import type { Expense, Member, SettlementPayment } from '../types';

export interface MemberBalance {
  memberId: string;
  paid: number;
  owed: number;
  net: number; // positive => others owe this member, negative => this member owes others
}

export function computeBalances(
  members: Member[],
  expenses: Expense[],
  settledPayments: SettlementPayment[]
): Record<string, MemberBalance> {
  const balances: Record<string, MemberBalance> = {};
  for (const m of members) {
    balances[m.id] = { memberId: m.id, paid: 0, owed: 0, net: 0 };
  }

  for (const exp of expenses) {
    if (balances[exp.paidById]) {
      balances[exp.paidById].paid += exp.amount;
    }
    for (const s of exp.splits) {
      if (balances[s.memberId]) {
        balances[s.memberId].owed += s.amount;
      }
    }
  }

  for (const b of Object.values(balances)) {
    b.net = Math.round((b.paid - b.owed) * 100) / 100;
  }

  // Apply marked-as-paid settlements
  for (const p of settledPayments) {
    if (!p.paid) continue;
    if (balances[p.fromMemberId]) {
      balances[p.fromMemberId].net = Math.round((balances[p.fromMemberId].net + p.amount) * 100) / 100;
    }
    if (balances[p.toMemberId]) {
      balances[p.toMemberId].net = Math.round((balances[p.toMemberId].net - p.amount) * 100) / 100;
    }
  }

  return balances;
}

export interface SimplifiedDebt {
  id: string;
  fromMemberId: string;
  toMemberId: string;
  amount: number;
}

/**
 * Greedy min-cash-flow simplification: settles all outstanding balances
 * in the fewest practical transfers.
 */
export function simplifyDebts(
  members: Member[],
  expenses: Expense[],
  settledPayments: SettlementPayment[]
): SimplifiedDebt[] {
  // Compute un-settled raw balances first, then keep paid transfers reflected
  const balMap = computeBalances(members, expenses, settledPayments);
  const creditors: { id: string; amount: number }[] = [];
  const debtors: { id: string; amount: number }[] = [];

  for (const b of Object.values(balMap)) {
    if (b.net > 0.5) {
      creditors.push({ id: b.memberId, amount: Math.round(b.net) });
    } else if (b.net < -0.5) {
      debtors.push({ id: b.memberId, amount: Math.round(Math.abs(b.net)) });
    }
  }

  creditors.sort((a, b) => b.amount - a.amount);
  debtors.sort((a, b) => b.amount - a.amount);

  const result: SimplifiedDebt[] = [];
  let ci = 0;
  let di = 0;

  while (ci < creditors.length && di < debtors.length) {
    const c = creditors[ci];
    const d = debtors[di];
    const transfer = Math.min(c.amount, d.amount);
    if (transfer >= 1) {
      result.push({
        id: `${d.id}->${c.id}:${transfer}`,
        fromMemberId: d.id,
        toMemberId: c.id,
        amount: transfer,
      });
    }
    c.amount -= transfer;
    d.amount -= transfer;
    if (c.amount <= 0) ci++;
    if (d.amount <= 0) di++;
  }

  return result;
}

export function getUserShareInExpense(expense: Expense, userId: string): number {
  const found = expense.splits.find((s) => s.memberId === userId);
  return found ? found.amount : 0;
}

export function splitEqually(memberIds: string[], totalAmount: number): { memberId: string; amount: number }[] {
  if (memberIds.length === 0) return [];
  const base = Math.floor((totalAmount * 100) / memberIds.length) / 100;
  let remainder = Math.round((totalAmount - base * memberIds.length) * 100);
  return memberIds.map((memberId) => {
    const extra = remainder > 0 ? 0.01 : 0;
    if (remainder > 0) remainder--;
    return { memberId, amount: Math.round((base + extra) * 100) / 100 };
  });
}
