# FraudGuard AI — Credit Card Fraud Detection

A full-stack machine learning application that detects fraudulent credit card transactions in real time. Built with **XGBoost + SMOTE** on the backend and a sleek **dark-themed SPA dashboard** on the frontend.

![Dashboard Preview](https://img.shields.io/badge/Status-Active-brightgreen) ![Python](https://img.shields.io/badge/Python-3.8%2B-blue) ![Flask](https://img.shields.io/badge/Flask-3.x-lightgrey) ![XGBoost](https://img.shields.io/badge/XGBoost-2.x-orange) ![License](https://img.shields.io/badge/License-MIT-purple)

---

## Features

- **XGBoost classifier** trained on 284,807 real credit card transactions
- **SMOTE oversampling** to handle severe class imbalance (0.17% fraud)
- **5-fold stratified cross-validation** for robust evaluation
- **Flask REST API** serving predictions at sub-100ms latency
- **Live dashboard** with animated KPI cards, transaction feed, and fraud probability gauge
- **Custom transaction analyzer** — enter any transaction and get an instant risk score
- **Model performance page** — confusion matrix, CV fold scores, hyperparameter table
- **Data insights page** — class distribution chart, top-15 feature importance

---

## Tech Stack

| Layer | Technology |
|---|---|
| ML Model | XGBoost, scikit-learn, imbalanced-learn (SMOTE) |
| Backend API | Flask, flask-cors, joblib |
| Frontend | Vanilla HTML/CSS/JS, Chart.js |
| Data | Pandas, NumPy |
| Dataset | [Kaggle Credit Card Fraud Detection](https://www.kaggle.com/datasets/mlg-ulb/creditcardfraud) |

---

## Project Structure

```
creditCard_fraud_detection/
├── data/
│   └── creditcard.csv          # Dataset (284,807 transactions)
├── frontend/
│   ├── index.html              # Single-page application
│   ├── css/styles.css          # Dark glassmorphism design system
│   └── js/
│       ├── app.js              # SPA logic, API calls, navigation
│       └── charts.js           # Chart.js gauge / bar / doughnut helpers
├── models/                     # Saved model + metrics (auto-generated)
│   ├── fraud_model.pkl
│   └── metrics.json
├── notebooks/
│   └── explorations.ipynb      # EDA notebook
├── src/
│   ├── preprocess.py           # Data loading, SMOTE, train/test split
│   ├── evaluate.py             # Metrics, confusion matrix, cross-validation
│   ├── train.py                # XGBoost training pipeline
│   └── api.py                  # Flask REST API server
├── credit-card-fraud-detection.ipynb  # Main implementation notebook
├── start.py                    # One-command launcher
└── requirements.txt
```

---

## Quick Start

### 1. Clone the repository

```bash
git clone https://github.com/YOUR_USERNAME/creditCard_fraud_detection.git
cd creditCard_fraud_detection
```

### 2. Set up a virtual environment

```bash
python -m venv venv

# Windows
venv\Scripts\activate

# macOS/Linux
source venv/bin/activate
```

### 3. Install dependencies

```bash
pip install -r requirements.txt
```

### 4. Download the dataset

Download `creditcard.csv` from [Kaggle](https://www.kaggle.com/datasets/mlg-ulb/creditcardfraud) and place it in the `data/` folder.

> Alternatively, if you have the Kaggle CLI set up:
> ```bash
> kaggle datasets download -d mlg-ulb/creditcardfraud -p data/ --unzip
> ```

### 5. Launch the app

```bash
python start.py
```

This will automatically:
1. Train the XGBoost model (first run only, ~3–5 minutes)
2. Save the model to `models/`
3. Start the Flask server at **http://localhost:5000**

> To force a retrain: `python start.py --train`

---

## API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/status` | Model status (ready / not_ready) |
| GET | `/api/metrics` | Full model performance metrics |
| POST | `/api/predict` | Predict fraud on a custom transaction |
| GET | `/api/demo` | Run a randomly generated demo transaction |
| GET | `/api/history` | Last 20 analyzed transactions |
| DELETE | `/api/history` | Clear transaction history |

### Example: Predict endpoint

```bash
curl -X POST http://localhost:5000/api/predict \
  -H "Content-Type: application/json" \
  -d '{"Amount": 149.62, "Time": 406, "V1": -1.36, "V2": -0.07}'
```

**Response:**
```json
{
  "prediction": 0,
  "status": "LEGITIMATE",
  "fraud_probability": 2.14,
  "legitimate_probability": 97.86,
  "risk_level": "Low",
  "confidence": 97.86,
  "amount": 149.62,
  "timestamp": "2026-06-21T14:30:00"
}
```

---

## Model Performance

| Metric | Score |
|---|---|
| Test Accuracy | ~99.9% |
| Precision (Fraud) | ~95%+ |
| Recall (Fraud) | ~85%+ |
| F1 Score (Fraud) | ~90%+ |
| CV F1 Mean | ~88%+ (5-fold) |

> Exact numbers depend on the training run. Check the **Model Performance** tab in the dashboard after training.

---

## Dashboard Pages

| Page | What you'll find |
|---|---|
| **Dashboard** | Live KPI cards, animated transaction feed, fraud probability gauge |
| **Analyze Transaction** | Custom form with V1–V28 PCA features, instant risk scoring |
| **Model Performance** | Confusion matrix, per-fold CV bar chart, hyperparameter table |
| **Data Insights** | Class distribution doughnut, top-15 feature importance bar chart |

---

## Dataset

The [Kaggle Credit Card Fraud dataset](https://www.kaggle.com/datasets/mlg-ulb/creditcardfraud) contains transactions made by European cardholders in September 2013.

- **284,807** transactions over 2 days
- **492** fraud cases (0.172%)
- Features **V1–V28** are PCA-transformed (original features are confidential)
- **Time** = seconds elapsed since first transaction
- **Amount** = transaction amount in EUR

---

## License

This project is licensed under the MIT License.

---

## Acknowledgements

- Dataset: [ULB Machine Learning Group](https://www.kaggle.com/datasets/mlg-ulb/creditcardfraud)
- ML: [XGBoost](https://xgboost.readthedocs.io/), [scikit-learn](https://scikit-learn.org/), [imbalanced-learn](https://imbalanced-learn.org/)
- Charts: [Chart.js](https://www.chartjs.org/)
