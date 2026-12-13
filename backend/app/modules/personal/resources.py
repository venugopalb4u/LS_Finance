"""Screens and dropdown lists of the personal module."""
from app.records.definitions import F, R, TODAY, loan_resources, category_resource, recurring_resource, money_resource

LOOKUPS = {
    "personal.accounts": "SELECT id, owner_id, name AS label FROM personal.accounts",
    "personal.categories": "SELECT id, owner_id, name AS label, kind FROM personal.categories",
    "personal.expense_categories": "SELECT id, owner_id, name AS label FROM personal.categories WHERE kind = 'expense'",
    "personal.loans": "SELECT id, owner_id, party || ' (' || direction || ' ' || principal || ')' AS label FROM personal.loans WHERE NOT is_cancelled",
}

RESOURCES = [
    money_resource("personal.transactions", "personal.transactions", "personal.transactions", "Transactions", "entry",
                   "Every rupee you receive or spend.",
                   [F("account_id", "Account", "ref", True, ref="personal.accounts"), F("category_id", "Category", "ref", True, ref="personal.categories", when_kind="kind")],
                   filters=("kind", "category_id", "account_id"), next=("Next: check your budget", "personal.budgets")),
    R("personal.accounts", "personal.accounts", "personal.accounts", "Accounts", "account", "Where your money is kept: cash, bank, UPI or card.",
      [F("name", "Account name", required=True), F("kind", "Type", "select", True, (("cash", "Cash"), ("bank", "Bank"), ("upi", "UPI"), ("card", "Card")), default="cash"),
       F("opening_balance", "Opening balance", "money", default=0, hint="What is in it today, before you start recording"),
       F("opening_date", "Opening date", "date", True, default=TODAY, hint="Only entries from this date onwards change the balance")],
      order="name", search=("name",), importable=True,
      computed={"balance": ("Balance now", "money",
                            "t.opening_balance"
                            " + COALESCE((SELECT sum(CASE WHEN x.kind = 'income' THEN x.amount ELSE -x.amount END) FROM personal.transactions x WHERE x.account_id = t.id AND NOT x.is_cancelled AND x.loan_payment_id IS NULL AND x.txn_date >= t.opening_date), 0)"
                            " + COALESCE((SELECT sum(x.amount) FROM personal.transfers x WHERE x.to_account_id = t.id AND NOT x.is_cancelled AND x.txn_date >= t.opening_date), 0)"
                            " - COALESCE((SELECT sum(x.amount) FROM personal.transfers x WHERE x.from_account_id = t.id AND NOT x.is_cancelled AND x.txn_date >= t.opening_date), 0)"
                            " + COALESCE((SELECT sum(CASE WHEN l.direction = 'borrowed' THEN l.principal ELSE -l.principal END) FROM personal.loans l WHERE l.account_id = t.id AND NOT l.is_cancelled AND l.start_date >= t.opening_date), 0)"
                            " - COALESCE((SELECT sum(CASE WHEN l.direction = 'borrowed' THEN p.principal + p.interest ELSE -(p.principal + p.interest) END) FROM personal.loan_payments p JOIN personal.loans l ON l.id = p.loan_id WHERE p.account_id = t.id AND NOT p.is_cancelled AND p.pay_date >= t.opening_date), 0)")},
      next=("Next: record your first income or expense", "personal.transactions")),
    R("personal.transfers", "personal.accounts", "personal.transfers", "Transfers", "transfer", "Move money between your own accounts. This is not income or expense.",
      [F("txn_date", "Date", "date", True, default=TODAY), F("from_account_id", "From account", "ref", True, ref="personal.accounts"),
       F("to_account_id", "To account", "ref", True, ref="personal.accounts"), F("amount", "Amount", "money", True), F("note", "Note")],
      date="txn_date", order="txn_date DESC, id DESC", search=("note",), soft=True),
    R("personal.budgets", "personal.budgets", "personal.budgets", "Budgets", "budget", "A monthly limit for each expense category.",
      [F("category_id", "Category", "ref", True, ref="personal.expense_categories"), F("monthly_limit", "Monthly limit", "money", True)],
      computed={"spent": ("Spent this month", "money", "COALESCE((SELECT sum(x.amount) FROM personal.transactions x WHERE x.owner_id = t.owner_id AND x.category_id = t.category_id AND x.kind = 'expense' AND NOT x.is_cancelled AND date_trunc('month', x.txn_date) = date_trunc('month', CURRENT_DATE)), 0)"),
                "used_pct": ("Used", "progress", "round(100 * COALESCE((SELECT sum(x.amount) FROM personal.transactions x WHERE x.owner_id = t.owner_id AND x.category_id = t.category_id AND x.kind = 'expense' AND NOT x.is_cancelled AND date_trunc('month', x.txn_date) = date_trunc('month', CURRENT_DATE)), 0) / t.monthly_limit)")}),
    *loan_resources("personal", "personal.loans", True),
    recurring_resource("personal", "personal.recurring", F("account_id", "Account", "ref", True, ref="personal.accounts")),
    category_resource("personal", "personal.categories"),
]
