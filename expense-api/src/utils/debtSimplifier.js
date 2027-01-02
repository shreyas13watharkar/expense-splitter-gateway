function simplifyDebts(balances) {
  const creditors = balances
    .filter((person) => person.net_balance > 0.01)
    .map((person) => ({
      ...person,
      remaining: person.net_balance
    }))
    .sort((first, second) => second.remaining - first.remaining);

  const debtors = balances
    .filter((person) => person.net_balance < -0.01)
    .map((person) => ({
      ...person,
      remaining: Math.abs(person.net_balance)
    }))
    .sort((first, second) => second.remaining - first.remaining);

  const transactions = [];
  let debtorIndex = 0;
  let creditorIndex = 0;

  while (debtorIndex < debtors.length && creditorIndex < creditors.length) {
    const debtor = debtors[debtorIndex];
    const creditor = creditors[creditorIndex];
    const amount = Number(Math.min(debtor.remaining, creditor.remaining).toFixed(2));

    transactions.push({
      from_user_id: debtor.user_id,
      from_name: debtor.name,
      to_user_id: creditor.user_id,
      to_name: creditor.name,
      to_upi_id: creditor.upi_id,
      amount
    });

    debtor.remaining -= amount;
    creditor.remaining -= amount;

    if (debtor.remaining <= 0.01) {
      debtorIndex += 1;
    }

    if (creditor.remaining <= 0.01) {
      creditorIndex += 1;
    }
  }

  return transactions;
}

module.exports = { simplifyDebts };
