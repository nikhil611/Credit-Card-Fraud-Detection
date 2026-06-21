import os
import sys
import json
import random
from datetime import datetime

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)

from flask import Flask, request, jsonify, send_from_directory
from flask_cors import CORS
import joblib
import numpy as np

FRONTEND_DIR = os.path.join(ROOT, 'frontend')
MODELS_DIR   = os.path.join(ROOT, 'models')
MODEL_PATH   = os.path.join(MODELS_DIR, 'fraud_model.pkl')
METRICS_PATH = os.path.join(MODELS_DIR, 'metrics.json')

app = Flask(__name__, static_folder=FRONTEND_DIR)
CORS(app)

_model   = None
_metrics = None
_history = []


def load_model():
    global _model, _metrics
    if os.path.exists(MODEL_PATH):
        _model = joblib.load(MODEL_PATH)
        print(f'[API] Model loaded from {MODEL_PATH}')
    else:
        print(f'[API] WARNING: No model at {MODEL_PATH}. Run: python src/train.py')
    if os.path.exists(METRICS_PATH):
        with open(METRICS_PATH) as f:
            _metrics = json.load(f)


# ── Static serving ─────────────────────────────────────────────────────────────

@app.route('/')
def index():
    return send_from_directory(FRONTEND_DIR, 'index.html')


@app.route('/<path:path>')
def static_files(path):
    return send_from_directory(FRONTEND_DIR, path)


# ── API endpoints ───────────────────────────────────────────────────────────────

@app.route('/api/status')
def api_status():
    return jsonify({
        'model_loaded': _model is not None,
        'status': 'ready' if _model is not None else 'not_ready',
        'model_type': 'XGBClassifier'
    })


@app.route('/api/metrics')
def api_metrics():
    if _metrics is None:
        return jsonify({'error': 'Model not trained yet. Run: python src/train.py'}), 404
    return jsonify(_metrics)


@app.route('/api/predict', methods=['POST'])
def api_predict():
    if _model is None:
        return jsonify({'error': 'Model not loaded. Run: python src/train.py'}), 503

    data = request.get_json(force=True)
    try:
        features = (
            [float(data.get('Time', 0))]
            + [float(data.get(f'V{i}', 0)) for i in range(1, 29)]
            + [float(data.get('Amount', 0))]
        )
        X = np.array(features).reshape(1, -1)
        prob = float(_model.predict_proba(X)[0][1])
        result = _build_result(int(prob >= 0.5), prob, data.get('Amount', 0))
        _push_history(result)
        return jsonify(result)
    except Exception as exc:
        return jsonify({'error': str(exc)}), 400


@app.route('/api/demo')
def api_demo():
    if _model is None:
        return jsonify({'error': 'Model not loaded. Run: python src/train.py'}), 503

    is_fraud_like = random.random() < 0.35
    if is_fraud_like:
        v_feats = [random.gauss(0, 3) for _ in range(28)]
        amount  = random.uniform(10, 2500)
    else:
        v_feats = [random.gauss(0, 1) for _ in range(28)]
        amount  = random.uniform(1, 350)

    features = [random.uniform(0, 172800)] + v_feats + [amount]
    X = np.array(features).reshape(1, -1)
    prob = float(_model.predict_proba(X)[0][1])
    result = _build_result(int(prob >= 0.5), prob, amount)
    result['demo'] = True
    _push_history(result)
    return jsonify(result)


@app.route('/api/history')
def api_history():
    limit = request.args.get('limit', 20, type=int)
    return jsonify(_history[:limit])


@app.route('/api/history', methods=['DELETE'])
def clear_history():
    _history.clear()
    return jsonify({'cleared': True})


# ── Helpers ─────────────────────────────────────────────────────────────────────

def _build_result(prediction, prob, amount):
    fp = round(prob * 100, 2)
    lp = round((1 - prob) * 100, 2)
    risk = 'Critical' if fp >= 75 else 'High' if fp >= 50 else 'Medium' if fp >= 25 else 'Low'
    return {
        'prediction':            prediction,
        'status':                'FRAUD' if prediction == 1 else 'LEGITIMATE',
        'fraud_probability':     fp,
        'legitimate_probability': lp,
        'risk_level':            risk,
        'confidence':            round(max(fp, lp), 2),
        'amount':                round(float(amount), 2),
        'timestamp':             datetime.now().isoformat()
    }


def _push_history(result):
    _history.insert(0, result)
    if len(_history) > 200:
        _history.pop()


if __name__ == '__main__':
    load_model()
    print('\n  FraudGuard AI — running at http://localhost:5000\n')
    app.run(debug=False, port=5000, host='0.0.0.0')
