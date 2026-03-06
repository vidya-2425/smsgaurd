from sklearn.pipeline import Pipeline
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
import re

FRAUD_KEYWORDS = [
    "urgent",
    "immediately",
    "act now",
    "won",
    "winner",
    "prize",
    "lottery",
    "claim",
    "suspend",
    "verify",
    "bit.ly",
    "otp",
    "bank account",
    "cvv",
    "congratulations",
    "free gift",
    "cash reward",
    "click here",
    "limited time",
    "expires",
    "compromised",
    "unauthorized",
    "password",
    "credit card",
    "aadhar",
]

TRAINING_DATA = [
    ("URGENT: Your account suspended! Verify now bit.ly/fix within 24hrs", "FRAUD"),
    (
        "Congratulations! You won ₹1,00,000 lottery! Send bank account to claim",
        "FRAUD",
    ),
    ("Your OTP is 482910. Never share with anyone including bank officials.", "SAFE"),
    ("Meeting at 3pm tomorrow, conference room B", "SAFE"),
    ("Free gift card! Exclusive offer. Click here to claim your reward now!", "SUSPICIOUS"),
    ("Bank alert: Unusual login. Verify credentials immediately.", "SUSPICIOUS"),
    ("Hey are we still on for lunch?", "SAFE"),
    ("WIN cash prize! Claim your ₹50000 reward. Tap here: goo.gl/prize", "FRAUD"),
    ("Your package delivered. Track: amazon.in/track", "SAFE"),
    ("URGENT: Credit card compromised! Call us now or account terminated", "FRAUD"),
    ("You've been selected for exclusive investment offer. 100% free. Act now!", "FRAUD"),
    ("Hi! Just checking in. How are you doing?", "SAFE"),
    ("Security breach detected on your account. Download app: bit.ly/secure", "FRAUD"),
    ("Your electricity bill is due. Pay at epay.gov.in", "SAFE"),
    ("Earn ₹5000 daily! No investment. Limited slots. Whatsapp now.", "FRAUD"),
]


class FraudDetector:
    def __init__(self) -> None:
        self.pipeline = Pipeline(
            [
                (
                    "tfidf",
                    TfidfVectorizer(
                        ngram_range=(1, 2),
                        max_features=5000,
                        sublinear_tf=True,
                    ),
                ),
                ("clf", LogisticRegression(max_iter=1000, C=1.0)),
            ]
        )
        self.trained = False

    def _add_features(self, text: str) -> str:
        lo = text.lower()
        kw_hits = sum(1 for k in FRAUD_KEYWORDS if k in lo)
        caps_ratio = len(re.findall(r"[A-Z]", text)) / max(len(text), 1)
        excl = len(re.findall(r"!", text))
        url = 1 if re.search(r"http|bit\.ly|goo\.gl|tinyurl", lo) else 0
        extras = []
        if kw_hits:
            extras.append("KEYWORD " * kw_hits)
        if caps_ratio > 0.3:
            extras.append("CAPS")
        if excl > 2:
            extras.append("EXCL")
        if url:
            extras.append("URL")
        return f"{text} {' '.join(extras)}"

    def train(self) -> None:
        texts = [self._add_features(t) for t, _ in TRAINING_DATA]
        labels = [l for _, l in TRAINING_DATA]
        self.pipeline.fit(texts, labels)
        self.trained = True

    def predict(self, message: str) -> dict:
        if not self.trained:
            self.train()
        text = self._add_features(message)
        proba = self.pipeline.predict_proba([text])[0]
        classes = self.pipeline.classes_
        scores = dict(zip(classes, proba))
        label = max(scores, key=scores.get)
        score = round(scores.get("FRAUD", 0) * 100)
        flagged = [k for k in FRAUD_KEYWORDS if k in message.lower()]
        return {
            "label": label,
            "score": score,
            "confidence": round(max(proba) * 100),
            "flagged_terms": flagged,
        }

