SYMBOLS = {"INR": "₹", "USD": "$", "EUR": "€", "GBP": "£", "JPY": "¥"}


def format_money(value: float, currency: str) -> str:
    """Whole-unit amount with the company's currency symbol: '₹5,05,000' (Indian lakh/crore
    grouping for INR), '$505,000' otherwise."""
    amount = round(abs(value))
    digits = f"{amount:,}"
    if currency == "INR" and amount >= 1000:
        head, last3 = str(amount)[:-3], str(amount)[-3:]
        head = ",".join(reversed([head[max(i - 2, 0):i] for i in range(len(head), 0, -2)]))
        digits = f"{head},{last3}"
    return f"{'-' if value < 0 else ''}{SYMBOLS.get(currency, currency + ' ')}{digits}"
