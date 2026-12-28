/* Shared transaction row + grouped list, styled to the reference UI.
   Each item: { id, description, category, amount, date, paymentMethod?, type: 'income'|'expense' } */

import { formatCurrency, formatDate, groupLabel } from '../utils/formatDate';
import { categoryMeta, CategoryIcon } from '../utils/categories';

export function TransactionRow({ txn, showDate = false, onTransactionClick }) {
    const meta = categoryMeta(txn.category);
    /* Amounts from the API are always positive for both kinds, so the sign
       must come from `type` alone — never from the amount's sign. */
    const isIncome = txn.type === 'income';
    const amount = Math.abs(Number(txn.amount ?? 0));
    const formattedAmount = `${isIncome ? '+' : '−'}${formatCurrency(amount)}`;
    const sub = [meta.label, txn.paymentMethod, showDate ? formatDate(txn.date) : null]
        .filter(Boolean)
        .join(' · ');
    const rowContent = (
        <>
            <span className="tic" style={{ background: meta.soft, color: meta.color }}>
                <CategoryIcon icon={meta.icon} size={20} />
            </span>
            <div className="tt">
                <div className="a">{txn.description}</div>
                <div className="b">{sub}</div>
            </div>
            <span className="amt" style={{ color: isIncome ? 'var(--income)' : 'var(--expense)' }}
                title={isIncome ? 'Income' : 'Expense'}>
                {formattedAmount}
            </span>
        </>
    );
    return (
        <div className={`txn${onTransactionClick ? ' txn-actionable' : ''}`}>
            {onTransactionClick ? (
                <button
                    type="button"
                    className="txn-main"
                    onClick={() => onTransactionClick(txn)}
                    aria-label={`Edit ${txn.description}`}
                >
                    {rowContent}
                </button>
            ) : rowContent}
        </div>
    );
}

export default function TransactionList({
    transactions,
    showDate = false,
    emptyText = 'No transactions match.',
    onTransactionClick
}) {
    if (!transactions || transactions.length === 0) {
        return <div className="empty">{emptyText}</div>;
    }
    const rows = [];
    let lastGroup = null;
    transactions.forEach((t) => {
        const group = groupLabel(t.date);
        rows.push({ txn: t, group, showGroup: group !== lastGroup });
        lastGroup = group;
    });
    return (
        <div>
            {rows.map(({ txn, group, showGroup }) => (
                <div key={`${txn.type}-${txn.id}`}>
                    {showGroup && <div className="group-lab">{group}</div>}
                    <TransactionRow
                        txn={txn}
                        showDate={showDate}
                        onTransactionClick={onTransactionClick}
                    />
                </div>
            ))}
        </div>
    );
}
