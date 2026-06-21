import os
import sys
import json
import warnings
import joblib
import xgboost as xgb

warnings.filterwarnings('ignore')

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)

from src.preprocess import load_data, get_features_target, split_data, apply_smote, get_dataset_stats
from src.evaluate import evaluate_model, cross_validate

DATA_PATH   = os.path.join(ROOT, 'data', 'creditcard.csv')
MODELS_DIR  = os.path.join(ROOT, 'models')


def train():
    os.makedirs(MODELS_DIR, exist_ok=True)

    print('=' * 55)
    print('  FraudGuard AI — Model Training')
    print('=' * 55)

    print('\n[1/5] Loading dataset...')
    if not os.path.exists(DATA_PATH):
        raise FileNotFoundError(f'Dataset not found: {DATA_PATH}')
    df = load_data(DATA_PATH)
    stats = get_dataset_stats(df)
    print(f'       Rows: {stats["total"]:,}  |  Fraud: {stats["fraud"]:,} ({stats["fraud_pct"]}%)')

    print('\n[2/5] Splitting data (80/20 stratified)...')
    X, y = get_features_target(df)
    X_train, X_test, y_train, y_test = split_data(X, y)
    print(f'       Train: {len(X_train):,}  |  Test: {len(X_test):,}')

    print('\n[3/5] Applying SMOTE oversampling...')
    X_train_res, y_train_res = apply_smote(X_train, y_train)
    print(f'       Resampled train size: {len(X_train_res):,}')

    print('\n[4/5] Training XGBoost classifier...')
    model = xgb.XGBClassifier(
        n_estimators=500,
        learning_rate=0.1,
        max_depth=4,
        subsample=0.7,
        colsample_bytree=0.7,
        reg_alpha=2,
        reg_lambda=2,
        eval_metric='logloss',
        random_state=42,
        n_jobs=-1
    )
    model.fit(X_train_res, y_train_res)

    print('\n[5/5] Evaluating...')
    perf = evaluate_model(model, X_test, y_test, X_train_res, y_train_res)
    cv   = cross_validate(model, X_test, y_test)

    feat_imp_sorted = dict(
        sorted(
            zip(X.columns.tolist(), model.feature_importances_.tolist()),
            key=lambda x: x[1], reverse=True
        )[:15]
    )

    metrics = {
        'dataset': stats,
        'model': {
            'type': 'XGBClassifier',
            'n_estimators': 500,
            'max_depth': 4,
            'learning_rate': 0.1,
            'subsample': 0.7,
            'colsample_bytree': 0.7,
            'reg_alpha': 2,
            'reg_lambda': 2
        },
        'performance': {
            **perf,
            'cv_f1_mean': cv['mean'],
            'cv_f1_std':  cv['std'],
            'cv_scores':  cv['scores']
        },
        'feature_importance': feat_imp_sorted
    }

    joblib.dump(model, os.path.join(MODELS_DIR, 'fraud_model.pkl'))
    with open(os.path.join(MODELS_DIR, 'metrics.json'), 'w') as f:
        json.dump(metrics, f, indent=2)

    print(f'\n{"=" * 55}')
    print('  Training Complete!')
    print(f'  Accuracy : {perf["test_accuracy"]}%')
    print(f'  Precision: {perf["precision"]}%')
    print(f'  Recall   : {perf["recall"]}%')
    print(f'  F1-Score : {perf["f1_score"]}%')
    print(f'  CV F1    : {cv["mean"]}% ± {cv["std"]}%')
    print(f'{"=" * 55}\n')

    return model, metrics


if __name__ == '__main__':
    train()
