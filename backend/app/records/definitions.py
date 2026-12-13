"""Building blocks for screen definitions. Each module describes its screens in modules/<name>/resources.py."""
from dataclasses import dataclass, field


@dataclass
class F:
    name: str
    label: str
    type: str = "text"        # text textarea money number int date month select ref bool tel
    required: bool = False
    options: tuple = ()       # (value, label) for select
    ref: str = ""             # lookup name
    default: object = None    # "today" means the current date
    hint: str = ""
    form: bool = True
    list: bool = True
    step: int = 1             # step number in multi-step forms
    when_kind: str = ""       # ref: only lookup rows of the same kind as this form field


@dataclass
class R:
    key: str
    page: str                 # permission page
    table: str
    title: str
    singular: str
    hint: str                 # one line saying what the page is for
    fields: list
    date: str = ""            # column used by the period filter
    order: str = "id DESC"
    search: tuple = ()        # text columns; ref fields are searched through their labels
    computed: dict = field(default_factory=dict)   # name -> (label, type, SQL using alias t)
    filters: tuple = ()
    soft: bool = False        # cancel instead of delete
    create: bool = True
    edit: bool = True
    delete: bool = True
    globals: bool = False     # rows with no owner are shared with everyone
    importable: bool = False
    attachments: bool = False
    steps: tuple = ()
    next: tuple = ()          # (message, route) shown after adding
    actions: tuple = ()
    choices: dict = field(default_factory=dict)    # filter options of computed columns
    split: tuple = ()         # (type column, amount column): totals are shown per type, never mixed
    live: str = ""            # SQL condition for rows that count in totals

    @property
    def module(self) -> str:
        return self.key.split(".")[0]

    @property
    def schema(self) -> str:
        return self.table.split(".")[0]


KIND = (("expense", "Expense"), ("income", "Income"))
UNITS = (("quintal", "Quintal"), ("kg", "Kg"), ("tonne", "Tonne"), ("bag", "Bag"))
MODES = (("cash", "Cash"), ("upi", "UPI"), ("bank", "Bank"), ("cheque", "Cheque"))
TODAY = "today"
STATES = (("issued", "Issued"), ("part_paid", "Part paid"), ("paid", "Paid"), ("overdue", "Overdue"), ("cancelled", "Cancelled"))


def act(key, label, fields=(), when=None, confirm="", row=True, custom=False):
    """A button on a row (or on the page when row=False). when = (column, allowed values)."""
    return {"key": key, "label": label, "fields": list(fields), "when": when, "confirm": confirm, "row": row, "custom": custom}


def pay_fields(*extra):
    return (F("pay_date", "Date", "date", True, default=TODAY), F("amount", "Amount", "money", True),
            F("mode", "Mode", "select", True, MODES, default="cash"), F("reference", "Reference"), *extra)


def loan_resources(module: str, page: str, with_account: bool):
    account = [F("account_id", "Account", "ref", ref="personal.accounts",
                 hint="Leave empty for a loan taken before you started using this app")] if with_account else []
    pay_account = [F("account_id", "Account", "ref", True, ref="personal.accounts")] if with_account else []
    return [
        R(f"{module}.loans", page, f"{module}.loans", "Loans and Credit", "loan", "Money you borrowed or lent, and what is still due.",
          [F("party", "Lender or borrower", required=True), F("direction", "Type", "select", True, (("borrowed", "Borrowed"), ("lent", "Lent")), default="borrowed"),
           F("principal", "Amount", "money", True), F("interest_rate", "Interest % per year", "number", default=0),
           F("start_date", "Start date", "date", True, default=TODAY), F("due_date", "Due date", "date"), *account, F("note", "Note", list=False)],
          date="start_date", search=("party", "note"), soft=True, filters=("direction",), split=("direction", "outstanding"),
          computed={"outstanding": ("Still due", "money", f"CASE WHEN t.is_cancelled THEN 0 ELSE t.principal - COALESCE((SELECT sum(p.principal) FROM {module}.loan_payments p WHERE p.loan_id = t.id AND NOT p.is_cancelled), 0) END")},
          next=("Next: record a repayment when you pay", f"{module}.loan_payments")),
        R(f"{module}.loan_payments", page, f"{module}.loan_payments", "Repayments", "repayment", "Principal reduces the loan; interest is counted as an expense.",
          [F("loan_id", "Loan", "ref", True, ref=f"{module}.loans"), F("pay_date", "Date", "date", True, default=TODAY),
           F("principal", "Principal", "money", default=0), F("interest", "Interest", "money", default=0), *pay_account, F("note", "Note", list=False)],
          date="pay_date", soft=True, edit=False),
    ]


def category_resource(module: str, page: str):
    return R(f"{module}.categories", page, f"{module}.categories", "Categories", "category", "Groups used to total income and expenses.",
             [F("name", "Name", required=True), F("kind", "Type", "select", True, KIND, default="expense")],
             order="kind, name", search=("name",), globals=True, filters=("kind",))


def recurring_resource(module: str, page: str, link: F):
    return R(f"{module}.recurring", page, f"{module}.recurring_entries", "Repeating Entries", "repeating entry",
             "Salary, EMI and bills that come every month. Confirm each one when it happens.",
             [F("name", "Name", required=True), F("kind", "Type", "select", True, KIND, default="expense"), F("amount", "Amount", "money", True),
              link, F("category_id", "Category", "ref", True, ref=f"{module}.categories", when_kind="kind"),
              F("day_of_month", "Day of month", "int", True, default=1), F("is_active", "Active", "bool", default=True),
              F("last_confirmed", "Last confirmed", form=False)],
             order="day_of_month, name", search=("name",),
             computed={"due_now": ("This month", "text", "CASE WHEN NOT t.is_active THEN 'off' WHEN t.last_confirmed = to_char(CURRENT_DATE, 'YYYY-MM') THEN 'done' ELSE 'waiting' END")},
             actions=(act("confirm", "Confirm", (F("txn_date", "Date", "date", True, default=TODAY), F("amount", "Amount", "money", True)), ("due_now", ("waiting",))),))


def money_resource(key, page, table, title, singular, hint, extra, **kw):
    return R(key, page, table, title, singular, hint,
             [F("txn_date", "Date", "date", True, default=TODAY), F("kind", "Type", "select", True, KIND, default="expense"),
              F("amount", "Amount", "money", True), *extra, F("party", "Paid to / received from"), F("note", "Note", list=False)],
             date="txn_date", order="txn_date DESC, id DESC", search=("party", "note"), soft=True, attachments=True, importable=True, split=("kind", "amount"), **kw)


def invoice_resource(module: str):
    return R(f"{module}.invoices", "invoices", f"{module}.invoices", "Invoices", "invoice", "Share, print and record payments against invoices.",
             [F("invoice_no", "Invoice no"), F("invoice_date", "Date", "date"), F("due_date", "Due date", "date"), F("party_name", "Name"),
              F("total", "Total", "money"), F("paid", "Paid", "money")],
             date="invoice_date", order="invoice_date DESC, id DESC", search=("invoice_no", "party_name", "party_mobile"),
             computed={"balance": ("Balance", "money", "CASE WHEN t.status = 'cancelled' THEN 0 ELSE t.total - t.paid END"),
                       "state": ("Status", "status", "CASE WHEN t.status IN ('issued','part_paid') AND t.due_date < CURRENT_DATE THEN 'overdue' ELSE t.status END")},
             filters=("state",), choices={"state": STATES}, live="status <> 'cancelled'", create=False, edit=False, delete=False,
             actions=(act("pay", "Record payment", pay_fields(), ("state", ("issued", "part_paid", "overdue"))),
                      act("cancel", "Cancel invoice", when=("state", ("issued", "overdue", "draft")), confirm="Cancel this invoice?")))
